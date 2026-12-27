import { isPracticeCue, type NegotiationCue } from '@furball/shared';
import { firedChatErrorFrom } from './firedChatError';
import type { FiredScores, FiredOutcome } from '../stores/firedStore';

export type ChatTurn = { id: string; round: number; preview: (text: string) => void };
type TurnResult = {
  hrMessage: string;
  round: number;
  cue?: NegotiationCue;
  scores: FiredScores;
  scoreSource?: 'opening' | 'model' | 'default';
  isOver: boolean;
  outcome: FiredOutcome | null;
  outcomeSource?: 'model' | 'round-limit' | 'unrated-limit' | null;
  keyMoment?: string | null;
  lawyerTip?: string | null;
  archetypeContext?: { name: string; emoji: string; aggressiveness: 'subtle' | 'medium' | 'full' } | null;
};
function invalid(): never {
  throw new Error('Incomplete negotiation turn');
}
function check(raw: unknown, round: number, streamed: boolean): TurnResult {
  const d = raw as TurnResult;
  if (
    !d ||
    d.round !== round ||
    typeof d.hrMessage !== 'string' ||
    !d.hrMessage.trim() ||
    d.hrMessage.length > 2000 ||
    typeof d.isOver !== 'boolean' ||
    d.isOver !== !!d.outcome ||
    (!round && d.isOver) ||
    ((d.cue !== undefined || streamed) &&
      (!isPracticeCue(d.cue) || (d.cue.currentTactic === 'opening') !== (round === 0)))
  )
    invalid();
  if (
    !d.scores ||
    ![
      d.scores.legalKnowledge,
      d.scores.emotionalControl,
      d.scores.evidenceAwareness,
      d.scores.negotiationSkill,
    ].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
  )
    invalid();
  if (
    (streamed || d.scoreSource !== undefined) &&
    !(round ? d.scoreSource === 'model' || d.scoreSource === 'default' : d.scoreSource === 'opening')
  )
    invalid();
  if (streamed || d.outcomeSource != null) {
    if (
      !d.isOver
        ? d.outcomeSource != null
        : d.scoreSource === 'default'
          ? d.outcomeSource !== 'unrated-limit'
          : d.outcomeSource !== 'model' && d.outcomeSource !== 'round-limit'
    )
      invalid();
  }
  const o = d.outcome;
  if (
    o &&
    (!Number.isFinite(o.compensationMonths) ||
      o.compensationMonths < 0 ||
      !Number.isFinite(o.maxPossible) ||
      o.compensationMonths > o.maxPossible ||
      typeof o.summary !== 'string')
  )
    invalid();
  if ([d.keyMoment, d.lawyerTip].some((s) => s != null && typeof s !== 'string')) invalid();
  const a = d.archetypeContext;
  if (
    a &&
    (typeof a.name !== 'string' ||
      typeof a.emoji !== 'string' ||
      !['subtle', 'medium', 'full'].includes(a.aggressiveness))
  )
    invalid();
  return d;
}

// This endpoint uses ordered replacement snapshots, not append-only tokens.
// No retry on disconnect. Only a validated final frame can advance the game.
export async function readChatResponse(
  res: Response,
  turn: ChatTurn,
  signal: AbortSignal,
): Promise<TurnResult> {
  signal.throwIfAborted();
  if (res.headers.get('content-type')?.split(';')[0].trim() !== 'text/event-stream') {
    const data = await res.json();
    signal.throwIfAborted();
    return check(data, turn.round, false);
  }
  if (!res.body) invalid();
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '',
    seq = 0,
    bytes = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    for (;;) {
      const chunk = await reader.read();
      signal.throwIfAborted();
      if (chunk.done) invalid();
      bytes += chunk.value.byteLength;
      if (bytes > 512 * 1024) invalid();
      buffer += decoder.decode(chunk.value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop()!;
      for (const frame of frames) {
        signal.throwIfAborted();
        const m = /^event: (delta|final|cancelled|error)\r?\ndata: ([^\r\n]+)$/.exec(frame);
        if (!m) invalid();
        const payload = JSON.parse(m[2]);
        if (payload?.turnId !== turn.id || payload?.seq !== ++seq) invalid();
        if (m[1] === 'final') return check(payload.data, turn.round, true);
        if (m[1] === 'error')
          throw await firedChatErrorFrom(Response.json(payload.data ?? {}, { status: 503 }));
        if (m[1] === 'cancelled') invalid();
        const text = payload.data?.text;
        if (typeof text !== 'string' || !text.trim() || text.length > 2000) invalid();
        turn.preview(text);
      }
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
}
