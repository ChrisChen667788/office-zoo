import { ALL_CHARACTER_NAMES, ALL_PERSONALITIES } from '@furball/shared';
export const votesApi = '/api/characters/votes';
export const duelApi = votesApi + '/duels';
export type PickRow = { rat: string; personality: string };
export type Graded = PickRow & { matched: boolean; currentDominant: string | null };
export type Scores = {
  hostScore: number;
  guestScore: number;
  perPickHost: Graded[];
  perPickGuest: Graded[];
  leadersWeekKey: string;
};
export type Duel = {
  duelId: string;
  weekKey: string;
  createdAt: number;
  role: 'host' | 'guest' | 'viewer';
  hostBallot: PickRow[] | null;
  guestBallot: PickRow[] | null;
};
export type Round = { duel: Duel; scores: Scores | null };
export const validTrait = (id: unknown): id is string => ALL_PERSONALITIES.some((p) => p === id);
export function validBallot(rows: unknown, partial = false): rows is PickRow[] {
  if (!Array.isArray(rows) || rows.length !== 3) return false;
  const seen = new Set<string>();
  return rows.every((p) => {
    if (!p) return false;
    if (partial && p.rat === '') return p.personality === '';
    if (!ALL_CHARACTER_NAMES.includes(p.rat) || seen.has(p.rat)) return false;
    seen.add(p.rat);
    return validTrait(p.personality) || (partial && p.personality === '');
  });
}
export function draftFrom(raw: string | null): { ballot: PickRow[]; requestId: string } | null {
  try {
    const d = JSON.parse(raw || 'null');
    if (
      d &&
      typeof d.requestId === 'string' &&
      /^[a-f0-9]{32}$/.test(d.requestId) &&
      validBallot(d.ballot, true)
    )
      return { ballot: d.ballot, requestId: d.requestId as string };
  } catch {
    /* A corrupt session must not trap the player. */
  }
  return null;
}
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9]{12}$/.test(id);
export function readDuel(d: Duel) {
  if (
    !d ||
    !validId(d.duelId) ||
    typeof d.weekKey !== 'string' ||
    !['host', 'guest', 'viewer'].includes(d.role)
  )
    throw Error();
  if (d.guestBallot !== null) {
    if (!validBallot(d.guestBallot) || !validBallot(d.hostBallot)) throw Error();
  } else if (d.role === 'guest' || (d.role === 'host' ? !validBallot(d.hostBallot) : d.hostBallot !== null))
    throw Error();
  return d;
}
function checkMarks(rows: Graded[], picks: PickRow[] | null, score: number) {
  return (
    !!picks &&
    validBallot(rows) &&
    rows.every(
      (p, i) =>
        p.rat === picks[i].rat &&
        p.personality === picks[i].personality &&
        (p.currentDominant === null || validTrait(p.currentDominant)) &&
        p.matched === (p.personality === p.currentDominant),
    ) &&
    score === rows.filter((p) => p.matched).length
  );
}
export function readRound({ duel, scores }: Round): Round {
  readDuel(duel);
  if (
    duel.guestBallot
      ? !scores ||
        typeof scores.leadersWeekKey !== 'string' ||
        !checkMarks(scores.perPickHost, duel.hostBallot, scores.hostScore) ||
        !checkMarks(scores.perPickGuest, duel.guestBallot, scores.guestScore)
      : scores !== null
  )
    throw Error();
  return { duel, scores };
}
export function yourPicks(d: Duel) {
  return d.role === 'host' ? d.hostBallot : d.role === 'guest' ? d.guestBallot : null;
}
export const hasVotes = (s: Scores) =>
  [...s.perPickHost, ...s.perPickGuest].some((p) => p.currentDominant !== null);

type Ballot = { weekKey: string; ballot: Record<string, string> };
export function readBallot(data: Ballot) {
  if (
    typeof data.weekKey !== 'string' ||
    !data.ballot ||
    typeof data.ballot !== 'object' ||
    Array.isArray(data.ballot) ||
    !Object.keys(data.ballot).every((name) => ALL_CHARACTER_NAMES.includes(name)) ||
    !Object.values(data.ballot).every(validTrait)
  )
    throw Error();
  return data;
}
