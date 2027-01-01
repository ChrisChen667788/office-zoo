import { MARKET_STEP, MARKET_WIN, type CompanyId, type MarketState } from '@furball/shared';
type Snapshot = {
  id?: string;
  round: number;
  marketRevision?: number;
  market: MarketState;
  players: { id: string; companyId?: CompanyId; tasksCompleted?: number }[];
};
type Score = { a: number; b: number };
type Sum = {
  scores: Score;
  tasks: Score;
  seats: Map<string, CompanyId>;
  round: number;
  revision?: number;
  room: string;
  verified: boolean;
};
export type Trail = { current: Sum; previous?: Sum; changedCompany: boolean };
const sides = ['a', 'b'] as const;
function read(s: Snapshot, room: string): Sum | undefined {
  if (!room || s.id !== room || !Number.isSafeInteger(s.round) || s.round < 0) return;
  if (s.marketRevision !== undefined && (!Number.isSafeInteger(s.marketRevision) || s.marketRevision <= 0))
    return;
  if (
    !s.market ||
    !sides.every((k) => Number.isSafeInteger(s.market[k]) && s.market[k] >= 0 && s.market[k] <= 100)
  )
    return;
  const scores = { a: s.market.a, b: s.market.b },
    tasks = { a: 0, b: 0 },
    seats = new Map<string, CompanyId>();
  let verified = Array.isArray(s.players) && s.players.length > 0;
  if (verified)
    for (const p of s.players) {
      const side = p?.companyId,
        count = p?.tasksCompleted;
      if (
        !p?.id ||
        seats.has(p.id) ||
        (side !== 'a' && side !== 'b') ||
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count < 0 ||
        count > 10000
      ) {
        verified = false;
        break;
      }
      seats.set(p.id, side);
      tasks[side] += count;
    }
  verified = verified && sides.every((k) => Math.min(MARKET_WIN, tasks[k] * MARKET_STEP) === scores[k]);
  return { room, scores, round: s.round, revision: s.marketRevision, seats, tasks, verified };
}
// Revisions order snapshots, not scores. A transfer can legitimately lower a score.
// No attribution for legacy same-round packets lacking an ordering key.
export function advanceTrail(last: Trail | undefined, state: Snapshot, room: string): Trail | undefined {
  const current = read(state, room);
  if (!current) return;
  const prev = last?.current;
  if (!prev || prev.room !== room) return { current, changedCompany: false };
  if (
    current.round < prev.round ||
    (prev.revision !== undefined && (current.revision === undefined || current.revision <= prev.revision))
  )
    return;
  const sameRoster =
    prev.seats.size === current.seats.size && [...prev.seats.keys()].every((key) => current.seats.has(key));
  if (
    !sameRoster ||
    !prev.verified ||
    !current.verified ||
    current.revision === undefined ||
    prev.revision === undefined
  )
    return { current, changedCompany: false };
  if (
    sides.every((k) => prev.scores[k] === current.scores[k]) &&
    [...prev.seats].every(([id, side]) => current.seats.get(id) === side)
  )
    return { ...last!, current };
  return {
    current,
    previous: prev,
    changedCompany: [...prev.seats].some(([id, side]) => current.seats.get(id) !== side),
  };
}
