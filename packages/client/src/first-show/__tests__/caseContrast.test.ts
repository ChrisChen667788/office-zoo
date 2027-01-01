import { it, expect } from 'vitest';
import { deck, people, queries, clue } from '../deduction';
import { routeReceipt, compareRoutes } from '../caseContrast';
it('keeps only inspected facts, independently recomputes every one- and two-camera route', () => {
  const layouts = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 2, 0],
    [1, 0, 2],
    [2, 0, 1],
    [2, 1, 0],
  ];
  let count = 0;
  for (const m of deck) {
    const matching = layouts.filter((w) =>
      m.statements.every((s, i) => ((w[s.who] === s.place) === s.yes) === (w[i] !== 0)),
    );
    for (const first of m.traces)
      for (const second of [undefined, ...m.traces]) {
        if (second === first) continue;
        const seen = second ? [first, second] : [first];
        const possible = matching.filter((w) => seen.every((s) => (w[s.who] === s.place) === s.yes));
        const names = [...new Set(possible.map((w) => w.indexOf(0)))].sort().map((i) => people[i]);
        const got = routeReceipt(m.statements, seen);
        if (JSON.stringify(got) !== JSON.stringify({ steps: seen.map(clue), remaining: names }))
          throw Error('receipt mismatch');
        count++;
      }
  }
  expect(count).toBe(792 * queries.length * queries.length);
});
it('explains a changed result, reverse order, reusing the same route and losing evidence', () => {
  const m = deck[182];
  const route = (...ids: number[]) =>
    routeReceipt(
      m.statements,
      ids.map((i) => m.traces[i]),
    )!;
  expect(compareRoutes(route(0, 1), route(0, 3))).toContain('排除阿强');
  expect(compareRoutes(route(0, 3), route(0))).toContain('还不能排除阿强');
  expect(compareRoutes(route(0, 3), route(3, 0))).toContain('交换');
  expect(compareRoutes(route(0), route(0))).toContain('顺序也一样');
  expect(compareRoutes(route(0), route(0, 1))).toContain('留下的人选相同');
  expect(people[0]).toBe('简宁');
});
it('rejects impossible and malformed records without reading another camera', () => {
  const m = deck[182],
    f = m.traces[0];
  for (const seen of [
    [],
    [f, f],
    [f, { ...f, yes: !f.yes }],
    [{ ...f, place: 0 }],
    [f, m.traces[1], m.traces[2]],
  ])
    expect(routeReceipt(m.statements, seen)).toBeUndefined();
  const copy = { ...f };
  const snapshot = routeReceipt(m.statements, [copy]);
  copy.yes = !copy.yes;
  expect(snapshot?.steps).toEqual([clue(f)]);
});
