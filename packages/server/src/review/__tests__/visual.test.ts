import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { visualDocument } from '../visual-build';
import { choose, order, watch, vote, result } from '../visual';
const two = order(true).map((look) => ({
  look,
  clarity: 6,
  share: 1,
  picks: [vote('speaker', [0, 1, 2], 0, 2345), vote('portrait', [2, 0, 1], 2, 1240)],
}));
it('counterbalances without moving the fictional character identity', () => {
  expect(order(true)).toEqual(order(false).reverse());
  expect(choose(() => 0)).toEqual([1, 2, 0]);
  expect(choose(() => 0.9999)).toEqual([0, 1, 2]);
  expect(two[0].picks.map((p) => p.correct)).toEqual([true, false]);
  expect(two[0].picks[1].targetPosition).toBe(2);
});
it('pauses without double-counting repeated visibility events', () => {
  let n = 100;
  const c = watch(() => n);
  c.resume();
  n += 7;
  c.resume();
  c.pause();
  n += 4000;
  c.pause();
  c.resume();
  n += 15;
  expect(c.stop()).toBe(22);
  n += 33;
  expect(c.stop()).toBe(22);
});
it('rejects invalid tasks or half sessions', () => {
  expect(() => vote('speaker', [1, 1, 0], 2, 13)).toThrow();
  expect(() => vote('portrait', [0, 1, 2], 3, 100)).toThrow();
  expect(() => vote('portrait', [0, 1, 2], 0, -1)).toThrow();
  expect(() => result(two.slice(1), 0, 2, false, false, false)).toThrow();
  expect(() => result([two[0], two[0]], 0, 2, false, false, false)).toThrow();
  expect(() => result([{ ...two[0], clarity: 0 }, two[1]], 0, 2, false, false, false)).toThrow();
});
it('separates practice, browser automation and unverified observations, retaining no respondent fields', () => {
  const marks = two.map((m) => ({
    ...m,
    name: 'EXCLUDE',
    picks: m.picks.map((p) => ({ ...p, memo: 'EXCLUDE' })),
  }));
  const out = result(marks, 2, 3, false, false, true);
  expect(JSON.stringify(out)).not.toContain('EXCLUDE');
  expect(out).toMatchObject({ preferred: 'tie', mode: 'unverified', interrupted: true });
  expect(result(marks, 0, 0, true, false, false).mode).toBe('practice');
  expect(result(marks, 1, 0, true, true, false)).toMatchObject({
    preferred: 'paper',
    mode: 'automation',
  });
});
it('ships all three portraits and no remote calls', () => {
  const doc = visualDocument();
  expect(doc.match(/data:image\/jpeg/g)).toHaveLength(3);
  expect(doc).toContain('data:image/webp');
  expect(doc).toContain("connect-src 'none'");
  expect(doc).not.toMatch(/https?:\/\/|localStorage|sessionStorage|fetch\(/);
});
it('does not expose paths or error text when art is missing', () => {
  const doc = visualDocument((p) => {
    if (p.endsWith('.png')) throw Error('private machine detail');
    return readFileSync(new URL('../' + p, import.meta.url));
  });
  expect(doc).toContain('["","",""]');
  expect(doc).not.toMatch(/private machine detail|archetype-portraits/);
});
