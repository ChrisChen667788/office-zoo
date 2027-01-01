import { describe, it, expect } from 'vitest';
import { deck, quote } from '../deduction';
import { voices } from '../witness';
import { takes } from '../takes';
import { story, boarding, rideNext, reply } from '../story';
import actor from '../actor';
import show from '../show';
import { captions, performanceAt } from '../performance';

describe('下班以后 · 声音', () => {
  it('maps every testimony to a unique reading, independent of the hidden world', () => {
    const all = new Map<string, string>();
    for (const m of deck) {
      m.statements.forEach((c, seat) => {
        const text = quote(c, seat);
        const url = voices[seat][text];
        const id = seat + text;
        expect(url).toBeTruthy();
        if (all.has(id)) expect(url).toBe(all.get(id));
        all.set(id, url);
      });
    }
    expect(all.size).toBe(42);
    expect(new Set(all.values()).size).toBe(42);
    expect(voices.map((v) => Object.keys(v).length)).toEqual([14, 14, 14]);
  });
  it('has one file for every voiced bus branch and none for silence or exit', () => {
    const used = new Set<number>([14]);
    function walk(id: string, before: typeof boarding) {
      const now = rideNext(before, id);
      const k = reply(id, now);
      if (id === 'quiet') {
        expect(takes[k]).toBeUndefined();
        return;
      }
      expect(takes[k]).toBeTruthy();
      used.add(k);
      for (const [, next] of story[id].choices) walk(next, now);
    }
    walk('seat', boarding);
    expect(used.size).toBe(15);
    expect(Object.values(takes)).toHaveLength(15);
    for (const [id, line] of actor.entries()) expect(!!line.silent).toBe(!used.has(id));
    expect(rideNext({ ...boarding, bag: true }, 'exit')).toEqual(boarding);
  });
  it('keeps recorded punch lines ordered even after seeking and leaves time for the curtain call', () => {
    expect(show.at(-1)!.end).toBeLessThan(178);
    expect(show.at(-1)!.end).toBeGreaterThan(176);
    for (const [i, c] of captions.entries()) {
      expect(c.at).toBeLessThan(c.end);
      if (i > 0) expect(c.at).toBeGreaterThanOrEqual(captions[i - 1].end);
      expect(performanceAt(c.at + 0.001).text).toBe(c.text);
    }
    expect(performanceAt(179).speaking).toBe(false);
  });
});
