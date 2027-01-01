import { expect, it } from 'vitest';
import { deck, queries, topicGroups, pattern, complex } from '../deduction';
import { secondLook } from '../secondLook';
const candidates = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
it('matches independent possible worlds for every real first tape and counterfactual second tape', () => {
  let checks = 0;
  for (const m of deck)
    for (const [i, first] of m.traces.entries()) {
      const worlds = candidates.filter(
        (w) =>
          m.statements.every(
            ({ who, place, yes }, s) => ((w[who] === place) === yes) === (w[s] !== 0),
          ) && (w[first.who] === first.place) === first.yes,
      );
      const seeds = new Set(worlds.map((w) => w.indexOf(0)));
      if (!seeds.size) throw Error();
      for (const [j, q] of queries.entries()) {
        const reply = secondLook(m.statements, first, j);
        if (i === j) {
          if (reply) throw Error();
          continue;
        }
        if (!reply) throw Error();
        for (const { yes, remaining, ruledOut } of reply.outcomes) {
          const labels = new Set(
            worlds.filter((w) => (w[q.who] === q.place) === yes).map((w) => w.indexOf(0)),
          );
          if (labels.size !== remaining.length || remaining.some((id) => !labels.has(id)))
            throw Error();
          if (!labels.size && ruledOut.length) throw Error('contradiction called proof');
          if (labels.size && ruledOut.length + remaining.length !== seeds.size) throw Error();
          if (yes === m.traces[j].yes && !remaining.includes(m.actual.indexOf(0))) throw Error();
          checks++;
        }
      }
    }
  expect(checks).toBe(792 * 6 * 5 * 2);
  for (const invalid of [-1, 0, 1.5, 6, NaN])
    expect(secondLook(deck[0].statements, deck[0].traces[0], invalid)).toBeUndefined();
});
it('keeps all fifteen fixed two-camera routes within the held-out cap for every opening structure', () => {
  const routes = queries.flatMap((_, a) => queries.flatMap((_, b) => (a < b ? [[a, b]] : [])));
  const wins = deck.map((m) =>
    routes.map(([a, b]) => {
      const row = secondLook(m.statements, m.traces[a], b)!.outcomes.find(
        (r) => r.yes === m.traces[b].yes,
      )!;
      return Number(row.remaining.length === 1);
    }),
  );
  const bounds = new Map<string, number>();
  let openings = 0;
  for (const [id, m] of deck.entries()) {
    if (complex(m)) continue;
    const pools = topicGroups(id);
    if (pools.length !== 8 || pools.some((p) => !p.length)) throw Error('missing structural group');
    const max = Math.max(
      ...routes.map(
        (_, i) =>
          pools.reduce((acc, g) => acc + g.reduce((n, k) => n + wins[k][i], 0) / g.length, 0) /
          pools.length,
      ),
    );
    bounds.set(pattern(m), Math.max(bounds.get(pattern(m)) ?? 0, max));
    openings++;
  }
  expect(openings).toBe(744);
  expect(bounds.size).toBe(12);
  expect(routes).toHaveLength(15);
  for (const cap of bounds.values()) expect(cap).toBeLessThanOrEqual(0.85);
  console.info('fixed-two', JSON.stringify(Object.fromEntries(bounds)));
});
