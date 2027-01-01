import { expect, it } from 'vitest';
import {
  draftFrom,
  validBallot,
  hasVotes,
  readBallot,
  readDuel,
  readRound,
  yourPicks,
  type Duel,
} from '../duel';
const picks = ['Tony', 'Grace', 'Frank'].map((rat) => ({ rat, personality: 'introvert' }));
const game: Duel = {
  duelId: 'abc123def456',
  role: 'host',
  weekKey: '2026-W32',
  createdAt: 1,
  hostBallot: picks,
  guestBallot: null,
};
it('restores a partial draft with a stable receipt, ignoring invalid local entries', () => {
  const d = {
    requestId: 'a'.repeat(32),
    ballot: [picks[0], { rat: 'Frank', personality: '' }, { rat: '', personality: '' }],
  };
  expect(draftFrom(JSON.stringify(d))).toEqual(d);
  expect(validBallot(d.ballot)).toBe(false);
  expect(draftFrom('{')).toBeNull();
  expect(draftFrom(JSON.stringify({ ...d, requestId: 'bad' }))).toBeNull();
  expect(draftFrom(JSON.stringify({ ...d, ballot: [picks[1], picks[1], picks[2]] }))).toBeNull();
});
it('prevents leaking predictions through prefill or a malformed waiting response', () => {
  expect(yourPicks(game)).toEqual(picks);
  expect(yourPicks({ ...game, role: 'viewer' })).toBeNull();
  expect(() => readDuel({ ...game, role: 'viewer' })).toThrow();
  expect(() => readDuel({ ...game, role: 'guest' })).toThrow();
  expect(() => readBallot({ weekKey: game.weekKey, ballot: { Ghost: 'introvert' } })).toThrow();
});
it('rejects inconsistent totals, missing results and broken marks', () => {
  const duel = { ...game, guestBallot: picks };
  const rows = picks.map((p) => ({ ...p, matched: false, currentDominant: null }));
  const scores = {
    perPickHost: rows,
    perPickGuest: rows,
    hostScore: 0,
    guestScore: 0,
    leadersWeekKey: game.weekKey,
  };
  expect(hasVotes(scores)).toBe(false);
  expect(readRound({ duel, scores }).scores).toBe(scores);
  expect(() => readRound({ duel, scores: null })).toThrow();
  expect(() => readRound({ duel, scores: { ...scores, hostScore: 1 } })).toThrow();
  expect(() => readRound({ duel, scores: { ...scores, perPickGuest: rows.slice(1) } })).toThrow();
});
