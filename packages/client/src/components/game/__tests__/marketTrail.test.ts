import { it, expect } from 'vitest';
import { advanceTrail } from '../marketTrail';
const room = 'desk';
function snapshot(rev: number | undefined, round = 1, moved = false) {
  return {
    id: room,
    round,
    marketRevision: rev,
    market: moved ? { a: 14, b: 42 } : { a: 28, b: 28 },
    players: [
      {
        id: 'x',
        companyId: moved ? ('b' as const) : ('a' as const),
        tasksCompleted: 1,
        name: 'PRIVATE',
        plan: 'SECRET',
      },
      { id: 'y', companyId: 'a' as const, tasksCompleted: 1 },
      { id: 'z', companyId: 'b' as const, tasksCompleted: 2 },
    ],
  };
}
it('accepts real transfer losses and ignores delayed snapshots, ties and foreign rooms', () => {
  const start = advanceTrail(undefined, snapshot(1), room)!;
  const after = advanceTrail(start, snapshot(3, 1, true), room)!;
  expect(after.current.scores).toEqual({ a: 14, b: 42 });
  expect(after.current.tasks).toEqual({ a: 1, b: 3 });
  expect(after.previous?.scores).toEqual({ a: 28, b: 28 });
  expect(after.changedCompany).toBe(true);
  for (const bad of [
    snapshot(1),
    snapshot(3),
    snapshot(4, 0),
    snapshot(undefined),
    { ...snapshot(5), id: 'elsewhere' },
  ])
    expect(advanceTrail(after, bad, room)).toBeUndefined();
  expect(advanceTrail(after, snapshot(4, 2, true), room)?.previous).toBe(start.current);
  expect(JSON.stringify(after)).not.toMatch(/PRIVATE|SECRET/);
});
it('uses only verified aggregates and never infers a change on an older server', () => {
  const start = advanceTrail(undefined, snapshot(undefined), room)!;
  expect(advanceTrail(start, snapshot(undefined, 1, true), room)?.previous).toBeUndefined();
  const newer = snapshot(2);
  newer.players[0].id = 'y';
  expect(advanceTrail(start, newer, room)?.current.verified).toBe(false);
  expect(advanceTrail(start, { ...snapshot(2), market: { a: 0, b: 0 } }, room)?.current.verified).toBe(false);
  const changed = advanceTrail(start, { ...snapshot(2), id: 'new' }, 'new')!;
  expect(changed.previous).toBeUndefined();
});
it('caps individual progress and permits a tied target', () => {
  const s = snapshot(1);
  s.players.forEach((p) => (p.tasksCompleted = 10));
  expect(advanceTrail(undefined, { ...s, market: { a: 80, b: 80 } }, room)?.current.verified).toBe(true);
  for (const n of [NaN, -1, 1.5, 101])
    expect(advanceTrail(undefined, { ...s, market: { a: n, b: 30 } }, room)).toBeUndefined();
});
