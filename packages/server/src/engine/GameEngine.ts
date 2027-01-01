import { roundNote } from '../services/memoryScope';
import { collectObservations, testimonyTable, TestimonyDirector, mentionStats, type Observation } from './testimony';
import { nanoid } from 'nanoid';
import { isHosted } from '../utils/deployProfile';
import { currentByok, keyMode, serverKeyConfigured } from '../utils/aiClient';
import { AudienceDirector } from './AudienceDirector';
import { EventEmitter } from 'events';
import {
  type GameState,
  type GameConfig,
  type PlayerState,
  type GameEvent,
  type SerializedGameState,
  type SerializedPlayer,
  GamePhase,
  Team,
  WinCondition,
  Role,
  ROLE_PRESETS,
  ROLE_REGISTRY,
  DEFAULT_GAME_CONFIG,
  type Personality,
  ALL_PERSONALITIES,
  assignPersonalities,
  PERSONALITY_REGISTRY,
  roomCenter,
  MAP_W,
  MAP_H,
  eventsFromGameEnd, type RelationEvent,
  resolveVoteWithGrudge,
  emptyGraph,
  type RelationGraph,
  // v6.85 P2 — 双公司对抗纯引擎
  assignDualCompanies,
  poachChance,
  resolvePoach,
  eventsFromDefection,
  canCrossAction,
  recordCrossAction,
  dualWinner,
  feelingOf,
  MARKET_STEP,
  MARKET_WIN,
  type CompanyId,
  type CrossActionLedger,
  type MarketState,
  // v6.89 — 商业抹黑(曝料)纯引擎
  resolveSmear,
  smearTruthful,
  pickSmearTarget,
  SMEAR_PRESSURE,
  // v6.125 — Phase C 真人场边角色
  humanRoleById,
  formatHumanSpeechForPrompt,
  HUMAN_SPEECH_PER_ROUND_CAP,
  HUMAN_SPEECH_MAX_LEN,
  type HumanRoleId,
  // v6.153 — Phase C 真人席位
  sanitizeSeatSpeech,
  validateSeatVote,
  HUMAN_SEAT_SPEECH_TIMEOUT_MS,
  HUMAN_SEAT_VOTE_TIMEOUT_MS,
  type SeatClaims,
} from '@furball/shared';
import { TaskManager } from './TaskManager';
import { BaseAgent, localizeRoom } from '../agents/BaseAgent';
import type { GameLocale } from '@furball/shared';
import { logger } from '../utils/logger';
import { recordGameResults, recordVoteAgainst } from '../services/characterStatsStore';
import { recordSpectatorViews } from '../services/userCharacterViewsStore';
import { getWeeklyLeaders } from '../services/characterVoteStore';
// v6.51 P1 — cross-game 公司主题包 memory (NPCs remember prior games).
import { listPackMemories, recordPackGame } from '../services/packMemoryStore';
import { formatPackMemoryForNpc, summarizeWinner } from '../services/packMemoryFormat';
// v6.52 P1 — special cat-role night actions (detective investigate / medic protect).
import { chooseInvestigateTarget, chooseProtectTarget, teamLabel, resolveKillTarget, assignAvatarKeys } from './roleAbilities';
import { logEngineCrash } from '../services/crashLog';
import { assignRoomActivity, commuteCaption, pickAnchor, pickCarriedItem } from './activity';
// Activity + PlayerTickInfo are new — added separately to keep the diff
// against the original import block obvious. PlayerState is already imported
// above as a type, so we don't repeat it here.
import type { PlayerTickInfo } from '@furball/shared';
// v6.168 — 名单移到 aiNames.ts(示例对局脱敏脚本也要用,不必拖入整个引擎)
import { AI_NAMES, AI_NAMES_EN } from './aiNames';

const ROOMS = [
  '开放工区', '茶水间', '会议室', 'HR办公室', '服务器机房',
  '监控室', '产品部', '老板办公室', '文印室', '电梯间',
];

function randomRoom(): string {
  return ROOMS[Math.floor(Math.random() * ROOMS.length)];
}

// ---------------------------------------------------------------------------
// v6.156 — 讨论上下文纯函数(导出供测试)
// ---------------------------------------------------------------------------
/**
 * 构建讨论上下文字符串,支持 zh/en/ja/ko locale。
 * @internal 用于测试快照 + engine.buildDiscussionContext 调用。
 */
const HAN_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

export function buildDiscussionContextFn(
  round: number,
  alivePlayers: PlayerState[],
  allPlayers: PlayerState[],
  deadBodyLocation: string | undefined,
  meetingCallerId: string | undefined,
  recentEvents: GameEvent[],
  lastRoundSpeeches: Array<{ name: string; text: string }>,
  locale: GameLocale,
): string {
  if (locale === 'zh') {
    const playerList = alivePlayers.map((p) => `${p.name}(在${p.position.room})`).join('、');
    const deadPlayers = allPlayers.filter((p) => !p.isAlive);
    const deadNames = deadPlayers.map((p) => p.name).join('、');

    let ctx = `第${round}轮全员大会。在职员工: ${playerList}。`;
    if (deadNames) {
      ctx += ` 已被裁员: ${deadNames}。`;
      const ghostVoters = deadPlayers.filter((p) => !p.ghostVoteUsed);
      if (ghostVoters.length > 0) {
        ctx += ` 注意: ${ghostVoters.map(p => p.name).join('、')}仍持有劳动仲裁投票权(各1票)!`;
      }
    }
    if (deadBodyLocation) {
      ctx += ` 有人在${deadBodyLocation}被"优化"了!`;
      const nearBody = alivePlayers.filter((p) => p.position.room === deadBodyLocation);
      if (nearBody.length > 0) {
        ctx += ` 事发时在${deadBodyLocation}附近的人: ${nearBody.map(p => p.name).join('、')}(非常可疑!)。`;
      }
    }
    if (meetingCallerId) {
      const caller = allPlayers.find((p) => p.id === meetingCallerId);
      if (caller) ctx += ` 紧急会议由 ${caller.name} 发起。`;
    }
    if (recentEvents.length > 0) {
      ctx += ` 本轮事件: ${recentEvents.map(e => e.description).join('; ')}。`;
    }
    if (lastRoundSpeeches.length > 0 && round > 1) {
      const recap = lastRoundSpeeches.slice(-3)
        .map((s) => `${s.name}上轮说过:"${s.text.slice(0, 60)}${s.text.length > 60 ? '...' : ''}"`)
        .join(' | ');
      ctx += ` 上一轮会议记忆: ${recap}。`;
    }
    ctx += ' 注意:这是一场激烈的职场辩论!要用职场黑话互相质疑、指名道姓、戳穿对方话术,揪出藏在公司里的资本家内鬼。要有针对性地回应前面同事的发言,形成真正的辩论,而不是各说各话!';
    return ctx;
  }

  // EN/JA/KO — shared English skeleton, then language instruction in system prompt
  const playerList = alivePlayers.map(
    (p) => `${p.name} (in ${localizeRoom(p.position.room, locale)})`
  ).join(', ');
  const deadPlayers = allPlayers.filter((p) => !p.isAlive);
  const deadNames = deadPlayers.map((p) => p.name).join(', ');

  let ctx = `Round ${round} all-hands meeting. Active employees: ${playerList}.`;
  if (deadNames) {
    ctx += ` Laid off: ${deadNames}.`;
    const ghostVoters = deadPlayers.filter((p) => !p.ghostVoteUsed);
    if (ghostVoters.length > 0) {
      ctx += ` Note: ${ghostVoters.map(p => p.name).join(', ')} still hold labor-arbitration votes (1 each)!`;
    }
  }
  if (deadBodyLocation) {
    const localRoom = localizeRoom(deadBodyLocation, locale);
    ctx += ` Someone was "restructured out" in the ${localRoom}!`;
    const nearBody = alivePlayers.filter((p) => p.position.room === deadBodyLocation);
    if (nearBody.length > 0) {
      ctx += ` Spotted near the scene: ${nearBody.map(p => p.name).join(', ')} — very suspicious!`;
    }
  }
  if (meetingCallerId) {
    const caller = allPlayers.find((p) => p.id === meetingCallerId);
    if (caller) ctx += ` Emergency meeting called by ${caller.name}.`;
  }
  // v6.160 — 事件描述默认是中文;外语局只用英文描述,没有英文描述又含汉字的事件宁可不进 prompt。
  const eventLines = recentEvents
    .map((e) => e.descriptionEn ?? (HAN_RE.test(e.description) ? null : e.description))
    .filter((d): d is string => !!d);
  if (eventLines.length > 0) {
    ctx += ` This round's events: ${eventLines.join('; ')}.`;
  }
  if (lastRoundSpeeches.length > 0 && round > 1) {
    const recap = lastRoundSpeeches.slice(-3)
      .map((s) => `${s.name} last round: "${s.text.slice(0, 60)}${s.text.length > 60 ? '...' : ''}"`)
      .join(' | ');
    ctx += ` Last round recap: ${recap}.`;
  }
  ctx += ' REMINDER: This is a heated office debate. Call people out by name, use Big Tech jargon, expose whoever is acting suspicious, and root out the management mole. Respond directly to what others said — real debate, not parallel monologues!';
  return ctx;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** v6.35 P5 — weighted sample-without-replacement. Each item picks
 *  with probability proportional to its weight (clamped ≥ 0.01 so
 *  zero-weight items still have a tiny chance, preventing a single
 *  trending name from dominating every game). Used by createPlayers
 *  to bias the AI roster toward hot-quote-nominated names.
 *
 *  Exported (v6.36 P1) for direct vitest invocation — math sanity
 *  checks live in GameEngine.test.ts. */
export function weightedSample<T>(items: T[], weights: number[], count: number): T[] {
  const pool = items.map((it, i) => ({ it, w: Math.max(0.01, weights[i] ?? 1) }));
  const out: T[] = [];
  for (let k = 0; k < count && pool.length > 0; k++) {
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (; idx < pool.length; idx++) {
      r -= pool[idx].w;
      if (r <= 0) break;
    }
    if (idx >= pool.length) idx = pool.length - 1;
    out.push(pool[idx].it);
    pool.splice(idx, 1);
  }
  return out;
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** v6.30 P5 — cross-topic stopwords. These bigrams + English tokens
 *  appear in too many UNRELATED speeches to be useful overlap signal
 *  (e.g. "工位" / "OKR" / "CEO" — most office speech mentions them).
 *  v6.28 P2 FP audit identified 6/8 tripped pairs that hinged on
 *  exactly these tokens. Dropping them from BOTH hint and speech
 *  token sets pushes baseline FP rate down without hurting true
 *  positives (real leaks rely on names + distinctive verbs, not
 *  generic 班味 vocabulary). */
const LEAK_STOPWORDS = new Set<string>([
  // Cross-topic CJK bigrams (the words EVERY speech mentions)
  '工位', '加班', '老板', 'HR', '会议', '周报', '同事', '公司',
  '今天', '昨天', '上次', '下次', '一下', '一个', '一次',
  // Generic English business jargon
  'okr', 'kpi', 'ceo', 'cto', 'hr', 'pua', 'ai', 'q1', 'q2', 'q3', 'q4',
  'pm', 'pr', 'prd',
  // Numeric "N 分钟" / "N 小时" generic
  '分钟', '小时',
]);

/** v6.27 P2 — split text into content tokens for Jaccard-style fuzzy
 *  leak-quote detection. Strategy:
 *    - Whitespace + Chinese-punct first-pass split.
 *    - English runs (`[A-Za-z0-9_]+` length ≥ 2) kept as one token.
 *    - Chinese runs (CJK Unified Ideographs) yielded as overlapping
 *      2-char bigrams ("我工位的" → {"我工","工位","位的"}). Bigrams
 *      capture local context cheaply and handle paraphrase ordering.
 *    - All else (single English chars, single CJK chars, pure punct)
 *      dropped as stop tokens.
 *    - v6.30 P5: drop LEAK_STOPWORDS so cross-topic words don't carry
 *      Jaccard weight.
 *  Returns a Set so callers can do O(1) overlap. */
function leakTokenize(text: string): Set<string> {
  const out = new Set<string>();
  if (!text) return out;
  // Split on punctuation + whitespace runs
  const segments = text.split(/[\s,，。!?！？@\-_'"()（）【】《》:：;；、~`*]+/);
  for (const seg of segments) {
    if (!seg) continue;
    // Walk char-by-char; segregate ASCII alnum runs vs CJK runs.
    let i = 0;
    while (i < seg.length) {
      const c = seg.charCodeAt(i);
      // ASCII alnum (and underscore) run
      if ((c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || c === 0x5f) {
        let j = i + 1;
        while (j < seg.length) {
          const cj = seg.charCodeAt(j);
          if (!((cj >= 0x30 && cj <= 0x39) || (cj >= 0x41 && cj <= 0x5a) || (cj >= 0x61 && cj <= 0x7a) || cj === 0x5f)) break;
          j++;
        }
        const tok = seg.slice(i, j).toLowerCase();
        if (tok.length >= 2 && !LEAK_STOPWORDS.has(tok)) out.add(tok);
        i = j;
        continue;
      }
      // CJK Unified Ideographs (basic + extended A — covers ~99% of
      // Chinese content). Emit 2-char bigrams.
      if ((c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf)) {
        let j = i + 1;
        while (j < seg.length) {
          const cj = seg.charCodeAt(j);
          if (!((cj >= 0x4e00 && cj <= 0x9fff) || (cj >= 0x3400 && cj <= 0x4dbf))) break;
          j++;
        }
        const run = seg.slice(i, j);
        for (let k = 0; k + 2 <= run.length; k++) {
          const bg = run.slice(k, k + 2);
          if (!LEAK_STOPWORDS.has(bg)) out.add(bg);
        }
        i = j;
        continue;
      }
      i++;
    }
  }
  return out;
}

/** v6.37 P4 — set of valid personality strings, used by the pack-override
 *  path in createPlayers to whitelist user-submitted personality hints. */
const VALID_PERSONALITIES = new Set<string>(ALL_PERSONALITIES);

/** v6.38 P2 — a single NPC entry from a 公司主题包, passed to
 *  createPlayers as an override. `role`/`personality` are optional
 *  free-text hints the user picked in the editor. */
export interface PackNpcOverride {
  name: string;
  personality?: string;
  role?: string;
  /** v6.39 P3 — emoji avatar glyph; rendered client-side in place of
   *  the role image. */
  avatar?: string;
}

/** v6.38 P2 — map a pack's free-text role hint to a TEAM lean. 管理层
 *  (manager/hr/finance) lean 资本家/dog; 一线打工人 (engineer/pm/designer/
 *  sales) lean 打工人/cat. Anything else → no lean (undefined). Kept as a
 *  plain object so the editor's role dropdown ids stay the single source
 *  of truth (see client CompanyPackEdit ROLE_HINTS). */
const ROLE_HINT_TEAM_LEAN: Record<string, Team> = {
  manager: Team.DOG,
  hr: Team.DOG,
  finance: Team.DOG,
  engineer: Team.CAT,
  pm: Team.CAT,
  designer: Team.CAT,
  sales: Team.CAT,
};

/**
 * v6.38 P2 — assign a fixed role multiset to players honoring per-player
 * team-lean hints, WITHOUT changing which roles exist (so cat/dog/neutral
 * balance is byte-identical to a normal game).
 *
 * Two passes:
 *   1. Players whose hint maps to an available role of the leaning team
 *      grab one (popped from that team's bucket).
 *   2. Remaining players take whatever roles are left, in pool order.
 *
 * `rolePool` is consumed by reference-free copies; returns a `Role[]`
 * aligned to player index. Bucketed by the actual team string so exotic
 * teams (e.g. lover) are handled generically.
 */
function assignRolesWithTeamLean(
  rolePool: Role[],
  roleHints: (string | undefined)[],
): Role[] {
  const count = rolePool.length;
  // Bucket available roles by their team string.
  const byTeam = new Map<string, Role[]>();
  for (const r of rolePool) {
    const team = ROLE_REGISTRY[r].team as string;
    if (!byTeam.has(team)) byTeam.set(team, []);
    byTeam.get(team)!.push(r);
  }
  const result: (Role | undefined)[] = new Array(count).fill(undefined);

  // Pass 1 — satisfy team leans where a matching role is still available.
  for (let i = 0; i < count; i++) {
    const hint = roleHints[i];
    const lean = hint ? ROLE_HINT_TEAM_LEAN[hint] : undefined;
    if (lean) {
      const bucket = byTeam.get(lean as string);
      if (bucket && bucket.length > 0) result[i] = bucket.pop()!;
    }
  }

  // Pass 2 — flatten whatever's left and fill the unassigned slots.
  const remaining: Role[] = [];
  for (const bucket of byTeam.values()) remaining.push(...bucket);
  let ri = 0;
  for (let i = 0; i < count; i++) {
    if (result[i] === undefined) result[i] = remaining[ri++];
  }
  return result as Role[];
}

export class GameEngine extends EventEmitter {
  readonly state: GameState;
  /** Wall-clock when this engine was created — used by TTL sweeper. */
  readonly createdAt: number = Date.now();
  /** v5.8.2 — spectator's X-User-Id (from game:create payload). Optional:
   *  anonymous-friendly games keep null here, in which case memory entries
   *  for this game store target_user_id=NULL (degrades to v5.8.1 behaviour:
   *  agent-archetype-only memory chain, not per-spectator). */
  readonly spectatorUserId: string | null;
  private agents: Map<string, BaseAgent> = new Map();
  private taskManager: TaskManager;
  private timeline: GameEvent[] = [];
  private running = false;
  private destroyed = false;
  private readonly speechLifetime = new AbortController();
  private discussionResolver?: () => void;
  /** v6.52 P1 — players the HR总监(detective) has already investigated, so it
   *  spends each round's check on someone new until the roster's exhausted. */
  private investigatedByDetective: Set<string> = new Set();
  /** v6.53 P2 — same, for the 数据分析师(vigilante)'s OKR-output checks. */
  private investigatedByVigilante: Set<string> = new Set();
  /** v6.56 — dead employees the 内审专员(medium) has already audited. */
  private auditedByMedium: Set<string> = new Set();
  /** v6.56 — living players the 销售冠军(adventurer) has already tailed. */
  private trackedByAdventurer: Set<string> = new Set();
  /** Compressed record of last round's discussion — fed into next round's context for memory. */
  private lastRoundSpeeches: Array<{ name: string; text: string }> = [];
  /** v6.25 P1 — psy-war leaks submitted by the spectator via GhostChatPanel's
   *  战术 @ button. FIFO, cap 5. Fed into BaseAgent.generateSpeech as
   *  "anonymous ex-coworker tips" the AI can quote/discredit/ignore.
   *  Cleared each round (`pushLeakedHint` keeps a sliding window). */
  private leakedHints: string[] = [];

  /** v6.125 — Phase C 真人场边发言(已格式化带角色署名)。滑窗 cap 6,走 PSYWAR
   *  同款注入链进 AI 讨论 prompt;每轮每角色限 HUMAN_SPEECH_PER_ROUND_CAP 条防刷屏。 */
  private readonly audience?: AudienceDirector;
  private readonly testimony: boolean;
  private observations = new Map<string, Observation>();
  private readonly director = new TestimonyDirector();
  // Do not publish a same-team betrayal while the identities are still hidden.
  private readonly pendingRelations: RelationEvent[] = [];
  private revealedRound = -1;
  private ballotResult?: SerializedGameState['ballotResult'];
  private previousGhostUse = new Set<string>();
  private sealedGrudges: Array<{ voterName:string; foeName:string; taunt:string }> = [];

  // Only the socket handler that owns this seat can request its current clue.
  seatObservation(playerId: string) {
    const p = this.state.players.find(player => player.id === playerId);
    const clue = this.observations.get(playerId);
    if (!this.testimony || !clue || this.destroyed || !p?.isAlive || p.controller !== 'human' ||
        this.state.phase === GamePhase.GAME_OVER || clue.round !== this.state.round) return;
    return { playerId, text: clue.prompt, round: clue.round, gameId: this.state.id };
  }

  private prepareStatements() {
    if (!this.testimony) return;
    this.observations = collectObservations(this.state.round, this.state.players);
    for (const id of this.seatHumanIds) {
      const clue = this.seatObservation(id);
      if (clue) this.emit('seat_observation', clue);
    }
  }

  private beginBallot() {
    this.previousGhostUse = new Set(this.state.players.filter(p => p.ghostVoteUsed).map(p => p.id));
    this.sealedGrudges = [];
    // Clear the previous round before the first phase_change snapshot.
    this.state.votes = {};
    this.state.ghostVotes = {};
  }

  private async revealBallot() {
    if (this.testimony) {
      const round = this.state.round;
      await delay(1350);
      if (this.destroyed || !this.running || this.state.round !== round) return;
    }
    await this.resolveVotes();
    await delay(this.testimony ? 2350 : 3000);
  }
  private humanSpeeches: string[] = [];
  private humanSpeechRoundCount = new Map<string, number>(); // `${round}:${role}` → count

  /** v6.83 — 观众筹码买的「裁员保护协议」:罩住的 playerId,挡一刀即消费。 */
  private interventionShieldId: string | null = null;
  /** v6.85 P2 — 双公司跨司动作台账(每司每回合限 1 次挖人)。 */
  private crossLedger: CrossActionLedger = {};
  /** v6.89 — 商业抹黑独立台账(每司每回合限 1 次曝料,不占挖角额度)。 */
  private smearLedger: CrossActionLedger = {};
  /** v6.89 — 抹黑给被黑者加的「舆论票」(targetId→票数,每轮投票前清空,
   *  resolveVotes 计票时折进其本司那一组)。 */
  private smearPressure: Record<string, number> = {};
  /** v6.83 — 观众「聚光灯」:这些鼠下次发言加戏(取走即消费)。 */
  private spotlightIds = new Set<string>();

  // ── v6.153 — 真人席位 ──────────────────────────────────────────────────────
  /** 席位台账(playerId → userId),在 engine 层只管 controller 字段与挂起等待;
   *  userId 映射由 socketHandler 维护,engine 只关心 playerId 是否 human。 */
  private seatHumanIds = new Set<string>(); // 当前 controller='human' 的 playerId 集合
  /** 讨论阶段挂起的真人发言等待:playerId → resolve(text|null)。 */
  private pendingSeatSpeeches = new Map<string, (text: string | null) => void>();
  /** 投票阶段挂起的真人投票等待:playerId → resolve(targetId|null)。 */
  private pendingSeatVotes = new Map<string, (targetId: string | null) => void>();
  /** 本轮预提交发言(在讨论开始前真人提前发来的):playerId → text。 */
  private precommittedSpeeches = new Map<string, string>();
  /** v6.fix — 本轮已提交过发言的真人席位(每轮开始前清空,防止二次提交产生下轮预提交)。 */
  private spokenThisRound = new Set<string>();
  /** 允许在测试里调小的超时时长(毫秒)。默认取 shared 常量。 */
  private _seatSpeechTimeoutMs: number = HUMAN_SEAT_SPEECH_TIMEOUT_MS;
  private _seatVoteTimeoutMs: number = HUMAN_SEAT_VOTE_TIMEOUT_MS;

  /** Child logger bound to this engine's gameId — created lazily. */
  private _log?: ReturnType<typeof logger.child>;
  private get log() {
    if (!this._log) this._log = logger.child({ gameId: this.state.id, component: 'engine' });
    return this._log;
  }

  constructor(configOrPlayerCount: Partial<GameConfig> | number = {}, spectatorUserId?: string,
    private readonly classicPreview = false) {
    super();
    this.spectatorUserId = spectatorUserId ?? null;
    const config: Partial<GameConfig> =
      typeof configOrPlayerCount === 'number'
        ? { playerCount: configOrPlayerCount }
        : configOrPlayerCount;
    const mergedConfig: GameConfig = { ...DEFAULT_GAME_CONFIG, ...config };
    this.state = {
      id: `game_${Date.now()}_${nanoid(12)}`,
      phase: GamePhase.LOBBY,
      players: [],
      round: 0,
      taskProgress: 0,
      winner: WinCondition.NONE,
      votes: {},
      ghostVotes: {},
      config: mergedConfig,
    };
    this.testimony = testimonyTable(mergedConfig, classicPreview);
    if (classicPreview && mergedConfig.audienceTopics && mergedConfig.locale === 'zh' &&
        mergedConfig.mode !== 'dual' && !mergedConfig.companyPackId) {
      this.audience = new AudienceDirector(direction => this.emit('audience_topics', direction));
      this.once('game_over', () => this.audience?.close());
    }
    this.once('game_over', ({ winner }) => {
      const batch = this.pendingRelations.splice(0);
      const winningTeam = winner === WinCondition.CAT_WIN ? Team.CAT
        : winner === WinCondition.DOG_WIN ? Team.DOG : undefined;
      if (winningTeam && mergedConfig.mode !== 'dual') {
        batch.push(...eventsFromGameEnd({
          gameId: this.state.id, ts: Date.now(),
          winnerArchs: this.state.players.filter(p => p.team === winningTeam && p.personality).map(p => p.personality!),
        }));
      }
      if (batch.length) void import('../services/relationStore')
        .then(store => store.ingestRelationEvents(batch))
        .catch(() => this.log.warn('could not save public relationships'));
    });
    this.taskManager = new TaskManager(ROOMS);
  }

  // ---------- Setup ----------

  createPlayers(
    weeklyLeaders: Record<string, string> = {},
    nominationCounts: Map<string, number> = new Map(),
    packOverride?: { npcs: PackNpcOverride[] },
    packMemoryByName: Record<string, string> = {},
  ): void {
    const count = this.state.config.playerCount;
    const preset = ROLE_PRESETS[count] ?? ROLE_PRESETS[8];
    const rolePool: Role[] = shuffle([...preset.cat, ...preset.dog, ...preset.neutral]);

    // v6.37 P4 / v6.38 P2 — pack override skips the weighted-sample step
    // and takes names verbatim from the user-curated 公司主题包. We shuffle
    // the pack as whole TUPLES so each name keeps its own personality +
    // role hint aligned (v6.38 P2 fix — previously names were shuffled
    // independently of the index-aligned personalities array, so after
    // the shuffle a name could be paired with another NPC's personality).
    // Pack is validated server-side (6-12 unique names); we fall back to
    // the AI_NAMES weighted sample whenever the pack is too small.
    let names: string[];
    let packRoleHints: (string | undefined)[] = [];
    let packAvatars: (string | undefined)[] = [];
    const personalities = assignPersonalities(count);
    if (packOverride && packOverride.npcs.length >= count) {
      const chosen = shuffle([...packOverride.npcs]).slice(0, count);
      names = chosen.map((n) => n.name);
      packRoleHints = chosen.map((n) => n.role);
      packAvatars = chosen.map((n) => n.avatar);
      // Personality hints now read from the SAME shuffled tuple, so
      // name↔personality stays consistent. Invalid hints fall through
      // to the dealt default.
      for (let i = 0; i < count; i++) {
        const hint = chosen[i].personality;
        if (hint && VALID_PERSONALITIES.has(hint)) {
          personalities[i] = hint as Personality;
        }
      }
    } else {
      // v6.156 — 非中文局只用 ASCII 英文名(AI_NAMES_EN),避免中文名出现在英/日/韩局
      const locale = this.state.config.locale ?? 'zh';
      const namePool = locale === 'zh' ? AI_NAMES : AI_NAMES_EN;
      // v6.35 P5 — weight each name by its hot-quote nomination count
      // over the last 7 days. weight = 1 + 0.5 × min(mentions, 5) — caps
      // at 3.5x so even a heavily-quoted rat doesn't show up every game.
      // (nomination counts are always keyed on AI_NAMES; for EN use uniform weights)
      const weights = namePool.map((n) => 1 + 0.5 * Math.min(nominationCounts.get(n) ?? 0, 5));
      names = weightedSample(namePool, weights, count);
    }

    // v6.38 P2 — role soft-preference. The pack's free-text role hint
    // ("manager" / "engineer" / …) maps to a TEAM lean (管理层→资本家/dog,
    // 打工人岗→cat). We redistribute the existing role multiset so hinted
    // players tend to land on their leaning team — WITHOUT changing which
    // roles exist, so the cat/dog/neutral balance is byte-identical to a
    // normal game. No-hint / unmappable-hint players take whatever's left.
    const roles = assignRolesWithTeamLean(rolePool, packRoleHints);

    // v6.16 P1 — apply per-character weekly-vote bias. For each named
    // player whose character has a "this week's winner" personality,
    // 50% chance to swap (or overwrite) their dealt personality toward
    // that winner. Reflects user votes back into actual gameplay.
    for (let i = 0; i < count; i++) {
      const leader = weeklyLeaders[names[i]];
      if (!leader || personalities[i] === (leader as Personality) || Math.random() >= 0.5) continue;
      // Prefer swap (preserves overall personality distribution if count ≤ 8)
      const swapAt = personalities.findIndex((p, j) => j !== i && p === (leader as Personality));
      if (swapAt >= 0) {
        [personalities[i], personalities[swapAt]] = [personalities[swapAt], personalities[i]];
      } else {
        // No one has it — accept a duplicate. assignPersonalities already
        // cycles when count > 8 so duplicates are allowed.
        personalities[i] = leader as Personality;
      }
    }

    for (let i = 0; i < count; i++) {
      const role = roles[i];
      const info = ROLE_REGISTRY[role];
      const personality = personalities[i];
      const player: PlayerState = {
        id: `player_${i}`,
        name: names[i],
        role,
        team: info.team,
        isAlive: true,
        position: { x: 0, y: 0, room: '开放工区' },
        tasks: [],
        killCooldown: 0,
        emergencyMeetings: this.state.config.emergencyMeetings,
        ghostVoteUsed: false,
        personality,
        // v6.39 P3 — carry the pack NPC's emoji avatar (undefined for
        // default rosters); aligned with names via the shuffled tuples.
        avatar: packAvatars[i],
      };
      this.state.players.push(player);

      // Create AI agent for this player (with personality)
      // v5.8.2 — engine pipes its spectatorUserId into every agent so
      // memory recall + write scope to this watcher's chunky-style chain.
      const agent = new BaseAgent(
        player.id, player.name, role, info.team,
        personality as Personality, this.spectatorUserId,
        // v6.51 P1 — per-NPC cross-game memory snippet (empty string for
        // default rosters or first-time pack NPCs).
        packMemoryByName[player.name],
        // v6.156 — 透传 locale 到 AI agent
        this.state.config.locale ?? 'zh',
      );
      this.agents.set(player.id, agent);
    }

    // Assign tasks to cat-team players
    for (const p of this.state.players) {
      if (p.team === Team.CAT) {
        p.tasks = this.taskManager.assignTasks(p.id, this.state.config.taskCount);
      }
    }

    // v6.55 #2 — give every player a UNIQUE avatar key so duplicate-role
    // rosters (普通员工 ×2 etc.) don't share a face. Deterministic; client
    // resolves avatarUrls[avatarKey ?? role].
    const avatarKeys = assignAvatarKeys(this.state.players);
    for (const p of this.state.players) p.avatarKey = avatarKeys[p.id];

    // v6.85 P2 — 双公司模式:8 鼠 → 4+4,每公司恰好 1 内鬼(ROLE_PRESETS[8]
    // 正好 2 狗)。分配失败(人数/狗数不符)静默退回单公司,游戏照常。
    if (this.state.config.mode === 'dual') {
      const dogs = this.state.players.filter((p) => p.team === Team.DOG).map((p) => p.id);
      const assignment = assignDualCompanies(this.state.players.map((p) => p.id), dogs);
      if (assignment) {
        for (const p of this.state.players) p.companyId = assignment[p.id];
        this.addEvent('dual_start', '🏢⚔️🏢 双公司对抗开局 — A 司 vs B 司,抢市场、防内鬼、互相挖人',
          '🏢⚔️🏢 Company Clash begins — Company A vs Company B: grab market share, watch for moles, poach each other');
      } else {
        this.state.config.mode = 'single';
        this._log?.warn?.({ count: this.state.players.length, dogs: dogs.length }, 'dual assignment failed, fallback to single');
      }
    }
  }

  // ---------- Main game loop ----------

  canStart(): boolean {
    return !this.running && !this.destroyed && this.state.phase === GamePhase.LOBBY;
  }

  async startGame(): Promise<void> {
    if (!this.canStart()) return;
    this.running = true;

    // v6.16 P1 — pull this week's character vote leaders (Record<name, personality>)
    // and pipe them to createPlayers as a 50% bias. Fail-open: if the store throws
    // / file missing, we fall back to pure-random assignment (game still starts).
    let weeklyLeaders: Record<string, string> = {};
    try {
      const wl = await getWeeklyLeaders();
      weeklyLeaders = wl.leaders;
    } catch {
      /* fail-open — vote bias is polish, not gating */
    }
    // v6.35 P5 — fetch hot-quotes nominations BEFORE createPlayers so
    // the weighted sample uses the latest 7-day counts. Fail-open: if
    // hot quotes module errors, fall back to uniform shuffle (empty map).
    let nominationCounts = new Map<string, number>();
    try {
      const { getRecentNominationCounts } = await import('../routes/hotQuotes');
      nominationCounts = await getRecentNominationCounts(AI_NAMES);
    } catch { /* uniform fallback */ }

    // v6.37 P4 — if game was created with a companyPackId, fetch the
    // pack server-side and pass the names/personalities as overrides.
    // Fail-open: missing/invalid pack falls back to the default
    // AI_NAMES roster so a broken share link never blocks game start.
    let packOverride: { npcs: PackNpcOverride[] } | undefined;
    const packMemoryByName: Record<string, string> = {};
    if (this.state.config.companyPackId) {
      try {
        const { getCompanyPackById } = await import('../routes/companyPack');
        const pack = await getCompanyPackById(this.state.config.companyPackId);
        if (pack && pack.npcs.length >= this.state.config.playerCount) {
          // Pass whole NPC tuples — createPlayers shuffles them together
          // so name↔personality↔role stay aligned (v6.38 P2).
          packOverride = {
            npcs: pack.npcs.map((n) => ({
              name: n.name,
              personality: n.personality,
              role: n.role,
              avatar: n.avatar,
            })),
          };
          // v6.51 P1 — load this pack's game history once and pre-format a
          // per-NPC grudge snippet keyed by name. createPlayers looks it up
          // after the roster shuffle. Fail-open like everything pack-related.
          Object.assign(packMemoryByName, await this.loadPackMemorySnippets(
            this.state.config.companyPackId, pack.npcs.map((n) => n.name)));
        }
      } catch { /* fail-open — pack is a bonus, not a gate */ }
    }
    this.createPlayers(weeklyLeaders, nominationCounts, packOverride, packMemoryByName);
    // v6.31 P5 — bump server stats counters once roster is populated.
    // v6.36 P3 — include hot-nominated names (count ≥ 1) so the client
    // can show a 🔥 "热门" badge on sprites the audience asked for.
    const hotNames = this.state.players
      .map((p) => p.name)
      .filter((n) => (nominationCounts.get(n) ?? 0) >= 1);
    this.emit('roster_created', {
      names: this.state.players.map((p) => p.name),
      hotNames,
    });
    // v6.33 P4 — seed leakedHints with recent spectator-submitted 班味
    // 金句 (hotQuotes pool, top 5 recent). Per-user PSYWAR submissions
    // still arrive live via socket and append on top — pool just gives
    // every game some baseline "voice from the audience" texture even
    // if no current spectator submits during this round.
    await this.seedHotQuoteHints();
    this.emitState();

    // ROLE_REVEAL
    await this.setPhase(GamePhase.ROLE_REVEAL);
    await delay(3000);

    // v6.55 #1 — wrap the whole live loop so a single phase throwing (a
    // transient LLM/TTS/network hiccup, or an edge case as players die) can't
    // leave the game FROZEN mid-phase. Before this, an uncaught throw exited
    // the loop with `running` still true and no game_over emitted → every
    // client stuck forever ("报错卡死"). Now: log it, emit a graceful
    // game_over so clients unfreeze, and ALWAYS clear `running` in finally so
    // the engine can be torn down and a fresh game started cleanly.
    try {
      // Main loop
      while (this.running && this.state.winner === WinCondition.NONE) {
        this.state.round++;
        // v6.fix — 每轮开始时清空上一轮的预提交与已发言记录(预提交在 FREE_ROAM 阶段设置,
        // 必须在此处清,不能在 runDiscussion 里清,否则会在读取之前就清掉。)
        this.precommittedSpeeches.clear();
        this.spokenThisRound.clear();

        // FREE_ROAM
        await this.setPhase(GamePhase.FREE_ROAM);
        this.prepareStatements();
        await this.runFreeRoam();

        if (this.checkWin()) break;

        // MEETING
        await this.setPhase(GamePhase.MEETING);
        await delay(2000);

        // DISCUSSION
        await this.setPhase(GamePhase.DISCUSSION);
        await this.runDiscussion();

        // VOTING
        this.beginBallot();
        await this.setPhase(GamePhase.VOTING);
        await this.runVoting();

        // VOTE_RESULT
        await this.setPhase(GamePhase.VOTE_RESULT);
        await this.revealBallot();

        if (this.checkWin()) break;
      }

      // GAME_OVER
      await this.setPhase(GamePhase.GAME_OVER);
      // v6.8 — fold final state into per-character stats. Fire-and-forget;
      // recordGameResults swallows its own errors so a stats write can never
      // block GAME_OVER signaling. Stats power PersonaCard's 战绩 line.
      void recordGameResults(this.state);
      // v6.10 — fold spectator's per-character views into their personal
      // ledger. Only when spectatorUserId is set (anonymous spectators
      // don't accumulate personalized history). Powers personalized
      // "你看过的 Top 3" on /profile.
      if (this.spectatorUserId) {
        void recordSpectatorViews(this.spectatorUserId, this.state);
      }
      // v6.51 P1 — fold this game's outcome into the pack's cross-game memory
      // so the recurring cast carries grudges/loyalties into the next game.
      // Fire-and-forget; never blocks GAME_OVER. Only when a company pack was used.
      if (this.state.config.companyPackId) {
        const packId = this.state.config.companyPackId;
        void recordPackGame(packId, {
          ts: Date.now(),
          winnerLabel: summarizeWinner(this.state.winner),
          survivors: this.state.players.filter((p) => p.isAlive).map((p) => p.name),
          eliminated: this.state.players.filter((p) => !p.isAlive).map((p) => p.name),
          roster: this.state.players.map((p) => p.name),
        }).catch((err) => console.error('[packMemory] record failed:', err));
      }
    } catch (err) {
      // A phase threw — contain it so the game ends instead of freezing.
      this.log.error({ err }, 'game loop aborted — ending gracefully to avoid a frozen game');
      // Persist a greppable crash record (stdout isn't captured when the dev
      // server runs detached) so a recurrence can actually be root-caused.
      void logEngineCrash({ gameId: this.state.id, round: this.state.round, phase: this.state.phase, err });
      try {
        this.state.phase = GamePhase.GAME_OVER;
        this.addEvent('game_over', '本局出了点状况,提前散场了(可以重开一局)');
        this.emit('game_over', { winner: this.state.winner, reason: 'engine_error' });
        this.emitState();
      } catch {
        /* even the graceful-exit emit failed — nothing more we can safely do */
      }
    } finally {
      this.audience?.close();
      this.running = false;
    }
  }

  stop(): void {
    this.audience?.close();
    this.running = false;
  }

  /**
   * Fully tear down this engine: stop the main loop, release any pending
   * discussion awaits, detach all listeners, and drop agent references.
   * Idempotent — safe to call multiple times (TTL sweep + disconnect cleanup
   * may race).
   *
   * Callers MUST remove the engine from their game Map after calling this,
   * otherwise the memory it still references (state, timeline) won't be freed.
   */
  destroy(): void {
    this.pendingRelations.length = 0;
    if (this.destroyed) return;
    this.destroyed = true;
    this.audience?.close();
    this.speechLifetime.abort();
    this.observations.clear();
    this.sealedGrudges = [];
    this.running = false;

    // Unblock any awaiter in runDiscussion — otherwise the engine's async
    // stack frame is kept alive by the pending Promise, leaking memory.
    this.discussionResolver?.();
    this.discussionResolver = undefined;

    // v6.153 — 结束所有挂起的真人席位等待,避免悬挂 Promise。
    for (const resolve of this.pendingSeatSpeeches.values()) resolve(null);
    this.pendingSeatSpeeches.clear();
    for (const resolve of this.pendingSeatVotes.values()) resolve(null);
    this.pendingSeatVotes.clear();
    this.precommittedSpeeches.clear();
    this.spokenThisRound.clear();
    this.seatHumanIds.clear();

    // Drop all EventEmitter listeners (socket handler, future subscribers).
    this.removeAllListeners();

    // Drop strong refs to agents + timeline so V8 can reclaim them even if
    // an outer closure retained this engine.
    this.agents.clear();
    this.timeline.length = 0;
    this.lastRoundSpeeches = [];
  }

  isDestroyed(): boolean {
    return this.destroyed;
  }

  // ---------- Phase runners ----------

  /**
   * Free-roam phase — v0.5+ uses a true real-time loop instead of the old
   * 1.5 s discrete steps.
   *
   * Loop = `FREE_ROAM_TICKS` ticks of `TICK_INTERVAL_MS` each (default
   * 60 × 250 ms = 15 s — v6.112 由 9 s 延长,让走位/摸鱼 micro-moment 能被看到).
   *
   * Per tick:
   *   1. For each alive player:
   *      a. Integrate position by velocity (px += vx * dt)
   *      b. If commuting AND close to destination room centre → arrive
   *      c. If settled, occasionally pick a new destination (commute) OR
   *         a new in-room micro-target (gentle wander around the room)
   *   2. Refresh the activity caption every 5th tick (~1.25s) so tooltips
   *      don't go stale and the LLM isn't being asked every 250 ms
   *   3. Emit `tick` with positions + velocities; client uses these for
   *      dead-reckoning between snapshots.
   *
   * Kill / task / body-discovery logic is preserved verbatim from the old
   * loop, just deferred to after the ticks finish.
   */
  private async runFreeRoam(): Promise<void> {
    const TICK_INTERVAL_MS = 250;          // 4 Hz, matches the v0.5 plan
    // v6.112(审计玩法 F2)— 36→60(9s→15s):9 秒里杀人/保护/技能全做完,旁观者只看到
    // 小人闪现;15 秒让走位/摸鱼 micro-moment 真能被看到,且下注窗口(free_roam 也开盘)更从容。
    // tick 是轻载荷(4Hz 位置包),多 6 秒无成本。
    const FREE_ROAM_TICKS = 60;            // 60 × 250 ms = 15 s
    const COMMUTE_START_PROB = 0.06;       // per tick(15s 窗口下起身概率更高,roam 更活)
    /** Commute speed in logical units / second. ROOM_RECTS coords go up to
     *  1000 × 700, so ~120 px/s gives a ~3-4 s cross-map walk — feels human. */
    const SPEED_PX_PER_SEC = 140;
    /** "Arrived" radius in logical units. Larger → less stuttery snap; small
     *  enough that we still pick a unique room reliably. */
    const ARRIVE_RADIUS = 24;
    const dt = TICK_INTERVAL_MS / 1000;

    this.audience?.beginWalk();
    // Initial settle: bootstrap rooms + activities + drop player on the room
    // centre. Wipes any stale commute state from a prior round.
    for (const p of this.alivePlayers()) {
      if (!p.position.room) p.position.room = randomRoom();
      this.audience?.arrive(p.id, p.position.room);
      const c = roomCenter(p.position.room) ?? { x: MAP_W / 2, y: MAP_H / 2 };
      p.position.x = c.x;
      p.position.y = c.y;
      p.position.vx = 0;
      p.position.vy = 0;
      p.position.pathProgress = undefined;
      p.position.destination = undefined;
      const roommates = this.playersInRoom(p.position.room);
      const a = assignRoomActivity(p, roommates);
      p.activity = a.activity;
      p.activityText = a.activityText;
    }
    this.emitState(); // baseline state with activities populated

    for (let t = 0; t < FREE_ROAM_TICKS; t++) {
      if (!this.running || this.destroyed) return;

      for (const p of this.alivePlayers()) {
        // 1. Integrate position by velocity
        if (p.position.vx || p.position.vy) {
          p.position.x += (p.position.vx ?? 0) * dt;
          p.position.y += (p.position.vy ?? 0) * dt;
        }

        const isCommuting = !!p.position.destination;
        if (isCommuting) {
          // Arrival check — close enough to dest room centre?
          const dest = roomCenter(p.position.destination!);
          if (dest) {
            const dx = dest.x - p.position.x;
            const dy = dest.y - p.position.y;
            const distSq = dx * dx + dy * dy;
            if (distSq <= ARRIVE_RADIUS * ARRIVE_RADIUS) {
              // Arrived at room centre: finalise room + pick activity, then
              // (v0.6.1) immediately walk toward a furniture anchor that
              // matches the activity. Player visibly drifts to a desk /
              // sofa / coffee machine instead of clustering at the centre.
              p.position.room = p.position.destination!;
              this.audience?.arrive(p.id, p.position.room);
              p.position.destination = undefined;
              p.position.pathProgress = undefined;
              const roommates = this.playersInRoom(p.position.room);
              const a = assignRoomActivity(p, roommates);
              p.activity = a.activity;
              p.activityText = a.activityText;
              const anchor = pickAnchor(p, a.activity);
              if (anchor) {
                // Aim velocity at the furniture anchor; the next few ticks
                // will integrate toward it. Once close enough we treat that
                // as the new "settled" position via the in-room arrival
                // check below (the if (isCommuting) branch only fires when
                // destination is set, so we use vx/vy with no destination
                // → the in-room movement is its own micro-state).
                const adx = anchor.x - p.position.x;
                const ady = anchor.y - p.position.y;
                const adist = Math.sqrt(adx * adx + ady * ady) || 1;
                p.position.vx = (adx / adist) * SPEED_PX_PER_SEC * 0.6;
                p.position.vy = (ady / adist) * SPEED_PX_PER_SEC * 0.6;
                // v0.6.2 — pick a carried item that fits this furniture.
                p.carrying = pickCarriedItem(a.activity, anchor.kind);
              } else {
                // No furniture matched — sit at room centre as before.
                p.position.x = dest.x;
                p.position.y = dest.y;
                p.position.vx = 0;
                p.position.vy = 0;
                p.carrying = pickCarriedItem(a.activity, null);
              }
            } else {
              // Still en-route — refresh velocity vector (in case dest moved
              // OR our speed needs a steady-state update; cheap enough to
              // recompute every tick).
              const dist = Math.sqrt(distSq);
              p.position.vx = (dx / dist) * SPEED_PX_PER_SEC;
              p.position.vy = (dy / dist) * SPEED_PX_PER_SEC;
              // Keep pathProgress as a 0..1 hint for legacy v0.4 clients.
              const fromCenter = roomCenter(p.position.room);
              if (fromCenter) {
                const totalDx = dest.x - fromCenter.x;
                const totalDy = dest.y - fromCenter.y;
                const totalDist = Math.sqrt(totalDx * totalDx + totalDy * totalDy);
                if (totalDist > 0) {
                  const traveled = Math.sqrt(
                    (p.position.x - fromCenter.x) ** 2 +
                    (p.position.y - fromCenter.y) ** 2
                  );
                  p.position.pathProgress = Math.max(0, Math.min(1, traveled / totalDist));
                }
              }
            }
          }
        } else if (p.position.vx || p.position.vy) {
          // v0.6.1 — in-room walk toward a furniture anchor (set on
          // arrival above). Reuse the same arrival check at a tighter
          // radius so the player snaps cleanly to the anchor instead of
          // overshooting on a fast tick. No room change.
          const ANCHOR_ARRIVE_RADIUS = 10;
          // Re-derive the anchor target from the activity so we're not
          // chasing stale coordinates if the activity changed mid-walk.
          const anchor = pickAnchor(p, p.activity ?? { kind: 'idle' });
          if (!anchor) {
            // Affinity gone — kill velocity, settle in place.
            p.position.vx = 0;
            p.position.vy = 0;
          } else {
            const adx = anchor.x - p.position.x;
            const ady = anchor.y - p.position.y;
            const adistSq = adx * adx + ady * ady;
            if (adistSq <= ANCHOR_ARRIVE_RADIUS * ANCHOR_ARRIVE_RADIUS) {
              // Snap + stop. Subsequent ticks fall through to the settled
              // branch and stay put until COMMUTE_START_PROB fires.
              p.position.x = anchor.x;
              p.position.y = anchor.y;
              p.position.vx = 0;
              p.position.vy = 0;
            } else {
              const adist = Math.sqrt(adistSq);
              p.position.vx = (adx / adist) * SPEED_PX_PER_SEC * 0.6;
              p.position.vy = (ady / adist) * SPEED_PX_PER_SEC * 0.6;
            }
          }
        } else if (Math.random() < COMMUTE_START_PROB) {
          // Pick a different room to walk to.
          const choices = ROOMS.filter((r) => r !== p.position.room);
          const destRoom = choices[Math.floor(Math.random() * choices.length)];
          const dest = roomCenter(destRoom);
          if (dest) {
            p.position.destination = destRoom;
            p.position.pathProgress = 0;
            const dx = dest.x - p.position.x;
            const dy = dest.y - p.position.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            p.position.vx = (dx / dist) * SPEED_PX_PER_SEC;
            p.position.vy = (dy / dist) * SPEED_PX_PER_SEC;
            p.activity = { kind: 'commute' };
            p.activityText = commuteCaption(p, destRoom);
            // v0.6.2 — drop whatever they were holding before walking off
            // (no carrying-while-walking; future v0.6.3 may keep persistent
            // items like 工牌 on a permanent slot).
            p.carrying = null;
          }
        } else {
          // Settled at anchor (or never picked one). Activity caption
          // refresh + occasional anchor-shuffle when the activity changes.
          if (t % 5 === 4) {
            const roommates = this.playersInRoom(p.position.room);
            const a = assignRoomActivity(p, roommates);
            const oldKind = p.activity?.kind;
            p.activity = a.activity;
            p.activityText = a.activityText;
            // If activity kind changed, pick a new anchor (may walk to a
            // different desk / sofa / coffee machine in the same room).
            if (oldKind !== a.activity.kind) {
              const newAnchor = pickAnchor(p, a.activity);
              if (newAnchor) {
                const ndx = newAnchor.x - p.position.x;
                const ndy = newAnchor.y - p.position.y;
                const ndist = Math.sqrt(ndx * ndx + ndy * ndy);
                if (ndist > 12) {
                  p.position.vx = (ndx / ndist) * SPEED_PX_PER_SEC * 0.5;
                  p.position.vy = (ndy / ndist) * SPEED_PX_PER_SEC * 0.5;
                }
              }
            }
          }
        }
      }

      // Broadcast the lightweight tick payload for client-side dead-reckoning.
      const tickPayload: PlayerTickInfo[] = this.state.players.map((p) => ({
        id: p.id,
        position: p.position,
        activity: p.activity,
        activityText: p.activityText,
        // v0.6.2 — carried item refreshed every tick.
        carrying: p.carrying ?? null,
      }));
      this.emit('tick', { players: tickPayload, tickAt: Date.now() });

      await delay(TICK_INTERVAL_MS);
    }

    // ---- Post-roam: original kill / task / body-discovery logic ----
    // Force everyone to settle on their target room so the kill check works
    // on real room residency, not "currently mid-corridor".
    for (const p of this.alivePlayers()) {
      if (p.position.destination) {
        const dest = roomCenter(p.position.destination);
        p.position.room = p.position.destination;
        this.audience?.arrive(p.id, p.position.room);
        if (dest) {
          p.position.x = dest.x;
          p.position.y = dest.y;
        }
        p.position.destination = undefined;
        p.position.pathProgress = undefined;
        p.position.vx = 0;
        p.position.vy = 0;
      }
    }

    // v6.52 P1 — resolve special-role night actions (medic protect / detective
    // investigate) BEFORE the kill so a protected target survives this round.
    this.resolveNightActions();

    // Dogs attempt kills
    const dogs = this.alivePlayers().filter((p) => p.team === Team.DOG && p.killCooldown <= 0);
    for (const dog of dogs) {
      const nearby = this.alivePlayers().filter(
        (p) => p.id !== dog.id && p.team !== Team.DOG && p.position.room === dog.position.room
          // v6.85 P2 — 双公司:内鬼只裁本公司同事(跳槽后跟着裁新东家)
          && (this.state.config.mode !== 'dual' || p.companyId === dog.companyId)
      );
      if (nearby.length > 0) {
        const victim = nearby[Math.floor(Math.random() * nearby.length)];
        // Attempt is consumed regardless of outcome (no re-pick on a save).
        dog.killCooldown = this.state.config.killCooldown;

        // v6.52 P1 / v6.53 P1 — resolve protections: 工会代表 nullifies,
        // 法务顾问 body-blocks (dies in the victim's place), else it lands.
        const bodyguard = this.state.players.find((p) => p.role === Role.BODYGUARD_CAT);
        const res = resolveKillTarget(victim.id, {
          protectedId: this.state.protectedPlayerId,
          bodyguardTargetId: this.state.bodyguardTargetId,
          bodyguardId: bodyguard?.id,
          bodyguardAlive: bodyguard?.isAlive ?? false,
          // v6.83 — 观众筹码买的一次性保护协议
          interventionShieldId: this.interventionShieldId ?? undefined,
        });

        if (res.outcome === 'blocked') {
          if (res.by === 'shield') {
            this.interventionShieldId = null; // 挡一刀即消费
            this.addEvent('intervene', `🛡 观众众筹的「裁员保护协议」生效 — ${victim.name} 这刀被合同条款弹开了`,
              `🛡 The audience-funded "layoff protection agreement" kicked in — ${victim.name} dodged the cut on a contract clause`);
          } else {
            this.addEvent('protect', `${victim.name} 本来要被"优化",被工会代表暗中保住了`,
              `${victim.name} was about to be "restructured out", but the union rep quietly saved them`);
          }
          this.emitState();
          break;
        }

        // Whoever actually goes down — the victim, or the 法务顾问 who threw
        // itself in front.
        const downed = this.state.players.find((p) => p.id === res.dies) ?? victim;
        downed.isAlive = false;
        this.state.deadBodyLocation = downed.position.room;

        if (res.outcome === 'intercepted') {
          this.addEvent('intercept', `${downed.name}(法务顾问)用法律手段替 ${victim.name} 挡了一刀,自己被"优化"了`,
            `${downed.name} (Legal Counsel) took the hit for ${victim.name} and got "restructured out" instead`);
        } else {
          this.addEvent('kill', `${dog.name} 在 ${downed.position.room} "优化"了 ${downed.name}`,
            `${dog.name} "restructured out" ${downed.name} in the ${this.roomEn(downed.position.room)}`);
        }
        this.emit('kill', {
          killerId: dog.id,
          killerName: dog.name,
          victimId: downed.id,
          victimName: downed.name,
          location: downed.position.room,
          // v6.24 P1 — include personality so the client's EliminationReveal
          // doesn't race a stale players.find lookup.
          victimPersonality: downed.personality,
        });
        this.emitState();
        break; // Only one kill per free-roam
      }
    }

    // Cat players do tasks
    for (const p of this.alivePlayers().filter((pp) => pp.team === Team.CAT)) {
      this.taskManager.progressTasks(p.id, p.position.room);
    }
    this.updateTaskProgress();

    // Reduce kill cooldowns
    for (const p of this.alivePlayers()) {
      if (p.killCooldown > 0) p.killCooldown--;
    }

    // Random body discovery triggers meeting
    if (this.state.deadBodyLocation) {
      const discoverer = this.alivePlayers().find(
        (p) => p.position.room === this.state.deadBodyLocation && p.team !== Team.DOG
      );
      if (discoverer) {
        this.state.meetingCaller = discoverer.id;
        this.addEvent('body_found', `${discoverer.name} 在 ${this.state.deadBodyLocation} 发现有人被裁了!`,
          `${discoverer.name} found someone laid off in the ${this.roomEn(this.state.deadBodyLocation)}!`);
      }
    }
  }

  /** Return all alive players currently in a given room (excludes commuters). */
  private playersInRoom(room: string): PlayerState[] {
    return this.alivePlayers().filter(
      (p) => p.position.room === room && typeof p.position.pathProgress !== 'number',
    );
  }

  private directorCue(id: string) {
    const audienceQuestion = this.audience?.take();
    if (!audienceQuestion) return {};
    return {
      audienceQuestion,
      audienceFacts: this.audience?.account(id, this.state.taskProgress, audienceQuestion),
    };
  }

  private async runDiscussion(): Promise<void> {
    const alive = this.alivePlayers();
    const dead = this.deadPlayers();
    const question = this.director.question(this.state.round);
    const context = this.buildDiscussionContext() + (question ? '\n【导演追问】' + question : '');

    // v6.fix — precommittedSpeeches.clear() 已移到主循环 round++ 之后,
    // 在这里清空会导致读取前就清掉 FREE_ROAM 阶段提交的预发言。

    // v6.153 — 区分 AI 玩家和真人席位玩家
    const humanSeatAlive = alive.filter((p) => p.controller === 'human');
    const aiAlive = alive.filter((p) => p.controller !== 'human');

    // Speakers go in a randomized order so the "first speaker sets the tone" role rotates.
    // 真人席位玩家不参与 AI 两波生成
    const speakingOrder = shuffle(aiAlive);

    // ------------------------------------------------------------------
    // 2-wave parallelization. The original implementation generated each
    // speech sequentially so late speakers could react to earlier ones
    // (cascading debate). That correctness property is worth preserving,
    // but 8 × ~4s serial ≈ 32 s is unacceptable for UX.
    //
    // Compromise: split speakers into two waves (first-half, second-half).
    // Wave 1 speaks in parallel to set the tone. Wave 2 speaks in parallel
    // while seeing ALL of Wave 1's speeches as prior context. This keeps
    // the "responders react to openers" dynamic natural debates already
    // have, while cutting wall-clock to 2 × ~4s ≈ 8-10s.
    //
    // For tiny games (≤3 alive) a single wave is fine — there's not much
    // back-and-forth to lose.
    // ------------------------------------------------------------------
    // Trial tables allow a reply to the immediately preceding statement.
    // Other tables keep two parallel waves and their current latency.
    const WAVE_COUNT = this.testimony ? Math.max(1, speakingOrder.length) : speakingOrder.length <= 3 ? 1 : 2;
    const waveSize = speakingOrder.length > 0
      ? Math.ceil(speakingOrder.length / WAVE_COUNT)
      : 1;
    const waves: PlayerState[][] = [];
    for (let i = 0; i < speakingOrder.length; i += waveSize) {
      waves.push(speakingOrder.slice(i, i + waveSize));
    }

    const speeches: Array<{
      playerId: string; playerName: string; text: string;
      role: string; team: Team; isHuman: boolean;
    }> = [];

    // v6.153 — 为每个真人席位启动等待 Promise(与 AI 生成并行)
    const humanSpeechPromises = humanSeatAlive.map((player) => {
      // 先检查是否有预提交
      const precommitted = this.precommittedSpeeches.get(player.id);
      if (precommitted) {
        this.precommittedSpeeches.delete(player.id);
        return Promise.resolve({ player, text: precommitted, fromPrecommit: true });
      }
      // 发 seat_prompt 并开始计时
      this.emit('seat_prompt', {
        playerId: player.id,
        kind: 'speech',
        timeoutMs: this._seatSpeechTimeoutMs,
        round: this.state.round,
      });
      const waitForHuman = new Promise<string | null>((resolve) => {
        const timer = setTimeout(() => {
          this.pendingSeatSpeeches.delete(player.id);
          // v6.160 — 超时即由 AI 代打,这一席本轮算「已发言」:迟到的提交按 already_spoken 拒绝,
          // 不再落进预提交表(之前会漏标,迟到包可能变成下一轮的预提交)。
          this.spokenThisRound.add(player.id);
          resolve(null);
        }, this._seatSpeechTimeoutMs);
        this.pendingSeatSpeeches.set(player.id, (text) => {
          clearTimeout(timer);
          resolve(text);
        });
      });
      return waitForHuman.then((text) => ({ player, text, fromPrecommit: false }));
    });

    const previewRound = this.state.round;
    const canPreview = this.classicPreview && process.env.OFFICE_ZOO_SPEECH_STREAM === '1' &&
      !isHosted() && keyMode() === 'server' && !currentByok() && serverKeyConfigured() && this.state.config.mode !== 'dual';
    let sequence = 0;
    let withdrawn = false;
    const previewActive = () => !this.destroyed && !withdrawn &&
      this.state.round === previewRound && this.state.phase === GamePhase.DISCUSSION;
    const retract = (playerId: string) => {
      if (!sequence || !previewActive() || playerId !== speakingOrder[0]?.id) return;
      withdrawn = true;
      this.emit('speech_retract', { gameId: this.state.id, round: previewRound, playerId, seq: ++sequence });
    };
    for (const wave of waves) {
      if (this.destroyed) return;
      // Snapshot priorSpeeches AT WAVE START so all speakers in this wave see
      // the same context (deterministic). Speakers within a wave don't react
      // to each other — they react to the wave(s) before them.
      const priorSpeeches = speeches.map((s) => ({ name: s.playerName, text: s.text }));

      const waveResults = await Promise.allSettled(
        wave.map(async (player) => {
          const agent = this.agents.get(player.id);
          if (!agent) {
            return { player, text: this.fallbackSpeech(player) };
          }
          // BaseAgent.generateSpeech never throws (callLLMWithTimeout returns
          // fallback on failure), but wrap anyway — any future change that
          // lets it throw shouldn't short-circuit the wave.
          try {
            // v5.8.1 — pass game scope so BaseAgent can recall cross-game
            // memories for this personality archetype. Safe to pass even
            // when memory subsystem is down (recall fails open).
            const text = await agent.generateSpeech(context, priorSpeeches, {
              gameId: this.state.id,
              round: this.state.round,
              preview: canPreview && player.id === speakingOrder[0]?.id ? {
                signal: this.speechLifetime.signal,
                retract: () => retract(player.id),
                publish: (text) => {
                  if (!previewActive()) return;
                  this.emit('speech_delta', {
                    gameId: this.state.id, round: previewRound, playerId: player.id, seq: ++sequence, text,
                  });
                },
              } : undefined,
              // v6.25 P1 — feed user-submitted psy-war leaks into the
              // speech prompt. AI may believe / discredit / ignore based
              // on personality. Capped to 5 in BaseAgent itself.
              leakedHints: this.leakedHints,
              // v6.125 — 真人场边发言(带角色署名),AI 需正面接招不能装没听见
              humanSpeeches: this.humanSpeeches,
              // One speaker gets a question. No director input in vote prompts.
              ...this.directorCue(player.id),
              observation: this.observations.get(player.id),
              // v6.83 — 观众聚光灯:取走即消费(delete 返回 true = 本次加戏)。
              spotlight: this.spotlightIds.delete(player.id),
            });
            return { player, text };
          } catch {
            retract(player.id);
            return { player, text: this.fallbackSpeech(player) };
          }
        }),
      );

      // Preserve the speakingOrder sequence inside each wave so the UI shows
      // speeches in a consistent order (not dependent on which LLM call
      // returned first).
      for (let i = 0; i < wave.length; i++) {
        const r = waveResults[i];
        const player = wave[i];
        const text =
          r.status === 'fulfilled' ? r.value.text : this.fallbackSpeech(player);
        speeches.push({
          playerId: player.id,
          playerName: player.name,
          text,
          role: player.role,
          team: player.team,
          isHuman: false,
        });
      }
    }

    // v6.153 — AI 两波全部完成后,再 await 真人的等待结果
    const humanResults = await Promise.allSettled(humanSpeechPromises);
    // 先处理按时提交的真人发言
    const timedOutHumans: Array<{ player: PlayerState }> = [];
    for (const r of humanResults) {
      if (r.status !== 'fulfilled') continue;
      const { player, text } = r.value;
      if (text) {
        // 真人按时提交:直接采用,排在 AI 之后,带 isHuman 标记
        speeches.push({
          playerId: player.id,
          playerName: player.name,
          text,
          role: player.role,
          team: player.team,
          isHuman: true,
        });
      } else {
        // 超时/释放:收集后并行代打(v6.fix — 原串行叠加延迟 N×LLM 耗时)
        timedOutHumans.push({ player });
      }
    }
    // v6.fix — 并行代打所有超时真人席位,避免 N 倍串行延迟
    // A substitute speaks as AI. Only earlier AI lines are eligible for a
    // verbatim quote, otherwise a redacted seat line survives in its reply.
    const priorSpeeches = speeches
      .filter((s) => !s.isHuman)
      .map((s) => ({ name: s.playerName, text: s.text }));
    const fallbackResults = await Promise.allSettled(
      timedOutHumans.map(async ({ player }) => {
        const agent = this.agents.get(player.id);
        const fallbackText = agent
          ? await agent.generateSpeech(context, priorSpeeches, {
              gameId: this.state.id,
              round: this.state.round,
              leakedHints: this.leakedHints,
              humanSpeeches: this.humanSpeeches,
              ...this.directorCue(player.id),
              observation: this.observations.get(player.id),
              spotlight: false,
            }).catch(() => this.fallbackSpeech(player))
          : this.fallbackSpeech(player);
        return { player, fallbackText };
      }),
    );
    for (const r of fallbackResults) {
      if (r.status !== 'fulfilled') continue;
      const { player, fallbackText } = r.value;
      speeches.push({
        playerId: player.id,
        playerName: player.name,
        text: fallbackText,
        role: player.role,
        team: player.team,
        isHuman: false,
      });
      this.emit('seat_timeout', { playerId: player.id, kind: 'speech' });
    }

    if (this.testimony) {
      this.log.info({ round: this.state.round, ...mentionStats(speeches, this.observations) }, 'testimony name mentions');
    }
    // Remember this round's speeches so future rounds can reference them
    this.lastRoundSpeeches = speeches.map((s) => ({ name: s.playerName, text: s.text }));

    // Ghost comments (弹幕吐槽) — no cascading reaction needed, fully parallel.
    if (dead.length > 0) {
      const ghostResults = await Promise.allSettled(
        dead.map(async (ghost) => {
          const agent = this.agents.get(ghost.id);
          if (!agent) return null;
          const text = await agent.generateGhostComment(context);
          return {
            playerId: ghost.id,
            playerName: ghost.name,
            text,
            role: ghost.role,
            team: ghost.team,
          };
        }),
      );
      const ghostComments = ghostResults
        .filter(
          (r): r is PromiseFulfilledResult<{
            playerId: string;
            playerName: string;
            text: string;
            role: string;
            team: Team;
          }> => r.status === 'fulfilled' && r.value !== null,
        )
        .map((r) => r.value);
      if (ghostComments.length > 0) {
        this.emit('ghost_comments', ghostComments);
      }
    }

    // Emit all speeches as a batch - socket handler will process sequentially
    // Wait for socket handler to signal completion via resolveDiscussion()
    //
    // Deadlock defense: if the socket handler crashes / all clients disconnect
    // / processSpeechQueue hangs, we MUST still unblock the game loop or the
    // whole game halts indefinitely (and eventually runs out of sockets).
    //
    // Budget: 8 speeches × ~20s each + buffer ≈ 4 min. Anything beyond that is
    // pathological — force resolve so the game can advance to voting.
    const DISCUSSION_HARD_TIMEOUT_MS = 4 * 60 * 1000;

    // v6.160 — 引擎在 AI 波次 await 期间被 destroy:监听已全部移除,discussionResolver 也已清过,
    // 若继续往下走只能等 4 分钟硬超时才释放这条异步栈。直接返回。
    if (this.destroyed) return;

    const waitForPlayback = new Promise<void>((resolve) => {
      this.discussionResolver = resolve;
    });

    let hardTimer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<void>((resolve) => {
      hardTimer = setTimeout(() => {
        this.log.warn(
          { timeoutMs: DISCUSSION_HARD_TIMEOUT_MS },
          'discussion playback exceeded hard timeout — force-resolving',
        );
        resolve();
      }, DISCUSSION_HARD_TIMEOUT_MS);
    });

    try {
      this.emit('discussion_speeches', speeches);
      await Promise.race([waitForPlayback, timeoutPromise]);
    } finally {
      if (hardTimer) clearTimeout(hardTimer);
      // Always clear the resolver — if the timeout won the race, the socket
      // handler may still invoke resolveDiscussion() later; make it a no-op.
      this.discussionResolver = undefined;
    }
  }

  /** Called by socket handler when all speeches have been played */
  resolveDiscussion(): void {
    this.discussionResolver?.();
    this.discussionResolver = undefined;
  }

  private async runVoting(): Promise<void> {
    this.state.votes = {};
    this.state.ghostVotes = {};
    this.smearPressure = {}; // v6.89 — 每轮投票前清掉上一轮的抹黑舆论票
    const alive = this.alivePlayers();
    const dead = this.deadPlayers().filter((p) => !p.ghostVoteUsed);
    const context = this.buildDiscussionContext();
    const aliveCandidates = alive.map((p) => ({ id: p.id, name: p.name }));

    // v6.75 ① — 关系网反哺投票:先把整图 + archetype↔playerId 映射备好(best-effort);投完
    // 票后用真·世仇把票拽过去(不只嘴上记仇)。读图失败退回空图 = 不反哺,绝不阻断投票。
    const relationGraph = await this.loadRelationGraphSafe();
    const archByPlayer = new Map<string, string>();
    const playerByArch = new Map<string, string>();
    const nameById = new Map<string, string>();
    for (const p of alive) {
      nameById.set(p.id, p.name);
      if (p.personality) {
        archByPlayer.set(p.id, p.personality);
        if (!playerByArch.has(p.personality)) playerByArch.set(p.personality, p.id);
      }
    }

    // v6.85 P2 — 双公司:先跑跨司动作(挖人,吃关系图),再各司关起门投票。
    const isDual = this.state.config.mode === 'dual';
    if (isDual) {
      await this.maybeCrossActions(relationGraph);
      this.maybeCrossSmear(); // v6.89 — 挖角之后放风抹黑(给被黑者加舆论票)
    }
    /** 双公司时投票/旧账都只在本公司圈内;单公司 = 全员。
     *  v6.fix — 内部复用 getSeatCandidates 保证与 pushSeatVote 的校验逻辑完全一致。 */
    const candidatesFor = (p: PlayerState) =>
      this.getSeatCandidates(p, alive).map((c) => ({ id: c.id, name: c.name }));

    // v6.153 — 区分真人席位和 AI,分别并行处理
    const humanSeatVoters = alive.filter((p) => p.controller === 'human');
    const aiVoters = alive.filter((p) => p.controller !== 'human');

    // 为每个真人席位启动等待(与 AI 投票并行)
    const humanVotePromises = humanSeatVoters.map((player) => {
      const myCandidates = candidatesFor(player);
      // v6.fix — 客户端期望 string[](playerId 列表);原来发送 {id,name}[] 导致 UI 无法渲染候选人
      const myCandidateIds = this.getSeatCandidates(player, alive).map((c) => c.id);
      this.emit('seat_prompt', {
        playerId: player.id,
        kind: 'vote',
        candidates: myCandidateIds,
        timeoutMs: this._seatVoteTimeoutMs,
        round: this.state.round,
      });
      const waitForHuman = new Promise<string | null>((resolve) => {
        const timer = setTimeout(() => {
          this.pendingSeatVotes.delete(player.id);
          resolve(null);
        }, this._seatVoteTimeoutMs);
        this.pendingSeatVotes.set(player.id, (targetId) => {
          clearTimeout(timer);
          resolve(targetId);
        });
      });
      return waitForHuman.then((targetId) => ({ player, targetId }));
    });

    // All alive AI players vote simultaneously
    const votePromises = aiVoters.map(async (player) => {
      const agent = this.agents.get(player.id);
      if (!agent) return;

      const myCandidates = candidatesFor(player);
      const myCandidateArchs = myCandidates
        .map((c) => archByPlayer.get(c.id))
        .filter((a): a is string => !!a);
      try {
        const target = await agent.generateVote(context, myCandidates);
        this.state.votes[player.id] = this.grudgeRedirect(
          player, target, relationGraph, archByPlayer, playerByArch, nameById, myCandidateArchs,
        );
      } catch {
        // Random vote on failure(双公司时也只随机到本公司)
        const others = myCandidates.filter((c) => c.id !== player.id);
        const pick = others[Math.floor(Math.random() * others.length)];
        this.state.votes[player.id] = pick?.id ?? 'skip';
      }
    });

    // Dead players use ghost vote (劳动仲裁投票) - each can only vote once ever.
    //
    // v6.24 P2 — emit a real-time `ghost_vote_cast` event the instant each
    // ghost picks their target, so the GhostChatPanel ally indicator and
    // the GameMap 👻N dot can update incrementally during voting phase
    // (previously the tally arrived in one batch at vote_result).
    const ghostVotePromises = dead.map(async (ghost) => {
      const agent = this.agents.get(ghost.id);
      if (!agent) return;

      try {
        const target = await agent.generateGhostVote(context, candidatesFor(ghost));
        if (target !== 'pass') {
          this.state.ghostVotes[ghost.id] = target;
          ghost.ghostVoteUsed = true;
          this.addEvent('ghost_vote', `离职员工 ${ghost.name} 发起了劳动仲裁投票!`,
            `Ex-employee ${ghost.name} filed a labor-arbitration vote!`);
          // Real-time signal — single ghost just voted.
          if (!this.testimony) this.emit('ghost_vote_cast', {
            ghostId: ghost.id,
            ghostName: ghost.name,
            target,
          });
        }
      } catch {
        // Ghost votes default to pass on failure (save for later)
      }
    });

    // v6.153 — 处理真人席位投票结果(与 AI 投票并行等待)
    const humanVoteSettled = await Promise.allSettled(humanVotePromises);
    for (const r of humanVoteSettled) {
      if (r.status !== 'fulfilled') continue;
      const { player, targetId } = r.value;
      if (targetId !== null) {
        // pushSeatVote 已写入 state.votes,这里只需记录;不再经过 grudgeRedirect
        // (真人投票是自由意志,不被 AI 仇恨链改票)
      } else {
        // 超时/释放:用 AI 代投
        const agent = this.agents.get(player.id);
        const myCandidates = candidatesFor(player);
        const myCandidateArchs = myCandidates
          .map((c) => archByPlayer.get(c.id))
          .filter((a): a is string => !!a);
        try {
          const target = agent
            ? await agent.generateVote(context, myCandidates)
            : myCandidates.filter((c) => c.id !== player.id)[0]?.id ?? 'skip';
          this.state.votes[player.id] = this.grudgeRedirect(
            player, target, relationGraph, archByPlayer, playerByArch, nameById, myCandidateArchs,
          );
        } catch {
          const others = myCandidates.filter((c) => c.id !== player.id);
          this.state.votes[player.id] = others[Math.floor(Math.random() * others.length)]?.id ?? 'skip';
        }
        this.emit('seat_timeout', { playerId: player.id, kind: 'vote' });
      }
    }

    // Use allSettled: a single rejection from Promise.all short-circuits the
    // remaining voters, but their async writes to state.votes / state.ghostVotes
    // still land — potentially AFTER resolveVotes() has run, producing phantom
    // votes. allSettled guarantees every voter has finished writing before we
    // tally. Inner try/catch should already prevent rejection, but this is the
    // last line of defense for unexpected sync failures (e.g. corrupted agent).
    const settled = await Promise.allSettled([...votePromises, ...ghostVotePromises]);
    const rejections = settled.filter((r) => r.status === 'rejected');
    if (rejections.length > 0) {
      this.log.warn(
        {
          rejected: rejections.length,
          total: settled.length,
          reasons: rejections.map((r) => (r as PromiseRejectedResult).reason),
        },
        'vote promises rejected unexpectedly',
      );
    }

    if (!this.testimony) this.recordSuspicions();
  }

  private recordSuspicions() {
    // v6.8 — record per-character suspicion tally for PersonaCard stats.
    // Looks up each vote target's character name (lookup-by-id from the
    // alive roster) and bumps their suspicionsReceived counter. Ghost
    // votes count the same — they're still suspicion votes against the
    // target. Fire-and-forget; recordVoteAgainst swallows its own errors.
    const idToName = new Map<string, string>();
    for (const p of this.state.players) idToName.set(p.id, p.name);
    for (const targetId of [
      ...Object.values(this.state.votes),
      ...Object.values(this.state.ghostVotes),
    ]) {
      if (targetId === 'skip') continue;
      const targetName = idToName.get(targetId);
      if (targetName) void recordVoteAgainst(targetName, this.state.id);
    }
  }

  private async resolveVotes(): Promise<void> {
    // v6.85 P2 — 分组结算:单公司 = 一个全员组(行为与历史版本完全一致);
    // 双公司 = 按投票者所属公司拆两组,各组独立计票/独立开除(一轮最多裁 2 人,
    // 每司 1 人)。每组发自己的 vote_result(双司时带 company 字段;客户端
    // 双司适配在 v6.86 演出层 —— 当前 dual 尚无 UI 入口,不影响线上)。
    const isDual = this.state.config.mode === 'dual';
    const companyOf = (pid: string): CompanyId | undefined =>
      this.state.players.find((p) => p.id === pid)?.companyId;
    const groups: Array<{ company?: CompanyId; votes: Record<string, string>; ghostVotes: Record<string, string> }> =
      isDual
        ? (['a', 'b'] as const).map((c) => ({
            company: c,
            votes: Object.fromEntries(Object.entries(this.state.votes).filter(([vid]) => companyOf(vid) === c)),
            ghostVotes: Object.fromEntries(Object.entries(this.state.ghostVotes).filter(([gid]) => companyOf(gid) === c)),
          }))
        : [{ votes: this.state.votes, ghostVotes: this.state.ghostVotes }];

    // v6.86 — 各组算各组的,但**只发一次 vote_result**(单司 1 组=原行为;
    // 双司把两组结果并进 dualEliminations[],避免客户端收到两次 vote_result 造成
    // 裁员立绘闪屏 / 下注盘双计 / ghostVotes 覆盖)。
    type ElimResult = { company?: CompanyId; eliminated?: string; eliminatedRole?: string; eliminatedPersonality?: string };
    const results: ElimResult[] = [];

    for (const g of groups) {
      const tally: Record<string, number> = {};
      for (const target of Object.values(g.votes)) tally[target] = (tally[target] || 0) + 1;
      for (const target of Object.values(g.ghostVotes)) tally[target] = (tally[target] || 0) + 1;
      // v6.89 — 商业抹黑舆论票:只折进被黑者本司那一组(单司局 smearPressure 恒空,零影响)。
      if (isDual) {
        for (const [tid, n] of Object.entries(this.smearPressure)) {
          if (companyOf(tid) === g.company) tally[tid] = (tally[tid] || 0) + n;
        }
      }

      const maxVotes = Object.values(tally).reduce((m, c) => Math.max(m, c), 0);
      const topCandidates = maxVotes > 0
        ? Object.entries(tally).filter(([, c]) => c === maxVotes)
        : [];
      const eliminated: string | undefined = topCandidates.length === 1 ? topCandidates[0][0] : undefined;

      const res: ElimResult = { company: g.company, eliminated };
      const tag = g.company ? `【${g.company === 'a' ? 'A 司' : 'B 司'}】` : '';

      if (eliminated && eliminated !== 'skip') {
        const player = this.state.players.find((p) => p.id === eliminated);
        if (player) {
          player.isAlive = false;
          res.eliminatedRole = player.role;
          res.eliminatedPersonality = player.personality;
          const ghostVoters = Object.keys(g.ghostVotes).filter((gid) => g.ghostVotes[gid] === eliminated);
          const ghostSuffix = ghostVoters.length > 0 ? ` (含${ghostVoters.length}票劳动仲裁)` : '';
          this.addEvent('vote_out', `${tag}${player.name} 被投票开除了${ghostSuffix}! 职位: ${ROLE_REGISTRY[player.role as Role]?.displayNameCN ?? player.role}`, undefined, player.id);
        }
      } else {
        this.addEvent('vote_skip', `${tag}投票平局，无人被开除`);
      }
      results.push(res);

      // v6.75 — 关系网按组喂(双司各喂各的票面,被裁者只记本司投他的人)
      void this.recordRoundRelations({
        gameId: this.state.id, round: this.state.round,
        votes: { ...g.votes },
        players: this.state.players.map((p) => ({
          id: p.id, personality: p.personality, team: p.team as unknown as string | undefined,
        })),
        eliminatedId: eliminated && eliminated !== 'skip' ? eliminated : null,
      });
    }

    // 主被裁者(单司就是唯一那个;双司取第一个真被裁的,给立绘/下注盘用单值口径)
    const primary = results.find((r) => r.eliminated && r.eliminated !== 'skip') ?? results[0];
    const eliminated = primary?.eliminated;

    if (this.testimony) {
      const ids = [...Object.values(this.state.votes), ...Object.values(this.state.ghostVotes)];
      const out = this.state.players.find(p => p.id === eliminated);
      this.ballotResult = {
        round: this.state.round,
        name: out?.name,
        personality: out?.personality,
        total: ids.filter(id => id !== 'skip').length,
        support: out ? ids.filter(id => id === out.id).length : 0,
      };
    }
    this.revealedRound = this.state.round;
    this.emit('vote_result', {
      votes: this.state.votes,
      ghostVotes: this.state.ghostVotes,
      eliminated,
      eliminatedRole: primary?.eliminatedRole,
      // v6.24 P1 — include eliminated personality so client's
      // EliminationReveal can read it directly instead of doing a
      // potentially-stale players.find lookup.
      eliminatedPersonality: primary?.eliminatedPersonality,
      // v6.86 — 双公司:两司开除汇总(单司 undefined)。客户端用它显示「A 司开了X / B 司开了Y」。
      ...(this.state.config.mode === 'dual' ? { dualEliminations: results } : {}),
    });

    if (this.testimony) {
      this.director.observe(this.state.round, [
        ...Object.values(this.state.votes), ...Object.values(this.state.ghostVotes),
      ], eliminated);
      this.recordSuspicions();
      for (const detail of this.sealedGrudges) this.emit('grudge_vote', detail);
      this.sealedGrudges = [];
    }
    // v5.8.1 — round-end memory writes. Fire-and-forget; failure must
    // not block the engine tick. We snapshot the data the hook needs
    // BEFORE the void IIFE because the engine state mutates as the
    // game advances and we don't want races.
    const eliminatedSnapshot = eliminated && eliminated !== 'skip'
      ? this.state.players.find((p) => p.id === eliminated)
      : null;
    const survivorsSnapshot = this.state.players
      .filter((p) => p.isAlive)
      .map((p) => ({ id: p.id, name: p.name, personality: p.personality }));
    const gameId = this.state.id;
    const round = this.state.round;
    void this.recordRoundMemory({
      gameId, round,
      eliminated: eliminatedSnapshot
        ? { id: eliminatedSnapshot.id, name: eliminatedSnapshot.name, personality: eliminatedSnapshot.personality }
        : null,
      survivors: survivorsSnapshot,
    });

    // (v6.75 的关系网钩子已在上面的分组循环里按组喂 —— 双司各记各的账。)

    this.state.deadBodyLocation = undefined;
    this.state.meetingCaller = undefined;
    this.emitState();
  }

  /** v5.8.1 — per-round memory batch. One entry per surviving agent
   *  (witness summary) + a high-importance self-entry for whoever got
   *  eliminated. Skips agents without a personality (memory is keyed by
   *  personality archetype — no personality = no chunky-style identity).
   *
   *  Importance ranks:
   *  - 0.5 default for witness ("我看到了 X 被投出")
   *  - 0.9 for self-elimination ("我被开除了") — strongest signal
   *  - 0.8 for skip-round ("没人被投, 我活下来一轮")
   *
   *  Fully best-effort: a single failed embedding or DB hiccup loses
   *  the round's memories but doesn't impact the live game. */
  private async recordRoundMemory(args: {
    gameId: string;
    round: number;
    eliminated: { id: string; name: string; personality?: string } | null;
    survivors: Array<{ id: string; name: string; personality?: string }>;
  }): Promise<void> {
    try {
      // Lazy-require so engine doesn't carry a hard dependency on pgvector
      // for tests that stand it up in isolation. Dynamic ESM import keeps
      // the module unloaded until the first round-end actually fires.
      const { writeMemoryBatch } = await import('../services/memoryWrite');
      const entries = [];
      const locale = this.state.config.locale ?? 'zh';
      // v5.8.2 — tag every entry with the spectator's userId (null for
      // anonymous games). Future recalls filtered by target_user_id only
      // see memories from games THIS spectator watched.
      const spectator = this.spectatorUserId;
      // Witness entries for survivors
      for (const s of args.survivors) {
        if (!s.personality) continue;
        // Don't write a witness entry to the eliminated agent here —
        // they get a higher-importance self-entry below.
        if (args.eliminated && s.id === args.eliminated.id) continue;
        entries.push({
          agentArchetype: s.personality, locale,
          targetUserId: spectator,
          sourceGameId: args.gameId,
          sourceRound: args.round,
          kind: 'event' as const,
          content: roundNote(locale, args.round, args.eliminated?.name),
          importance: args.eliminated ? 0.5 : 0.6,
          targetPlayerId: args.eliminated?.id ?? null,
        });
      }
      // Self-elimination entry — strongest memory signal.
      if (args.eliminated && args.eliminated.personality) {
        entries.push({
          agentArchetype: args.eliminated.personality, locale,
          targetUserId: spectator,
          sourceGameId: args.gameId,
          sourceRound: args.round,
          kind: 'event' as const,
          content: roundNote(locale, args.round, undefined, true),
          importance: 0.9,
        });
      }
      if (entries.length === 0) return;
      await writeMemoryBatch(entries);
      this._log?.debug({ count: entries.length, round: args.round }, 'wrote round memory');

      // The current belief writer produces Chinese text only.
      if (locale !== 'zh') return;
      // v5.9.0 — reflection trigger. Every ROUND_TRIGGER (=5) rounds, the
      // surviving agents' accumulated event memories get condensed into
      // 3-5 high-level beliefs. We fire reflection per unique personality
      // so we don't waste LLM calls on duplicate (archetype, spectator)
      // pairs (an 8-player game has 8 personalities, but each only
      // needs one reflection pass).
      const { maybeReflect } = await import('../services/reflectionLoop');
      const uniqueArchetypes = Array.from(
        new Set(args.survivors.map((s) => s.personality).filter((p): p is string => !!p))
      );
      // Reuse the spectator binding declared above for the witness writes.
      // Fire in parallel — each reflection is independent. Each call is
      // self-gated by maybeReflect's threshold check, so calling it on
      // every round-end is safe and cheap when no trigger has fired.
      const results = await Promise.allSettled(
        uniqueArchetypes.map((arche) =>
          maybeReflect({
            agentArchetype: arche,
            targetUserId: spectator,
            sourceGameId: args.gameId,
            currentRound: args.round,
          })
        )
      );
      const triggered = results.filter(
        (r): r is PromiseFulfilledResult<{ triggered: boolean; beliefsWritten?: number }> =>
          r.status === 'fulfilled' && r.value.triggered === true
      );
      if (triggered.length > 0) {
        const totalBeliefs = triggered.reduce((s, r) => s + (r.value.beliefsWritten ?? 0), 0);
        this._log?.info({
          archetypes: triggered.length,
          beliefs: totalBeliefs,
          round: args.round,
        }, 'reflection fired');
      }
    } catch (err) {
      this._log?.debug({ err: (err as Error).message }, 'memory write skipped');
    }
  }

  /** v6.75 — 跨局「关系网」ingest。把这轮投票(playerId 键)映射成 archetype 键,派生
   *  记仇/记恩事件喂进 relationStore。被开除者记住每个投他的人(同阵营=叛变)。纯查表 + 一次落盘,
   *  best-effort:任何失败只记 debug,绝不阻断引擎 tick。平票轮(无人开除)直接跳过。 */
  private async recordRoundRelations(args: {
    gameId: string;
    round: number;
    votes: Record<string, string>;
    players: Array<{ id: string; personality?: string; team?: string }>;
    eliminatedId: string | null;
  }): Promise<void> {
    const out = args.players.find(p => p.id === args.eliminatedId);
    if (!out?.personality) return;
    // In a 10/12 seat room an archetype can occur more than once. Compare
    // seat IDs before folding the public result into the archetype graph.
    const ts = Date.now();
    for (const voter of args.players) {
      if (args.votes[voter.id] !== out.id || !voter.personality || voter.personality === out.personality) continue;
      this.pendingRelations.push({
        actorId: voter.personality, subjectId: out.personality,
        kind: voter.team && voter.team === out.team ? 'backstab' : 'voted_out',
        gameId: args.gameId, round: args.round, ts,
      });
    }
  }

  // ---------- Win condition check ----------

  private checkWin(): boolean {
    // v6.85 P2 — 双公司模式走独立终局矩阵(垄断/团灭/双鬼皆裁/回合上限)
    if (this.state.config.mode === 'dual') return this.checkDualWin();

    const aliveCats = this.alivePlayers().filter((p) => p.team === Team.CAT).length;
    const aliveDogs = this.alivePlayers().filter((p) => p.team === Team.DOG).length;

    if (aliveDogs === 0) {
      this.state.winner = WinCondition.CAT_WIN;
      this.addEvent('game_over', '资本家全部被赶走，打工人阵营获胜!');
      this.emit('game_over', { winner: WinCondition.CAT_WIN, reason: '资本家全部被赶走' });
      return true;
    }

    if (aliveDogs >= aliveCats) {
      this.state.winner = WinCondition.DOG_WIN;
      this.addEvent('game_over', '资本家已控制公司，资本家阵营获胜!');
      this.emit('game_over', { winner: WinCondition.DOG_WIN, reason: '资本家已控制公司' });
      return true;
    }

    // Task victory
    if (this.state.taskProgress >= 100) {
      this.state.winner = WinCondition.CAT_WIN;
      this.addEvent('game_over', '所有OKR已完成，打工人阵营获胜!');
      this.emit('game_over', { winner: WinCondition.CAT_WIN, reason: '所有OKR已完成' });
      return true;
    }

    return false;
  }

  // ---------- v6.85 P2 — 双公司终局 ----------

  /** 市占率 = 各司完成任务数 × STEP(纯派生,跳槽鼠带着业绩走——按当前 companyId 计)。 */
  private dualMarket(): MarketState {
    const done = (c: CompanyId) => this.state.players
      .filter((p) => p.companyId === c)
      .reduce((sum, p) => sum + p.tasks.filter((t) => t.completed).length, 0);
    return {
      a: Math.min(MARKET_WIN, done('a') * MARKET_STEP),
      b: Math.min(MARKET_WIN, done('b') * MARKET_STEP),
    };
  }

  /** 双公司终局:shared dualWinner 矩阵 → WinCondition + 剧场文案。 */
  private checkDualWin(): boolean {
    const aliveOf = (c: CompanyId) => this.alivePlayers().filter((p) => p.companyId === c);
    const market = this.dualMarket();
    const verdict = dualWinner({
      market,
      aliveA: aliveOf('a').length,
      aliveB: aliveOf('b').length,
      insiderAliveA: aliveOf('a').some((p) => p.team === Team.DOG),
      insiderAliveB: aliveOf('b').some((p) => p.team === Team.DOG),
      round: this.state.round,
    });
    if (!verdict.reason) return false;

    const REASON_CN: Record<string, string> = {
      monopoly: '市占率 100% — 市场垄断',
      wipeout: '对面团灭 — 全员被"优化"光了',
      insiders_down: '两边内鬼都被裁 — 比市占率定胜负',
      round_cap: '财年结束 — 比市占率定胜负',
    };
    const winner = verdict.winner === 'a'
      ? WinCondition.COMPANY_A_WIN
      : verdict.winner === 'b' ? WinCondition.COMPANY_B_WIN : WinCondition.NONE;
    const label = verdict.winner ? `${verdict.winner === 'a' ? 'A' : 'B'} 司获胜` : '两败俱伤,无人获胜';
    this.state.winner = winner;
    this.addEvent('game_over', `🏢⚔️🏢 ${label}!${REASON_CN[verdict.reason]}(市占率 A ${market.a}% : B ${market.b}%)`);
    this.emit('game_over', { winner, reason: REASON_CN[verdict.reason], market, dualReason: verdict.reason });
    return true;
  }

  /**
   * v6.85 P2 — 跨司动作(每司每回合限 1 次,50% 概率出手):挖角对面跟本司
   * 关系最好的鼠。概率走 shared poachChance(吃 v6.75 关系图);成功 → 跳槽
   * (companyId 翻面,**team 保留** —— 拍板②内鬼带身份)+ 老东家全员记 backstab。
   * 全程 best-effort,失败不阻断回合。
   */
  private async maybeCrossActions(graph: RelationGraph): Promise<void> {
    try {
      for (const company of ['a', 'b'] as const) {
        if (!canCrossAction(this.crossLedger, company, this.state.round)) continue;
        if (Math.random() >= 0.5) continue; // 这轮按兵不动
        const rival: CompanyId = company === 'a' ? 'b' : 'a';
        const recruiters = this.alivePlayers().filter((p) => p.companyId === company);
        const targets = this.alivePlayers().filter((p) => p.companyId === rival);
        if (recruiters.length === 0 || targets.length === 0) continue;

        // 选对面「对本司最有好感」的鼠(target 对任一 recruiter 的最高关系分)
        let best: { target: PlayerState; feeling: number } | null = null;
        for (const t of targets) {
          if (!t.personality) continue;
          const feeling = Math.max(...recruiters.map((r) =>
            r.personality ? feelingOf(graph, t.personality, r.personality) : 0));
          if (!best || feeling > best.feeling) best = { target: t, feeling };
        }
        if (!best) continue;

        this.crossLedger = recordCrossAction(this.crossLedger, company, this.state.round);
        const chance = poachChance(best.feeling);
        const tag = company === 'a' ? 'A 司' : 'B 司';
        if (resolvePoach(chance, Math.random())) {
          const defectMsg = `🤝 ${tag}挖角成功 — ${best.target.name} 拿着 offer 跳槽了(原同事连夜把 TA 移出群聊)`;
          this.performDefection(best.target, company, defectMsg,
            `🤝 ${company === 'a' ? 'Company A' : 'Company B'} poached ${best.target.name} — they took the offer and jumped ship (old teammates kicked them from the group chat overnight)`);
        } else {
          const failMsg = `📩 ${tag}给 ${best.target.name} 发了 offer,被原地已读不回(忠诚度拉满)`;
          this.addEvent('poach_failed', failMsg,
            `📩 ${company === 'a' ? 'Company A' : 'Company B'} sent ${best.target.name} an offer — left on read (loyalty maxed out)`);
          this.emit('cross_action', {
            kind: 'poach_failed', text: failMsg, company,
            targetId: best.target.id, targetName: best.target.name,
          });
        }
        this.emitState();
      }
    } catch (err) {
      this._log?.debug?.({ err: (err as Error).message }, 'cross action skipped');
    }
  }

  /**
   * v6.87 — 跳槽执行(AI 挖角成功 + 观众「猎头快递」共用):翻 companyId(team 不动,
   * 拍板②内鬼带身份)→ 落 defection 事件 + 实时 cross_action banner → 老东家全员记
   * backstab 喂关系图(fire-and-forget)。调用前 target.companyId 仍是「老东家」。
   */
  private performDefection(target: PlayerState, toCompany: CompanyId, text: string, textEn?: string): void {
    const from = target.companyId;
    const oldColleagues = this.state.players
      .filter((p) => p.companyId === from && p.id !== target.id && p.personality)
      .map((p) => p.personality);
    target.companyId = toCompany;
    this.addEvent('defection', text, textEn);
    this.emit('cross_action', {
      kind: 'defection', text, company: toCompany,
      targetId: target.id, targetName: target.name,
    });
    if (target.personality) {
      const evs = eventsFromDefection({
        defectorArch: target.personality,
        oldColleagueArchs: oldColleagues,
        gameId: this.state.id, round: this.state.round, ts: Date.now(),
      });
      this.pendingRelations.push(...evs);
    }
  }

  /**
   * v6.89 — 商业抹黑(曝料):每司每回合(限 1 次,独立台账)~50% 向对家放一条真假
   * 参半的内鬼线索 —— 黑对家最逼近垄断的鼠(任务最多)。命中给被黑者加 SMEAR_PRESSURE
   * 「舆论票」,resolveVotes 计票时折进对家那一组(搅浑投票 / 加速对家自毁)。全程
   * best-effort,失败不阻断回合。Math.random 注桩可测(每出手司消耗 2 个 roll:出手判定 + 真假)。
   */
  private maybeCrossSmear(): void {
    try {
      for (const company of ['a', 'b'] as const) {
        if (!canCrossAction(this.smearLedger, company, this.state.round)) continue;
        if (!resolveSmear(Math.random())) continue; // 这轮不放风
        const rival: CompanyId = company === 'a' ? 'b' : 'a';
        const rivals = this.alivePlayers().filter((p) => p.companyId === rival);
        if (rivals.length === 0) continue;
        const pick = pickSmearTarget(
          rivals.map((p) => ({ ref: p, tasksDone: p.tasks.filter((t) => t.completed).length })),
        );
        if (!pick) continue;
        const target = pick.ref;

        this.smearLedger = recordCrossAction(this.smearLedger, company, this.state.round);
        const truthful = smearTruthful(Math.random());
        const shownTeam = truthful ? target.team : (target.team === Team.DOG ? Team.CAT : Team.DOG);
        const label = shownTeam === Team.DOG ? '资本家卧底' : '打工人卧底';
        const tag = company === 'a' ? 'A 司' : 'B 司';
        this.smearPressure[target.id] = (this.smearPressure[target.id] ?? 0) + SMEAR_PRESSURE;
        const msg = `📰 ${tag}放风抹黑 —— 内部邮件指认对家 ${target.name} 是${label}(真假参半,但够搅浑对面投票了)`;
        this.addEvent('smear', msg,
          `📰 ${company === 'a' ? 'Company A' : 'Company B'} leaked a smear — an internal email claims rival ${target.name} is a ${shownTeam === Team.DOG ? 'management mole' : 'planted worker'} (half-true, but enough to muddy their vote)`);
        this.emit('cross_action', {
          kind: 'smear', text: msg, company,
          targetId: target.id, targetName: target.name,
        });
      }
    } catch (err) {
      this._log?.debug?.({ err: (err as Error).message }, 'cross smear skipped');
    }
  }

  // ---------- Serialization ----------

  private marketRevision = 0;
  getSerializedState(): SerializedGameState {
    const sealed = this.testimony && this.revealedRound !== this.state.round &&
      (this.state.phase === GamePhase.VOTING || this.state.phase === GamePhase.VOTE_RESULT ||
       this.state.phase === GamePhase.GAME_OVER);
    return {
      ...(this.testimony ? { testimony: true, ballotSealed: sealed } : {}),
      ...(this.testimony && this.state.phase === GamePhase.DISCUSSION
        ? { directorQuestion: this.director.question(this.state.round) } : {}),
      ...(this.testimony && this.state.phase === GamePhase.VOTE_RESULT && !sealed
        ? { ballotResult: this.ballotResult } : {}),
      id: this.state.id,
      phase: this.state.phase,
      ...(this.audience ? { audienceTopics: true } : {}),
      players: this.state.players.map((p): SerializedPlayer => ({
        id: p.id,
        name: p.name,
        isAlive: p.isAlive,
        position: p.position,
        // Include free-roam fields when present so the initial state hydrate
        // already shows everyone's activity — clients don't have to wait for
        // the first `game:tick` to learn who's doing what.
        activity: p.activity,
        activityText: p.activityText,
        // v0.6.2 — carried item, optional. Old clients ignore.
        carrying: p.carrying ?? null,
        role: p.role,
        team: p.team,
        tasksCompleted: p.tasks.filter((t) => t.completed).length,
        totalTasks: p.tasks.length,
        ghostVoteUsed: sealed ? this.previousGhostUse.has(p.id) : p.ghostVoteUsed,
        personality: p.personality,
        avatar: p.avatar,
        avatarKey: p.avatarKey,
        // v6.86 — 双公司所属(单公司 undefined)
        companyId: p.companyId,
        // v6.152 — 真人席位控制者(缺省 ai)
        controller: p.controller,
      })),
      round: this.state.round,
      taskProgress: this.state.taskProgress,
      winner: this.state.winner,
      votes: sealed ? {} : this.state.votes,
      ghostVotes: sealed ? {} : this.state.ghostVotes,
      // v6.86 — 双公司:模式标记 + 实时市占率(对撞条数据源)
      ...(this.state.config.mode === 'dual'
        ? { mode: 'dual' as const, market: this.dualMarket(), marketRevision: ++this.marketRevision }
        : {}),
    };
  }

  getTimeline(): GameEvent[] {
    return [...this.timeline];
  }

  getState(): GameState {
    return this.state;
  }

  /** v6.25 P1 — append a spectator-submitted psy-war leak. Sliding
   *  window cap 5, FIFO. Length cap 80 chars to keep prompt tight.
   *  Emits 'leak_acked' so socket handler can confirm to client. */
  pushLeakedHint(rawText: string): { accepted: boolean; reason?: string } {
    const text = (rawText ?? '').trim().slice(0, 80);
    if (text.length === 0) return { accepted: false, reason: 'empty' };
    this.leakedHints.push(text);
    if (this.leakedHints.length > 5) this.leakedHints.shift();
    this.emit('leak_acked', { text, total: this.leakedHints.length });
    return { accepted: true };
  }

  /**
   * v6.125 — Phase C 真人场边发言。socket handler 校验认领 + 限流后调进来。
   * 走 PSYWAR 同款链:格式化(带角色署名)进滑窗缓冲 → 下一波讨论 prompt 注入,
   * AI 真的听得到并可能点名回应。每轮每角色限 HUMAN_SPEECH_PER_ROUND_CAP 条。
   */
  pushHumanSpeech(roleId: HumanRoleId, rawText: string): { accepted: boolean; reason?: string } {
    if (this.destroyed || this.state.phase === GamePhase.GAME_OVER) return { accepted: false, reason: 'game_over' };
    const role = humanRoleById(roleId);
    if (!role) return { accepted: false, reason: 'unknown_role' };
    const text = (rawText ?? '').trim().slice(0, HUMAN_SPEECH_MAX_LEN);
    if (text.length === 0) return { accepted: false, reason: 'empty' };
    const key = `${this.state.round}:${roleId}`;
    const used = this.humanSpeechRoundCount.get(key) ?? 0;
    if (used >= HUMAN_SPEECH_PER_ROUND_CAP) return { accepted: false, reason: 'round_cap' };
    this.humanSpeechRoundCount.set(key, used + 1);

    if (this.audience) {
      // The room can display this line, but neither the raw sliding window
      // nor the timeline (also used for votes) may carry it to the model.
      this.audience.add(text);
      this.emit('human_speech', { role: roleId, label: role.label, emoji: role.emoji, text });
      return { accepted: true };
    }
    this.humanSpeeches.push(formatHumanSpeechForPrompt(roleId, text, this.state.config.locale ?? 'zh'));
    if (this.humanSpeeches.length > 6) this.humanSpeeches.shift();

    this.addEvent('human_speech', `🎤 ${role.emoji} ${role.label}:${text}`, `🎤 ${role.emoji} ${role.labelEn}: ${text}`);
    this.emit('human_speech', { role: roleId, label: role.label, emoji: role.emoji, text });
    return { accepted: true };
  }

  // ── v6.153 — 真人席位接入 ─────────────────────────────────────────────────

  /**
   * 标记某玩家席位为真人控制。
   * 条件:游戏未结束、玩家存在且存活。
   * 成功后把 PlayerState.controller 设为 'human' 并广播状态。
   */
  /**
   * v6.fix — 双公司模式:取该玩家可投的候选人 PlayerState 集合(本公司存活)。
   * 单公司模式:全体存活玩家。
   * 同时用于 runVoting 的 seat_prompt 候选人和 pushSeatVote 的校验集合,
   * 保证两处逻辑一致,不独立重算。
   */
  private getSeatCandidates(voter: PlayerState, alivePlayers: PlayerState[]): PlayerState[] {
    if (this.state.config.mode === 'dual' && voter.companyId) {
      return alivePlayers.filter((c) => c.companyId === voter.companyId);
    }
    return alivePlayers;
  }

  setSeatHuman(playerId: string): { ok: boolean; reason?: string } {
    if (this.state.phase === GamePhase.GAME_OVER || this.destroyed) {
      return { ok: false, reason: 'game_over' };
    }
    const player = this.state.players.find((p) => p.id === playerId && p.isAlive);
    if (!player) return { ok: false, reason: 'player_not_found' };
    player.controller = 'human';
    this.seatHumanIds.add(playerId);
    this.emitState();
    return { ok: true };
  }

  /**
   * 释放席位:controller 回 'ai',并把该玩家所有挂起的等待立刻以 null 结束 → AI 接管。
   */
  releaseSeat(playerId: string): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (player) player.controller = 'ai';
    this.seatHumanIds.delete(playerId);
    this.precommittedSpeeches.delete(playerId);
    // 立刻以 null 解除挂起的等待(让 AI 代打)
    const speechResolve = this.pendingSeatSpeeches.get(playerId);
    if (speechResolve) {
      this.pendingSeatSpeeches.delete(playerId);
      speechResolve(null);
    }
    const voteResolve = this.pendingSeatVotes.get(playerId);
    if (voteResolve) {
      this.pendingSeatVotes.delete(playerId);
      voteResolve(null);
    }
    this.emitState();
  }

  /**
   * 真人席位提交发言。
   * 条件:该玩家是 human 控制且存活;阶段在 FREE_ROAM/MEETING/DISCUSSION;
   * 用 sanitizeSeatSpeech 清洗;若有挂起等待立刻 resolve,否则存为预提交。
   */
  pushSeatSpeech(
    playerId: string,
    raw: string,
  ): { accepted: boolean; reason?: string } {
    const player = this.state.players.find((p) => p.id === playerId && p.isAlive);
    if (!player || player.controller !== 'human') {
      return { accepted: false, reason: 'not_human_seat' };
    }
    const allowed = [GamePhase.FREE_ROAM, GamePhase.MEETING, GamePhase.DISCUSSION];
    if (!(allowed as string[]).includes(this.state.phase)) {
      return { accepted: false, reason: 'wrong_phase' };
    }
    const text = sanitizeSeatSpeech(raw);
    if (!text) return { accepted: false, reason: 'empty' };
    // v6.fix — 本轮已发过言:拒绝二次提交(resolve 后再提交会误存为下轮预提交)
    if (this.spokenThisRound.has(playerId)) {
      return { accepted: false, reason: 'already_spoken' };
    }

    const resolve = this.pendingSeatSpeeches.get(playerId);
    // v6.160 — 讨论阶段却没有等待中的发言提示:说明这一席是讨论开始后才占的,本轮已由 AI 代打。
    // 之前会存成预提交,而预提交在下一轮开局就被清空 —— 用户的话被静默吞掉。改为明确拒绝
    // (与 pushSeatVote 的 no_pending_vote 对称);自由活动/会议阶段的预提交不受影响。
    if (!resolve && this.state.phase === GamePhase.DISCUSSION) {
      return { accepted: false, reason: 'no_pending_speech' };
    }
    if (resolve) {
      // 本轮讨论正在等待此人发言:立刻交付
      this.pendingSeatSpeeches.delete(playerId);
      resolve(text);
    } else {
      // 预提交:本轮讨论开始时直接采用(每轮开始前已清空)
      this.precommittedSpeeches.set(playerId, text);
    }
    this.spokenThisRound.add(playerId);
    return { accepted: true };
  }

  /**
   * 真人席位提交投票。
   * 条件:阶段 VOTING、有挂起的投票等待;按该玩家的真实候选人集合校验;
   * 弃票沿用引擎现有 'skip' 表示;合法则直接写入 state.votes(不经 grudgeRedirect)。
   */
  pushSeatVote(
    playerId: string,
    targetId: string,
  ): { accepted: boolean; reason?: string } {
    if (this.state.phase !== GamePhase.VOTING) {
      return { accepted: false, reason: 'wrong_phase' };
    }
    const player = this.state.players.find((p) => p.id === playerId && p.isAlive);
    if (!player || player.controller !== 'human') {
      return { accepted: false, reason: 'not_human_seat' };
    }
    const resolve = this.pendingSeatVotes.get(playerId);
    if (!resolve) {
      return { accepted: false, reason: 'no_pending_vote' };
    }
    // v6.fix — 候选人集合复用 getSeatCandidates(与 runVoting 的 seat_prompt 保持一致)
    const alive = this.alivePlayers();
    const candidateIds = this.getSeatCandidates(player, alive).map((p) => p.id);
    const validation = validateSeatVote(targetId, candidateIds, true);
    if (!validation.ok) {
      return { accepted: false, reason: validation.reason };
    }
    // 合法:写入 state.votes 并 resolve 等待(不经 grudgeRedirect)
    this.state.votes[playerId] = validation.target!;
    this.pendingSeatVotes.delete(playerId);
    resolve(validation.target!);
    return { accepted: true };
  }

  /** 测试用:调小超时时长避免等待。 */
  _setSeatTimeoutsForTest(speechMs: number, voteMs: number): void {
    this._seatSpeechTimeoutMs = speechMs;
    this._seatVoteTimeoutMs = voteMs;
  }

  /**
   * v6.153 — 给某玩家的 BaseAgent 追加角色情报。
   * 若该玩家是真人席位控制,同时 emit 'seat_intel' 供 socket 私发给持有者。
   */
  private addRoleIntelForPlayer(playerId: string, text: string): void {
    this.agents.get(playerId)?.addRoleIntel(text);
    const player = this.state.players.find((p) => p.id === playerId);
    if (player?.controller === 'human') {
      this.emit('seat_intel', { playerId, text });
    }
  }

  /**
   * v6.83 — 观众「筹码买干预」生效点。socket handler 限流校验后调进来;
   * 筹码扣减在客户端纯引擎(信任模型同 v6.74,服务端限流兜底)。
   *   shield    给 targetId 挂一次性「裁员保护协议」(夜杀弹开,见 resolveKillTarget)
   *   clue      随机抽一只在场鼠,曝一条阵营线索(80% 真 / 20% 反,小道消息口径)
   *   spotlight 给 targetId 下次发言加戏(BaseAgent prompt 注入,取走即消费)
   */
  applyIntervention(
    itemId: 'shield' | 'clue' | 'spotlight' | 'headhunt',
    targetId?: string,
  ): { accepted: boolean; reason?: string } {
    if (this.state.phase === 'game_over') return { accepted: false, reason: 'game_over' };

    if (itemId === 'clue') {
      const pool = this.alivePlayers();
      if (pool.length === 0) return { accepted: false, reason: 'no_targets' };
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const truthful = Math.random() < 0.8;
      const shownTeam = truthful
        ? pick.team
        : (pick.team === Team.DOG ? Team.CAT : Team.DOG);
      const label = shownTeam === Team.DOG ? '资本家那边' : '打工人这边';
      this.addEvent('intervene', `🔍 观众买通了内部邮箱 — 背景调查显示 ${pick.name} 更像${label}的人(小道消息,别全信)`,
        `🔍 The audience bribed their way into the internal mailbox — a background check says ${pick.name} looks like ${shownTeam === Team.DOG ? 'management' : 'one of the workers'} (rumor, don't fully trust it)`);
      // v6.110(审计玩法 F6)— 花 200 筹码的结果不能只躺 event log 小字:
      // 专属事件推客户端弹「内部邮件」卡,买完立刻有仪式感。
      this.emit('intervene_clue', { targetName: pick.name, label });
      this.emitState();
      return { accepted: true };
    }

    const target = this.state.players.find((p) => p.id === targetId && p.isAlive);
    if (!target) return { accepted: false, reason: 'invalid_target' };

    if (itemId === 'shield') {
      if (this.interventionShieldId) return { accepted: false, reason: 'shield_active' };
      this.interventionShieldId = target.id;
      this.addEvent('intervene', `🛡 观众众筹了一份「裁员保护协议」罩住 ${target.name} — 本轮裁不动`,
        `🛡 The audience crowd-funded a "layoff protection agreement" for ${target.name} — they can't be cut this round`);
      this.emitState();
      return { accepted: true };
    }

    if (itemId === 'headhunt') {
      // v6.87 — 猎头快递:仅双公司局有效;强制目标跳槽到对家(复用 AI 挖角同一套
      // 跳槽逻辑 —— 翻 companyId、内鬼身份带走、老东家记 backstab)。不吃 crossLedger
      // 限额(这是观众真金白银买的,不占 AI 每回合那一次)。
      if (this.state.config.mode !== 'dual' || !target.companyId) {
        return { accepted: false, reason: 'not_dual' };
      }
      const toCompany: CompanyId = target.companyId === 'a' ? 'b' : 'a';
      const tag = toCompany === 'a' ? 'A 司' : 'B 司';
      this.performDefection(target, toCompany, `📦 观众众筹的「猎头快递」砸到 ${target.name} 头上 — 当场打包跳槽去了 ${tag}(内鬼身份一起带走)`,
        `📦 An audience-funded "headhunter parcel" landed on ${target.name} — they packed up and jumped to ${toCompany === 'a' ? 'Company A' : 'Company B'} on the spot (mole identity and all)`);
      this.emitState();
      return { accepted: true };
    }

    // spotlight
    this.spotlightIds.add(target.id);
    this.addEvent('intervene', `🎭 观众给 ${target.name} 打了聚光灯 — 下轮发言加戏`,
      `🎭 The audience put a spotlight on ${target.name} — expect extra drama in their next speech`);
    this.emitState();
    return { accepted: true };
  }

  /** v6.26 P1 / v6.27 P2 — detect if a generated speech quotes any of
   *  the current leakedHints. Hybrid two-tier match:
   *
   *    Tier 1 — sliding 8-char substring (4 in v6.27 P2 → 5 in v6.30 P5
   *             → 8 in v6.31 P4). Each bump audit-driven: v6.30 dropped
   *             generic "那个 PRD" overlap, v6.31 dropped "Helen" /
   *             "40 分钟" / "工位贴满" tier-1 leakage. 8 chars demands
   *             a full proper-noun + verb-phrase verbatim quote.
   *    Tier 2 — token-level Jaccard overlap on content tokens. Catches
   *             paraphrases the LLM rewrites — "听说有同事偷过工位的
   *             零食" still shares the {听说, 同事, 偷过, 工位, 零食}
   *             content-token set with "@Frank 偷过我工位的零食".
   *             Threshold: ≥ 42% of the SHORTER side's content tokens
   *             must overlap (was 0.30 v6.27 P2; v6.31 P4 raised
   *             to 0.42 after audit showed 工位贴满-style overlap at
   *             40% exactly producing FP; 0.42 kills them while keeping
   *             real paraphrase like Frank case at 43% intact).
   *
   *  Tokenization splits on whitespace + Chinese punctuation, then
   *  yields:
   *    - English words as-is
   *    - Chinese strings as bigrams (overlapping 2-char windows)
   *  Tokens shorter than 2 chars are dropped (stop words).
   *
   *  Public so socketHandler can call it right after `game:speech`
   *  emit and broadcast `game:leak_quoted` events. */
  detectLeakQuote(speechText: string): string | null {
    const speech = speechText ?? '';
    if (speech.length === 0 || this.leakedHints.length === 0) return null;

    // Tier 1 — substring (cheap, high-confidence)
    for (const hint of this.leakedHints) {
      const h = hint.trim();
      if (h.length < 8) continue;
      for (let i = 0; i + 8 <= h.length; i++) {
        const w = h.slice(i, i + 8);
        if (/^[\s,，。!?@\-_'"()]+$/.test(w)) continue;
        if (speech.includes(w)) return hint;
      }
    }

    // Tier 2 — token Jaccard (catches paraphrase)
    const speechTokens = leakTokenize(speech);
    if (speechTokens.size < 2) return null;
    for (const hint of this.leakedHints) {
      const hintTokens = leakTokenize(hint);
      if (hintTokens.size < 2) continue;
      let overlap = 0;
      for (const t of hintTokens) if (speechTokens.has(t)) overlap++;
      const smaller = Math.min(hintTokens.size, speechTokens.size);
      const ratio = overlap / smaller;
      if (ratio >= 0.42) return hint;
    }
    return null;
  }

  // ---------- Helpers ----------

  private alivePlayers(): PlayerState[] {
    return this.state.players.filter((p) => p.isAlive);
  }

  private deadPlayers(): PlayerState[] {
    return this.state.players.filter((p) => !p.isAlive);
  }

  private async setPhase(phase: GamePhase): Promise<void> {
    this.state.phase = phase;
    this.addEvent('phase_change', `阶段切换: ${phase}`, `Phase change: ${phase}`);
    this.emit('phase_change', { phase, round: this.state.round });
    this.emitState();
  }

  private emitState(): void {
    this.emit('state', this.getSerializedState());
  }

  /**
   * v6.52 P1 / v6.53 P1+P2 — resolve the special cat roles' night actions for
   * this round. Runs at the start of post-roam, BEFORE the kill, so the
   * protectors can affect this round's "优化". Each finding becomes the acting
   * agent's PRIVATE intel (only they can act on it in discussion / voting) —
   * the spectator only sees a vague log line, never the result, so the
   * deduction stays interesting.
   *
   * Ability coverage (only roles that appear in ROLE_PRESETS are wired):
   *   ✅ DETECTIVE_CAT (HR总监)    — hard faction read         [presets 6/8/9/10/11/12]
   *   ✅ MEDIC_CAT     (工会代表)  — nullify-protect            [presets 6/8/9/10/11/12]
   *   ✅ BODYGUARD_CAT (法务顾问)  — body-block (dies for ward) [presets 9/10/11/12]
   *   ✅ VIGILANTE_CAT (数据分析师)— OKR-backlog soft tell      [presets 10/11/12]
   *   ✅ MEDIUM_CAT    (内审专员)  — audit the DEAD's faction    [presets 11/12]   (v6.56)
   *   ✅ ADVENTURER_CAT(销售冠军)  — tail a living player's room [preset 12]       (v6.56)
   *   ▪️ ENGINEER_CAT  (程序员)    — positioning flavor only, no deduction power
   */
  private resolveNightActions(): void {
    // Protections are per-round — clear last round's cover first.
    this.state.protectedPlayerId = undefined;
    this.state.bodyguardTargetId = undefined;
    const alive = this.alivePlayers();
    // v6.156 — roleIntel strings must be locale-aware so EN/JA/KO prompts
    // stay CJK-free (all 6 addRoleIntel calls used to pass Chinese-only strings).
    const locale = this.state.config.locale ?? 'zh';

    // 工会代表 (MEDIC_CAT) — nullify-protect one living player from tonight's kill.
    const medic = alive.find((p) => p.role === Role.MEDIC_CAT);
    if (medic) {
      const targetId = chooseProtectTarget(medic.id, alive);
      if (targetId) {
        this.state.protectedPlayerId = targetId;
        const target = this.state.players.find((p) => p.id === targetId);
        this.addRoleIntelForPlayer(
          medic.id,
          locale === 'zh'
            ? `你(工会代表)这一轮暗中罩着 ${target?.name ?? targetId},挡住了针对 TA 的"优化"。`
            : `You (Union Rep) secretly covered ${target?.name ?? targetId} this round, blocking any "optimization" against them.`,
        );
      }
    }

    // 法务顾问 (BODYGUARD_CAT) — body-block: if its ward is attacked, it dies
    // instead. Distinct from the medic's clean nullify (v6.53 P1).
    const bodyguard = alive.find((p) => p.role === Role.BODYGUARD_CAT);
    if (bodyguard) {
      const targetId = chooseProtectTarget(bodyguard.id, alive);
      if (targetId) {
        this.state.bodyguardTargetId = targetId;
        const target = this.state.players.find((p) => p.id === targetId);
        this.addRoleIntelForPlayer(
          bodyguard.id,
          locale === 'zh'
            ? `你(法务顾问)这一轮贴身护着 ${target?.name ?? targetId},真出事你会用法律手段替 TA 挡下(自己担风险)。`
            : `You (Legal Counsel) are body-blocking ${target?.name ?? targetId} this round — if they're targeted, you take the hit.`,
        );
      }
    }

    // 数据分析师 (VIGILANTE_CAT) — pull one living player's OKR backlog. Cats
    // carry real tasks; 资本家/摸鱼神 carry none, so a 0-backlog is a soft
    // "not a real worker" tell (can't tell 资本家 from 摸鱼神 — distinct from
    // the detective's hard faction read). v6.53 P2.
    const vigilante = alive.find((p) => p.role === Role.VIGILANTE_CAT);
    if (vigilante) {
      const targetId = chooseInvestigateTarget(vigilante.id, alive, this.investigatedByVigilante);
      if (targetId) {
        this.investigatedByVigilante.add(targetId);
        const target = this.state.players.find((p) => p.id === targetId);
        if (target) {
          const backlog = target.tasks?.length ?? 0;
          this.addRoleIntelForPlayer(
            vigilante.id,
            locale === 'zh'
              ? `你(数据分析师)调了 ${target.name} 的 OKR 后台:TA 名下挂着 ${backlog} 个待办${backlog === 0 ? '(一个活都没有,可疑)' : ''}。`
              : `You (Data Analyst) pulled ${target.name}'s OKR backlog: ${backlog} open task(s)${backlog === 0 ? ' — zero tasks, highly suspicious' : ''}.`,
          );
          this.addEvent('role_action', '📊 数据分析师这一轮扒了一个人的 OKR 后台',
            "📊 The Data Analyst dug into someone's OKR backlog this round");
        }
      }
    }

    // HR总监 (DETECTIVE_CAT) — learn one living player's true faction.
    const detective = alive.find((p) => p.role === Role.DETECTIVE_CAT);
    if (detective) {
      const targetId = chooseInvestigateTarget(detective.id, alive, this.investigatedByDetective);
      if (targetId) {
        this.investigatedByDetective.add(targetId);
        const target = this.state.players.find((p) => p.id === targetId);
        if (target) {
          // v6.156 — use EN teamLabel for non-zh to avoid CJK in prompt
          const teamLabelEn = target.team === Team.DOG ? 'management' : target.team === Team.CAT ? 'worker' : 'neutral';
          this.addRoleIntelForPlayer(
            detective.id,
            locale === 'zh'
              ? `你(HR总监)查了 ${target.name} 的真实绩效档案:TA 属于 ${teamLabel(target.team)}阵营。`
              : `You (HR Director) ran ${target.name}'s real performance file: they are on the ${teamLabelEn} side.`,
          );
          this.addEvent('role_action', '🔍 HR总监这一轮暗中查了一个人的底',
            '🔍 The HR Director quietly ran a background check on someone this round');
        }
      }
    }

    // 内审专员 (MEDIUM_CAT) — audit ONE departed (dead) employee's file and
    // learn their true faction. Distinct from HR总监 (which reads the LIVING):
    // the 内审专员 reads the dead, so it can retroactively confirm "was that
    // fired person actually 资本家?". Nothing to audit until someone's left
    // (round 1 → null → skipped). v6.56.
    const medium = alive.find((p) => p.role === Role.MEDIUM_CAT);
    if (medium) {
      const dead = this.state.players.filter((p) => !p.isAlive);
      const targetId = chooseInvestigateTarget(medium.id, dead, this.auditedByMedium);
      if (targetId) {
        this.auditedByMedium.add(targetId);
        const target = this.state.players.find((p) => p.id === targetId);
        if (target) {
          const mediumTeamLabelEn = target.team === Team.DOG ? 'management' : target.team === Team.CAT ? 'worker' : 'neutral';
          this.addRoleIntelForPlayer(
            medium.id,
            locale === 'zh'
              ? `你(内审专员)翻了已离职的 ${target.name} 的档案:TA 当年其实属于 ${teamLabel(target.team)}阵营。`
              : `You (Internal Auditor) reviewed ex-employee ${target.name}'s file: they were on the ${mediumTeamLabelEn} side.`,
          );
          this.addEvent('role_action', '🔎 内审专员这一轮查了一份离职员工的档案',
            "🔎 The Internal Auditor pulled an ex-employee's file this round");
        }
      }
    }

    // 销售冠军 (ADVENTURER_CAT) — 人脉广: tail ONE living player and learn where
    // they ended up tonight + who else was in that room (co-location). A soft
    // tell for who's grouping with whom (e.g. a 资本家 lurking near a victim).
    // v6.56.
    const adventurer = alive.find((p) => p.role === Role.ADVENTURER_CAT);
    if (adventurer) {
      const targetId = chooseInvestigateTarget(adventurer.id, alive, this.trackedByAdventurer);
      if (targetId) {
        this.trackedByAdventurer.add(targetId);
        const target = this.state.players.find((p) => p.id === targetId);
        if (target) {
          const room = target.position?.room ?? '某处';
          const others = alive
            .filter((p) => p.id !== target.id && p.position?.room === room)
            .map((p) => p.name);
          const company = others.length ? `身边还有 ${others.join('、')}` : '独来独往、身边没人';
          const companyEn = others.length ? `with ${others.join(', ')} nearby` : 'alone — no one else around';
          this.addRoleIntelForPlayer(
            adventurer.id,
            locale === 'zh'
              ? `你(销售冠军)靠人脉摸到 ${target.name} 今晚的行踪:TA 在 ${room},${company}。`
              // v6.156 — 房间名同样要本地化,否则英文情报里混入中文房间名(兜底值「某处」同理)
              : `You (Sales Ace) tracked ${target.name} tonight: in ${target.position?.room ? localizeRoom(target.position.room, locale) : 'somewhere'}, ${companyEn}.`,
          );
          this.addEvent('role_action', '🏆 销售冠军这一轮追踪了一个人的行踪',
            '🏆 The Sales Ace tailed someone this round');
        }
      }
    }
  }

  /** descriptionEn:非中文局讨论上下文用(见 buildDiscussionContextFn);中文局与回放只看 description。 */
  private addEvent(type: string, description: string, descriptionEn?: string, eliminatedSeatId?: string): void {
    this.timeline.push({
      round: this.state.round,
      phase: this.state.phase,
      type,
      description,
      ...(descriptionEn ? { descriptionEn } : {}),
      ...(type === 'vote_out' && this.state.phase === GamePhase.VOTE_RESULT && eliminatedSeatId
        ? { eliminatedSeatId } : {}),
      timestamp: Date.now(),
    });
  }

  /**
   * v6.51 P1 — 公司主题包的跨局记忆片段(按 NPC 名),createPlayers 洗牌后按名查。
   * v6.160 — 片段是中文(formatPackMemoryForNpc),外语局不注入,与 v6.156
   * 「跨局记忆在非中文局不注入」同一口径。
   */
  private async loadPackMemorySnippets(packId: string, npcNames: string[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    if ((this.state.config.locale ?? 'zh') !== 'zh') return out;
    const memories = await listPackMemories(packId);
    if (memories.length === 0) return out;
    for (const name of npcNames) {
      const snippet = formatPackMemoryForNpc(name, memories);
      if (snippet) out[name] = snippet;
    }
    return out;
  }

  /**
   * v6.33 P4 — 用金句池最近 5 条预置观众爆料,让每局都有点「观众的声音」;
   * 局内实时提交的 PSYWAR 爆料照常叠加。
   * v6.160 — 金句池是中文观众投稿,外语局不预置(否则中文爆料进英文 prompt)。
   */
  private async seedHotQuoteHints(): Promise<void> {
    if ((this.state.config.locale ?? 'zh') !== 'zh') return;
    try {
      const { getRecentHotQuoteTexts } = await import('../routes/hotQuotes');
      const seeds = (await getRecentHotQuoteTexts()).slice(0, 5);
      for (const t of seeds) this.pushLeakedHint(t);
    } catch { /* hot quotes optional — never block game start */ }
  }

  /** v6.160 — 事件英文描述里的房间名(外语局按局内语言本地化,中文局不会用到)。 */
  private roomEn(room: string): string {
    const locale = this.state.config.locale ?? 'zh';
    return localizeRoom(room, locale === 'zh' ? 'en' : locale);
  }

  /** v6.75 ① — 读跨局关系图,任何失败(没 store / IO 错)都退回空图,绝不阻断投票。 */
  private async loadRelationGraphSafe(): Promise<RelationGraph> {
    try {
      const { getRelationGraph } = await import('../services/relationStore');
      return await getRelationGraph();
    } catch {
      return emptyGraph();
    }
  }

  /**
   * v6.75 ① — 关系网反哺投票:基础票之上,若候选里有 voter 的**真·世仇**(≤FOE 阈值)且没投他,
   * 就把票拽过去 + 时间线甩一句旧账。archetype 维度算,映射回本局 playerId。任何缺失退回原票。
   * v6.85 P2 — candidateArchs 由调用方限定(双公司时只含本司,世仇在对面拽不动票)。
   */
  private grudgeRedirect(
    voter: PlayerState,
    basePickId: string,
    graph: RelationGraph,
    archByPlayer: Map<string, string>,
    playerByArch: Map<string, string>,
    nameById: Map<string, string>,
    candidateArchs?: readonly string[],
  ): string {
    try {
      const holderId = voter.personality;
      const basePick = archByPlayer.get(basePickId);
      if (!holderId || !basePick) return basePickId;
      const r = resolveVoteWithGrudge({
        basePick,
        candidateIds: candidateArchs ?? [...archByPlayer.values()],
        graph,
        holderId,
        round: this.state.round,
      });
      if (!r.redirected || !r.foeId) return basePickId;
      const foePlayerId = playerByArch.get(r.foeId);
      if (!foePlayerId || foePlayerId === basePickId) return basePickId;
      const foeName = nameById.get(foePlayerId) ?? '老冤家';
      this.addEvent('grudge_vote', `🗡️ ${voter.name} 翻旧账改投 ${foeName}:${r.taunt}`);
      // v6.111(审计玩法 F12)— 跨局恩怨是最强留存钩子,但入口(恩怨录按钮)藏得深;
      // 恩怨真发生时推实时事件,客户端给按钮点红,引导用户发现关系网。
      const detail = { voterName: voter.name, foeName, taunt: r.taunt };
      if (this.testimony) this.sealedGrudges.push(detail);
      else this.emit('grudge_vote', detail);
      return foePlayerId;
    } catch {
      return basePickId;
    }
  }

  private updateTaskProgress(): void {
    const catPlayers = this.state.players.filter((p) => p.team === Team.CAT);
    if (catPlayers.length === 0) {
      this.state.taskProgress = 0;
      return;
    }
    const totalTasks = catPlayers.reduce((sum, p) => sum + p.tasks.length, 0);
    const completedTasks = catPlayers.reduce(
      (sum, p) => sum + p.tasks.filter((t) => t.completed).length,
      0
    );
    this.state.taskProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  }

  private buildDiscussionContext(): string {
    // v6.156 — 根据 locale 生成对应语言的讨论上下文
    const locale = this.state.config.locale ?? 'zh';
    return buildDiscussionContextFn(
      this.state.round,
      this.alivePlayers(),
      this.state.players,
      this.state.deadBodyLocation,
      this.state.meetingCaller,
      this.timeline.filter(e => e.round === this.state.round),
      this.lastRoundSpeeches,
      locale,
    );
  }

  private fallbackSpeech(player: PlayerState): string {
    // v6.156 — 按对局 locale 选择 fallback 语言
    const locale = this.state.config.locale ?? 'zh';

    if (player.team === Team.DOG) {
      // EN/JA/KO fallback — Big Tech manager flavor
      if (locale !== 'zh') {
        const en = [
          "@Everyone — who owns this outcome? I need clarity before we proceed.",
          "The loudest voices are statistically the least impactful. Let's look at the data.",
          "My promo packet shows consistent above-bar performance. Can @someone say the same?",
          "This is a culture-fit issue more than a performance one. Worth noting.",
          "Some headcount adjustments may be coming. I just want to flag that proactively.",
          "Let me double-click on why that argument doesn't hold at this org level.",
          "Who is aligned with the north star metric here, and who is out of scope?",
          "Headcount has been reallocated. The remaining team needs to step up.",
          "Your impact at this level is not matching expectations — let's talk offline.",
          "We stack-rank for a reason. The results might surprise some of you.",
          "The RIF happened for a reason. Let's not recreate the root cause here.",
        ];
        const ja = [
          "このプロジェクトのオーナーは誰ですか？明確にしてください。",
          "一番うるさい人が一番結果を出せていない、よくあることです。",
          "私の評価は常に上位ですが、他の方はいかがですか？",
          "これは能力の問題ではなく、文化的適合性の問題です。",
          "組織の最適化が必要かもしれません。事前にお伝えしておきます。",
          "その論理は組織レベルでは通用しません。深掘りしましょう。",
          "誰が北極星の指標に向かっていて、誰がそうでないのかを見極める必要があります。",
          "人員は再配置されました。残るメンバーはもっと頑張る必要があります。",
          "このレベルの期待値を満たせていません。後でオフラインで話しましょう。",
          "評価制度は理由があって存在します。結果は驚くかもしれません。",
        ];
        const ko = [
          "이 결과물의 오너는 누구입니까? 진행 전에 명확히 해야겠어요.",
          "가장 목소리 큰 분이 통계적으로 가장 성과가 낮습니다. 데이터를 봅시다.",
          "제 승진 패킷은 일관된 초과 성과를 보여줍니다. 다른 분들은요?",
          "이건 성과 문제보다 문화 적합성 문제입니다. 주목할 필요가 있습니다.",
          "일부 헤드카운트 조정이 있을 수 있습니다. 미리 알려드리는 겁니다.",
          "@누군가의 논리가 조직 레벨에서 왜 통하지 않는지 자세히 살펴봅시다.",
          "북극성 지표에 정렬된 분과 그렇지 않은 분을 구분할 필요가 있습니다.",
          "헤드카운트가 재배치되었습니다. 남은 팀원들이 더 분발해야 합니다.",
          "이 레벨의 기대치를 충족하지 못하고 있습니다. 나중에 따로 얘기합시다.",
          "스택 랭킹에는 이유가 있습니다. 결과가 놀라울 수 있어요.",
        ];
        const pool = locale === 'ja' ? ja : locale === 'ko' ? ko : en;
        return pool[Math.floor(Math.random() * pool.length)];
      }
      const lines = [
        '这个事情的owner到底是谁？我建议大家先对齐一下信息再来甩锅！',
        '你们有完没完？我OKR都快做完了，凭什么说我摸鱼？拿出数据来！',
        '笑死了，真正的资本家就在你们身边，你们还在这瞎猜！先看看谁KPI最低！',
        '我看你才最可疑吧？天天开会不产出，你的工作量经得起审计吗？',
        '你说我可疑？我上个季度绩效3.75好吧！你呢？连周报都写不好的人有什么资格质疑我！',
        '行行行，格局打开一点好不好？我觉得我们应该聚焦核心链路，而不是互相甩锅！',
        '你这是典型的转移视线！越是大声嚷嚷的人越有问题，大家拉齐认知看清楚了！',
        '我的产出大家有目共睹，你倒是说说你的不在场证明？哑巴了？',
      ];
      return lines[Math.floor(Math.random() * lines.length)];
    }
    if (player.team === Team.CAT) {
      // EN/JA/KO fallback — worker faction
      if (locale !== 'zh') {
        const en = [
          "Stop hiding behind jargon! What have you actually shipped this quarter, @X?",
          "You want to talk about impact? Let's talk about your PIP in HR's inbox.",
          "Every layoff, you look surprised. Management always knows who's next.",
          "That 'culture fit' line is straight from the management playbook. We see you.",
          "Stack-ranking us while you coast? Classic move. Vote them out.",
          "RTO mandate while you dial in from your vacation? We see what's happening.",
          "Headcount 'reallocated'? You mean diverted to management bonuses. We're not blind.",
          "You promised RSUs three reviews ago. Still nothing. We're done believing.",
          "Real scope creep: management expanding headcount while PIP-ing the workers.",
          "Let me align on one thing: you've done zero work and want all the credit.",
          "That was all jargon, no substance. Classic mole behavior. Vote them out!",
        ];
        const ja = [
          "黒幕はあなたです！ずっと観察してました！みんな投票してください！",
          "また大風呂敷広げましたね。前回の約束はどこへ？",
          "裁員のたびに驚いた顔をする。管理職は次が誰か知ってるはずです。",
          "文化的適合性？それは管理職のマニュアルの言葉ですよ。見え透いてます。",
          "私たちを評価しながら自分はさぼってる。典型的な内鬼の行動です！投票を！",
          "在宅勤務しながら出社強制？どういうことか全員わかってますよね。",
          "人員の再配置？それはボーナスに回しただけでしょ。目が覚めてください！",
          "RSUを三回約束して一回も実現しなかった。もう信じません。",
          "仕事もせず成果だけ取ろうとしてる。内鬼の典型パターンです！",
          "全部黒話で中身ゼロ。典型的な内鬼の発言です。みんな投票してください！",
        ];
        const ko = [
          "연기 그만해요! 이번 분기에 실제로 뭘 했는지 말해봐요!",
          "갑질하는 사람이 제일 수상해요. 다들 눈치채셨죠?",
          "해고될 때마다 놀란 표정. 관리직은 다음 차례가 누군지 알잖아요.",
          "문화 적합성 타령은 관리직 매뉴얼에서 나온 말이에요. 다 보여요.",
          "우리를 평가하면서 자기는 놀고 있어요. 전형적인 스파이 행동! 투표하세요!",
          "재택근무 하면서 RTO 강요? 무슨 일인지 다들 알잖아요.",
          "헤드카운트 재배치? 자기 보너스로 돌린 거잖아요. 눈 뜨세요!",
          "RSU 약속 세 번, 이행 한 번도 없어요. 이제 안 믿어요.",
          "일 안 하고 성과만 챙기려 해요. 전형적인 스파이 패턴! 투표하세요!",
          "전부 빈말이었어요. 전형적인 스파이 발언이에요. 다들 투표해요!",
        ];
        const pool = locale === 'ja' ? ja : locale === 'ko' ? ko : en;
        return pool[Math.floor(Math.random() * pool.length)];
      }
      const lines = [
        '别装了！你天天说赋能赋能，你到底干了啥活？大家赶紧投他！',
        '又画大饼？你倒是先把上次的OKR兑现了啊！说好的年终奖呢？',
        '你刚才的发言漏洞百出，全是黑话没有干货！你不是内鬼谁是内鬼！',
        '兄弟们，这种天天开会不干活的，不裁他裁谁？我敢打赌就是他！',
        '你说你一直在搬砖？那为什么每次有人被裁你都恰好不在现场？',
        '我已经盯了你好几轮了，你的活动轨迹完全不像在做任务，纯摸鱼！',
        '别被他PUA了！他每次发言都在试图让我们互相怀疑，经典资本家战术！',
        '你说的降本增效是不是就是降我的本增你的效？大家醒醒！',
      ];
      return lines[Math.floor(Math.random() * lines.length)];
    }
    // NEUTRAL
    if (locale !== 'zh') {
      const en = [
        "Everyone please calm down — we're all just vesting our way to freedom here.",
        "Interesting timing on that comment. Three people left after the last all-hands.",
        "I support both @X and @Y equally. Genuinely. (wink)",
        "Someone's LinkedIn says 'open to new opportunities'. Just leaving that there.",
        "This is more entertaining than anything on my feed. Please continue.",
        "We should put this in the parking lot. Or I'll just stay here and watch.",
        "Love the energy. Nobody knows anything. Keep it up.",
        "If I had a dollar for every 'culture fit' comment, I'd have vested by now.",
        "The drama here is always worth staying late for.",
        "I have no opinions. I have only popcorn. And observations.",
      ];
      const ja = [
        "まあまあ落ち着きましょう。どうせみんなお給料のために来てるんですから。",
        "そのコメントのタイミング、興味深いですね。先週の全社会議後に3人辞めましたね。",
        "私は@Xも@Yも同じくらい支持しています。本当に。(笑)",
        "誰かのLinkedInが更新されてますよ。そっとしておきましょう。",
        "これはフィードより面白いですね。続けてください。",
        "パーキングロットに入れておきましょう。私はここで見物します。",
        "エネルギーが好きです。誰も何も知らない。どんどんやって。",
        "文化的適合性という言葉を聞くたびに、もう少し吃瓜できますね。",
        "このドラマのために残業する価値はあります。",
        "意見はありません。ポップコーンだけあります。",
      ];
      const ko = [
        "진정하세요. 어차피 다 월급 받으러 온 거잖아요.",
        "그 코멘트의 타이밍, 흥미롭네요. 지난 전사 회의 후에 3명 떠났는데.",
        "저는 @X도 @Y도 똑같이 지지해요. 진짜로요. (웃음)",
        "누군가 링크드인을 업데이트했네요. 그냥 알려드리는 거예요.",
        "이게 제 피드보다 재미있어요. 계속하세요.",
        "파킹 랏에 넣어두죠. 저는 여기서 구경할게요.",
        "에너지가 좋네요. 아무도 아무것도 몰라요. 계속해요.",
        "문화 적합성 얘기 들을 때마다 팝콘이 필요하네요.",
        "이 드라마 보려고 야근할 가치가 있어요.",
        "의견 없어요. 팝콘만 있어요. 그리고 관찰.",
      ];
      const pool = locale === 'ja' ? ja : locale === 'ko' ? ko : en;
      return pool[Math.floor(Math.random() * pool.length)];
    }
    const neutralLines = [
      '都别吵了，反正都是给资本家打工，谁走不是走，我就看看戏！',
      '哟，又在团建呢？上次团建完就裁了三个人呢，大家小心啊！',
      '我倒觉得你们两个都挺可疑的，不如一起开除算了？反正公司不缺人！',
      '你们吵你们的，我继续摸鱼。不过话说回来，有人注意到某些人一直沉默不语吗？',
    ];
    return neutralLines[Math.floor(Math.random() * neutralLines.length)];
  }
}
