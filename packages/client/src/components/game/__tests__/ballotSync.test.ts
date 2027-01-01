import { BallotSync } from '../ballotSync';
import { expect, it } from 'vitest';
const snapshot = { id: 'desk', testimony: true, phase: 'vote_result', round: 3, ballotSealed: true };
const face = { round: 3, total: 4, support: 3, name: 'Kim' };
const delta = { round: 3, gameId: 'desk', votes: {}, eliminated: 'p', playerName: 'Kim' };
const open = { ...snapshot, ballotSealed: false, ballotResult: face };
it('clears a previously visible face on reseal and never reopens from an event alone', () => {
  const s = new BallotSync();
  expect(s.snapshot(open, 'a', 'desk').result).toEqual(face);
  const lock = s.snapshot({ ...snapshot, ballotResult: face }, 'a', 'desk');
  expect(lock.sealed).toBe(true);
  expect(lock.result).toBeUndefined();
  expect(s.allow(delta, 'a', 'desk')).toBe(false);
  expect(s.snapshot({ ...snapshot, ballotSealed: false }, 'a', 'desk').result).toBeUndefined();
  expect(s.snapshot(open, 'a', 'desk').release).toBeUndefined();
});
it('releases the matching notice once on a fresh face', () => {
  const s = new BallotSync();
  s.snapshot(snapshot, 'a', 'desk');
  for (let i = 0; i < 3; i++) expect(s.allow(delta, 'a', 'desk')).toBe(false);
  expect(s.snapshot(open, 'a', 'desk').release).toEqual(delta);
  expect(s.snapshot(open, 'a', 'desk').release).toBeUndefined();
  expect(s.allow({ ...delta, round: 2 }, 'a', 'desk')).toBe(false);
  expect(s.allow({ ...delta, gameId: 'new' }, 'a', 'desk')).toBe(false);
});
it.each([
  { ballotSealed: true },
  { ballotSealed: undefined, ballotResult: undefined },
  { phase: 'voting' },
  { round: 4 },
  { testimony: false },
  { id: 'new' },
  { ballotResult: { ...face, total: -1 } },
  { ballotResult: { ...face, support: 8 } },
  { ballotResult: { ...face, name: ' ' } },
])('rejects a stale, missing or invalid public snapshot %#', (patch) => {
  const s = new BallotSync();
  s.snapshot(snapshot, 'a', 'desk');
  s.allow(delta, 'a', 'desk');
  const { result, release } = s.snapshot({ ...open, ...patch }, 'a', 'desk');
  expect(result).toBeUndefined();
  expect(release).toBeUndefined();
});
it('cannot carry a pending elimination to a different socket, role or an empty result', () => {
  const s = new BallotSync();
  s.snapshot(snapshot, 'a', 'desk');
  s.allow(delta, 'a', 'desk');
  expect(s.snapshot(open, 'b', 'desk').release).toBeUndefined();
  expect(s.allow(delta, 'a', 'desk')).toBe(false);
  expect(s.allow({ ...delta, playerName: 'other' }, 'b', 'desk')).toBe(false);
  s.snapshot(snapshot, 'b', 'desk');
  s.allow(delta, 'b', 'desk');
  const empty = { round: 3, total: 0, support: 0 };
  expect(s.snapshot({ ...open, ballotResult: empty }, 'b', 'desk')).toEqual({
    release: undefined,
    result: empty,
    sealed: false,
  });
  expect(s.allow({ ...delta, eliminated: 'skip', playerName: undefined }, 'b', 'desk')).toBe(true);
});
it('preserves legacy rooms, even without a testimony handshake', () => {
  const s = new BallotSync();
  s.snapshot({ ...snapshot, testimony: false }, 'a', 'desk');
  expect(s.allow({ votes: {} }, 'a', 'desk')).toBe(true);
});

it('accepts a published tie on a legacy snapshot without the optional flag', () => {
  const s = new BallotSync();
  const tied = { round: 3, total: 6, support: 0, reason: 'tie' as const };
  s.snapshot(snapshot, 'a', 'desk');
  expect(s.allow(delta, 'a', 'desk')).toBe(false);
  const vote = s.snapshot({ ...open, ballotSealed: undefined, ballotResult: tied }, 'a', 'desk');
  expect(vote).toEqual({ sealed: false, result: tied, release: undefined });
});
