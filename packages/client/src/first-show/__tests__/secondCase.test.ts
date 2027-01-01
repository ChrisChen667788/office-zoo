import { describe, expect, it } from 'vitest';
import {
  complex, deal, deck, decide, inspect, pattern, pickTopic, possible, reconstruction,
  seededDraw, solve, topicGroups,
} from '../deduction';

describe('Second file rehearsal', () => {
  it('keeps six forks, two triples and all truths in each script, with no reversed repeat', () => {
    let groups = 0;
    for (const [id, prior] of deck.entries()) {
      if (complex(prior)) continue;
      const pools = topicGroups(id);
      if (pools.length !== 8 || new Set(pools.map(p => pattern(deck[p[0]]))).size !== 8 ||
          pools.filter(p => complex(deck[p[0]])).length !== 2) throw Error('shape count ' + id);
      for (const pool of pools) {
        const lines = new Map<string, number>();
        groups++;
        for (const v of pool) {
          const { statements } = deck[v];
          if (statements.some((s,j) => s.who === prior.statements[j].who && s.place === prior.statements[j].place))
            throw Error('repeated topic ' + id);
          const key = JSON.stringify(statements);
          lines.set(key, (lines.get(key) ?? 0) + 1);
        }
        if (lines.size < 2 || Array.from(lines.values()).some(n => n !== possible(deck[pool[0]].statements, []).length))
          throw Error('missing truth ' + id);
      }
    }
    expect(groups).toBe(5952);
  });
  it('fails closed without consuming entropy and preserves unrelated deals', () => {
    const bad = topicGroups(0);
    bad[2] = [];
    expect(pickTopic(bad, () => { throw Error('advanced RNG'); })).toBeUndefined();
    const hard = deck.findIndex(complex);
    for (const h of [[], [hard], [1, 2], [1, 2, 3]]) {
      expect(deal(h,!h.length,seededDraw(19),'topics')).toEqual(deal(h,!h.length,seededDraw(19)));
    }
    expect(deal([],true,seededDraw(1972),'topics').id).toBe(0);
  });
  it('keeps a lucky guess, a justified pass, a wrong vote and a proof separate', () => {
    const f = {id:0,clues:[]};
    expect(decide(f,0)).toBe(f);
    const a = inspect(f,1);
    expect(inspect(a,1)).toBe(a);
    const b = inspect(a,3);
    expect(solve(decide(b,0)).label).toBe('猜中了，还不能证明');
    expect(solve(decide(b,3)).ok).toBe(true);
    const win = decide(inspect(a,0),0);
    expect(solve(win).ok).toBe(true);
    expect(solve(decide(inspect(a,0),1)).ok).toBe(false);
    expect(inspect(win,4)).toBe(win);
    expect(decide(win,1)).toBe(win);
    expect(reconstruction(deck[0],[1,3]).proof.filter(p => p.conflict === undefined)).toHaveLength(2);
    expect(reconstruction(deck[0],[1,0]).proof.some(p => p.conflict === 0)).toBe(true);
  });
});
