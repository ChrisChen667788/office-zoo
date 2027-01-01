import { describe, it, expect } from 'vitest';
import {
  deal,
  forkGroups,
  quote,
  solve,
  deck,
  pattern,
  possible,
  secondPool,
  complex,
  queries,
  suspects,
  reconstruction,
} from '../deduction';
import { insertAt } from '../performance';
import { ticketNote, rideNext, boarding, story, receipt } from '../story';
const pairs = queries.flatMap((_, a) => queries.flatMap((_, b) => (a < b ? [[a, b]] : [])));
const ids = deck.map((_, i) => i);
const prob = (pool: number[], both: number[]) =>
  pool.filter((i) => {
    const m = deck[i];
    return (
      suspects(
        possible(
          m.statements,
          both.map((j) => m.traces[j]),
        ),
      ).length === 1
    );
  }).length / pool.length;
describe('second case / strategy', () => {
  it('measures the real sampler across every opening shape, with indistinguishable hidden worlds', () => {
    const last = new Map(ids.filter((i) => !complex(deck[i])).map((i) => [pattern(deck[i]), i]));
    expect(last.size).toBe(12);
    const control = ids.filter((i) => complex(deck[i]));
    expect(pairs.filter((p) => prob(control, p) === 1)).toHaveLength(9);
    let worst = 0,
      low = 0;
    for (const [prev, id] of last) {
      const two = secondPool(id, false),
        three = secondPool(id, true);
      expect(three.length).toBe(48);
      expect([280, 336]).toContain(two.length);
      for (const pool of [two, three]) {
        const count = new Map<string, number>();
        let ok = true;
        for (const [i, x] of pool.entries()) {
          const m = deck[x];
          const key = JSON.stringify(m.statements);
          if (pattern(m) === prev || complex(m) !== (pool === three)) ok = false;
          const draws = [pool === two ? 0.749999 : 0.75, (i + 0.5) / pool.length];
          if (deal([id], false, () => draws.shift()!, true).id !== x) ok = false;
          count.set(key, (count.get(key) ?? 0) + 1);
        }
        expect(ok).toBe(true);
        expect([...count.values()].every((n) => n === (pool === two ? 2 : 3))).toBe(true);
      }
      const best = Math.max(...pairs.map((p) => 0.75 * prob(two, p) + 0.25 * prob(three, p)));
      if (best < 0.8) low++;
      worst = Math.max(worst, best);
    }
    expect(low).toBe(6);
    expect(worst).toBeCloseTo(0.85, 8);
  });
  it('keeps control, opening, invalid history fallback and eight-script exclusions independent', () => {
    for (const r of [0, 0.36, 0.74, 0.75, 0.999]) {
      const arr: number[] = [];
      for (let i = 0; i < 24; i++) {
        const f = deal(arr, !i, () => r, true);
        if (i !== 1) expect(f).toEqual(deal(arr, !i, () => r));
        expect(arr.slice(-8).map((n) => deck[n].statements)).not.toContainEqual(
          deck[f.id].statements,
        );
        arr.push(f.id);
      }
      expect(deal([-1], false, () => r, true)).toEqual(deal([-1], false, () => r));
    }
  });
  it('explains exactly the suspects removed by each public observation', () => {
    let errors = 0;
    for (const m of deck)
      for (const p of pairs) {
        for (const order of [p, [p[1], p[0]]]) {
          const rec = reconstruction(m, order);
          for (const [i, step] of rec.steps.entries()) {
            const previous = suspects(
              possible(
                m.statements,
                order.slice(0, i).map((j) => m.traces[j]),
              ),
            );
            if (
              step.out.some((x) => step.remaining.includes(x)) ||
              step.remaining.length + step.out.length !== previous.length ||
              !step.remaining.includes(m.actual.indexOf(0))
            )
              errors++;
          }
        }
      }
    expect(errors).toBe(0);
  });
});
it('keeps two distinct withdrawal notes private, and no note on quiet, exit, signed or keep', () => {
  let count = 0,
    notes = 0;
  const kinds = new Set<string>();
  function walk(id: string, prior: typeof boarding) {
    const state = id === 'seat' ? prior : rideNext(prior, id),
      note = ticketNote(id, state);
    if (id === 'wait') expect(state.sawCard).toBe(prior.sawCard);
    if (id === 'wait') {
      notes++;
      expect(note?.note.includes('一竖')).toBe(state.counted);
      expect(note?.note.includes('橡皮')).toBe(!state.counted);
      expect(receipt(id, state)[1].includes('未核实')).toBe(!state.counted);
      kinds.add(note!.note);
    } else expect(note).toBeUndefined();
    if (!story[id].choices.length) {
      count++;
      expect(rideNext(state, 'exit')).toEqual(boarding);
      expect(ticketNote('exit', state)).toBeUndefined();
    }
    for (const [, n] of story[id].choices) walk(n, state);
  }
  for (const start of [boarding, rideNext(boarding, 'badge')]) walk('seat', start);
  expect(count).toBe(50);
  expect(notes).toBe(24);
  expect(kinds.size).toBe(2);
});

it('never shows an insert past the cut or leaks one into a different cue', () => {
  for (const [name, start] of [
    ['stub', 50.4089],
    ['hand', 79.4],
    ['bench', 136.4475],
    ['lift', 166.5645],
  ] as const) {
    expect(insertAt(start - 0.001)).toBeUndefined();
    expect(insertAt(start)?.name).toBe(name);
    expect(insertAt(start + 3.999)?.name).toBe(name);
    expect(insertAt(start + 4)).toBeUndefined();
  }
});

it('isolates the balanced trial and measures all 150 answer-only policies', () => {
  // Cache identical ordered queries only. Keep the sampler calls and every
  // assertion, but avoid solving the same pair in each policy and shape.
  const wins = deck.map((_, id) => queries.map((_, a) => queries.map((_, b) =>
    a !== b && solve({ id, clues: [a,b] }).justified !== 3,
  )));
  const shapes = deck.map(pattern);
  const scripts = deck.map(m => JSON.stringify(m.statements));
  const idsByText = new Map(
    ids.filter((i) => !complex(deck[i])).map((i) => [scripts[i], i]),
  );
  let smallest = Infinity;
  const seen = new Set<string>();
  let worstFixed = 0,
    worstBranch = 0;
  for (const first of idsByText.values()) {
    const groups = forkGroups(first);
    expect(groups.length).toBe(6);
    for (const [g, group] of groups.entries()) {
      const counts = new Map<string, number>();
      smallest = Math.min(smallest, group.length);
      for (const x of group) {
        if (
          shapes[first] === shapes[x] &&
          deck[x].statements.some((s, i) => quote(s, i) === quote(deck[first].statements[i], i))
        )
          throw Error('repeated line');
        const key = scripts[x];
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      expect([...counts.values()].every((n) => n === 2)).toBe(true);
      const rng = [0.749, (g + 0.5) / 6, 0.5];
      expect(deal([first], false, () => rng.shift()!, 'balanced').id).toBe(
        group[Math.floor(group.length / 2)],
      );
    }
    if (seen.has(shapes[first])) continue;
    seen.add(shapes[first]);
    const triple = secondPool(first, true);
    for (let a = 0; a < 6; a++)
      for (let b = 0; b < 6; b++)
        for (let c = 0; c < 6; c++) {
          if (a === b || a === c) continue;
          const score = (pool: number[]) =>
            pool.filter(
              (id) => wins[id][a][deck[id].traces[a].yes ? b : c],
            ).length / pool.length;
          const p = groups.reduce((n, g) => n + 0.125 * score(g), 0) + 0.25 * score(triple);
          if (b === c) worstFixed = Math.max(worstFixed, p);
          worstBranch = Math.max(worstBranch, p);
        }
  }
  expect(smallest).toBeGreaterThan(0);
  expect(worstFixed).toBeCloseTo(0.75, 9);
  expect(worstBranch).toBeCloseTo(0.875, 9);
  expect(deal([], true, () => 0.6, 'balanced')).toEqual(deal([], true, () => 0.6));
  expect(deal([10, 60], false, () => 0.6, 'balanced')).toEqual(deal([10, 60], false, () => 0.6));
});
