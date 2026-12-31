/**
 * Condense one viewer's accumulated events into higher-level judgments.
 * The input rows, not the model completion time, determine what has been
 * processed. Neither network request runs inside a database transaction.
 */
import { getPool, ensureSchema } from './pgvectorClient';
import { embedMany } from './memoryEmbedder';
import { callLLMWithTimeout } from '../utils/llm';
import pgvector from 'pgvector/pg';
import { logger } from '../utils/logger';
import { chatModel } from '../utils/aiClient';

const refLog = logger.child({ component: 'reflection' });

// v6.167 — 客户端由 utils/aiClient 按调用时的凭据上下文现建(BYOK);这里只保留本机 .env 模式下的模型选择。
function model() {
  return process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
}

/** Trigger thresholds — see RFC §4.2. */
const ROUND_TRIGGER = 5;
const EVENT_TRIGGER = 10;

/** Belief importance baseline. recallMemories then weights belief
 *  importance by × 1.5 in the composite score. 0.7 × 1.5 = 1.05
 *  (clamped to 1) means a belief always wins the importance subscore
 *  vs any event (default 0.5 × 1 = 0.5). */
const BELIEF_BASE_IMPORTANCE = 0.7;

interface ReflectionInput {
  agentArchetype: string;
  targetUserId?: string | null;
  /** Game id this reflection is being triggered IN (for provenance —
   *  beliefs are tagged with this so future filters can scope by game). */
  sourceGameId: string;
  /** Current round number — beliefs get this as their sourceRound. */
  currentRound: number;
}

type PendingEvent = { id: string; content: string };

async function pending(input: ReflectionInput) {
  const { rows } = await getPool().query<PendingEvent>(
    `SELECT id::text AS id, content FROM memory_entries e
      WHERE agent_archetype = $1 AND target_user_id IS NOT DISTINCT FROM $2::text
        AND kind = 'event' AND reflection_done IS FALSE
      ORDER BY e.id LIMIT 40`,
    [input.agentArchetype, input.targetUserId || null],
  );
  return rows;
}

async function roundDue(input: ReflectionInput): Promise<boolean> {
  if (input.currentRound <= 0 || input.currentRound % ROUND_TRIGGER !== 0) return false;
  if (
    !input.targetUserId ||
    process.env.MEMORY_ADAPTIVE_REFLECTION !== '1' ||
    input.currentRound % (2 * ROUND_TRIGGER) === 0
  )
    return true;
  // Five distinct games (including this one), observed by this viewer
  // and personality over one hour. Never pool different viewers or guests.
  const { rows } = await getPool().query(
    `SELECT DISTINCT source_game_id FROM memory_entries
      WHERE agent_archetype = $1 AND target_user_id = $2 AND kind = 'event'
        AND source_game_id IS NOT NULL AND ts >= NOW() - INTERVAL '1 hour'
      LIMIT 5`,
    [input.agentArchetype, input.targetUserId],
  );
  return rows.length < 5;
}

/** Claim only an intact, unprocessed batch. Competing writers recheck the
 * predicate after waiting. A missing source cancels the entire statement.
 * The boolean on each source survives restarts, without a second text cache.
 */
async function commitBeliefs(input: ReflectionInput, events: PendingEvent[], beliefs: string[]) {
  const vectors = await embedMany(beliefs);
  const { rows } = await getPool().query(
    `WITH sources AS MATERIALIZED (
       SELECT id FROM memory_entries WHERE agent_archetype = $1
         AND target_user_id IS NOT DISTINCT FROM $2::text AND kind = 'event'
         AND id = ANY($3::bigint[]) AND reflection_done IS FALSE ORDER BY id FOR UPDATE
     ), claimed AS (
       UPDATE memory_entries SET reflection_done = TRUE
        WHERE id IN (SELECT id FROM sources)
          AND (SELECT count(*) FROM sources) = cardinality($3::bigint[])
       RETURNING id
     )
     INSERT INTO memory_entries
       (agent_archetype, target_user_id, source_game_id, source_round, kind, content, embedding, importance)
     SELECT $1, $2, $4, $5, 'belief', b.content, b.vec::vector, $6
       FROM unnest($7::text[], $8::text[]) AS b(content, vec)
       WHERE EXISTS (SELECT 1 FROM claimed)
     RETURNING id`,
    [
      input.agentArchetype,
      input.targetUserId || null,
      events.map((e) => e.id),
      input.sourceGameId,
      input.currentRound,
      BELIEF_BASE_IMPORTANCE,
      beliefs,
      vectors.map((v) => (v ? pgvector.toSql(v) : null)),
    ],
  );
  return rows.length;
}

/** LLM call — condense N events into 3-5 belief lines. */
async function llmReflect(
  events: Array<{ content: string }>,
  archetypeHint: string,
): Promise<string[] | null> {
  const eventBlock = events.map((e, i) => `${i + 1}. ${e.content}`).join('\n');
  const system = `你是一个职场社交推理 AI 的反思层。从一系列零散事件中, 提炼出 3-5 条对人际关系 / 局势的高层判断 ("belief"). 输出格式: 每行一条, 用 "- " 开头, 不要编号, 不要解释, 不要 markdown 标题. 每条 30 字以内, 像 "我相信 X 是 Y" 或 "Z 跨局都在针对我" 这种简短判断.`;
  const prompt = `角色人格类型: ${archetypeHint}\n\n以下是你最近目睹 / 参与的事件:\n${eventBlock}\n\n请输出 3-5 条 high-level belief, 严格按上述格式.`;

  const res = await callLLMWithTimeout('SPEECH', {
    model: chatModel('main', model()),
    system,
    prompt,
    maxOutputTokens: 300,
    temperature: 0.5,
  });
  if (!res.ok) {
    refLog.warn(
      { reason: res.reason, errorMessage: 'errorMessage' in res ? res.errorMessage : undefined },
      'reflection LLM failed',
    );
    return null;
  }
  // Parse beliefs — accept "- ", "1. ", or naked lines that look like beliefs.
  // First try "- " bullets (preferred); fall back to numbered list; fall back
  // to splitting on newlines and trimming. Different LLM personalities have
  // different formatting habits — robust parser absorbs that variance.
  const raw = res.text.trim();
  let lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim());
  if (lines.length === 0) {
    // Numbered list fallback ("1. ...", "2. ...")
    lines = raw
      .split('\n')
      .map((l) => l.trim().replace(/^\d+[.、]\s*/, ''))
      .filter((l) => l.length > 0);
  }
  // Length filter — beliefs should be 30-ish chars, definitely < 100.
  lines = lines.filter((l) => l.length > 0 && l.length <= 100);
  if (lines.length === 0) {
    refLog.warn('reflection produced no parseable beliefs');
    return null;
  }
  return lines.slice(0, 5);
}

const busy = new Set<string>();

/** Avoid duplicated model requests in this process. SQL is the final
 * arbiter across processes, after restarts and when a viewer forgets. */
export async function maybeReflect(input: ReflectionInput): Promise<{
  triggered: boolean;
  reason?: string;
  beliefsWritten?: number;
}> {
  const scope = JSON.stringify([input.agentArchetype, input.targetUserId || null]);
  if (busy.has(scope)) return { triggered: false, reason: 'in progress' };
  busy.add(scope);
  try {
    await ensureSchema();
    const events = await pending(input);
    if (!events.length) return { triggered: false, reason: 'no unreflected events' };
    if (events.length < EVENT_TRIGGER && !(await roundDue(input))) {
      return { triggered: false, reason: `wait: round=${input.currentRound}, events=${events.length}` };
    }
    const beliefs = await llmReflect(events, input.agentArchetype);
    if (!beliefs) return { triggered: true, reason: 'llm failed' };
    const written = await commitBeliefs(input, events, beliefs);
    if (!written) return { triggered: true, reason: 'sources changed', beliefsWritten: 0 };
    refLog.info({ eventCount: events.length, beliefsWritten: written }, 'reflection complete');
    return { triggered: true, beliefsWritten: written };
  } finally {
    busy.delete(scope);
  }
}
