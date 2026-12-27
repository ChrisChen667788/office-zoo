import type { ReplayRecord } from './replay';

// Only reveal settled group outcomes. A dual-company round may contain two groups.
// Never reconstruct results from a disconnection, individual ballots or descriptions.
export type PublicRecap = {
  rounds: number;
  removed: number;
  held: number;
  latest: { day: number; result: 'out' | 'stay' }[];
};

const count = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= 9999;
const record = (input: unknown): input is Record<string, unknown> =>
  typeof input === 'object' && input !== null && !Array.isArray(input);

export function parseRecap(value: unknown, rounds: number): PublicRecap | null {
  if (
    !record(value) ||
    !count(rounds) ||
    rounds === 0 ||
    value.rounds !== rounds ||
    !count(value.removed) ||
    !count(value.held) ||
    !Array.isArray(value.latest)
  )
    return null;
  const total = value.removed + value.held;
  if (!total || total > rounds * 2 || value.latest.length !== Math.min(total, 3)) return null;
  const latest: PublicRecap['latest'] = [];
  let out = 0,
    previous = 0;
  for (const item of value.latest) {
    if (
      !record(item) ||
      !count(item.day) ||
      item.day < 1 ||
      item.day > rounds ||
      item.day < previous ||
      (item.result !== 'out' && item.result !== 'stay')
    )
      return null;
    if (latest.length === 2 && latest[0].day === item.day) return null;
    latest.push({ day: item.day, result: item.result });
    if (item.result === 'out') out++;
    previous = item.day;
  }
  if (out > value.removed || latest.length - out > value.held) return null;
  return { rounds, removed: value.removed, held: value.held, latest };
}

export function publicRecap(
  replay: Pick<ReplayRecord, 'timeline' | 'rounds' | 'endedAt' | 'mode'>,
): PublicRecap | null {
  if (
    !Number.isSafeInteger(replay.endedAt) ||
    replay.endedAt <= 0 ||
    !count(replay.rounds) ||
    !Array.isArray(replay.timeline)
  )
    return null;
  const recap: PublicRecap = { rounds: replay.rounds, removed: 0, held: 0, latest: [] };
  const groups = new Map<number, number>();
  for (const e of replay.timeline) {
    if (e?.phase !== 'vote_result' || (e.type !== 'vote_out' && e.type !== 'vote_skip')) continue;
    if (!count(e.round) || !e.round || e.round > replay.rounds) return null;
    const amount = (groups.get(e.round) ?? 0) + 1;
    if (amount > (replay.mode === 'dual' ? 2 : 1)) return null;
    groups.set(e.round, amount);
    const result = e.type === 'vote_out' ? 'out' : 'stay';
    if (result === 'out') recap.removed++;
    else recap.held++;
    recap.latest.push({ day: e.round, result });
  }
  recap.latest = recap.latest.sort((a, b) => a.day - b.day).slice(-3);
  return parseRecap(recap, replay.rounds);
}
