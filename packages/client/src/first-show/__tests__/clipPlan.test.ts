import { it, expect } from 'vitest';
import { clips, clipPlan, cutList } from '../clipPlan';
import lines from '../show';

it.each(clips.map((c, i) => [i, c] as const))(
  'binds title and required source lines for clip %d',
  (id, c) => {
    const short = clipPlan(id, c.setup + 1, c.payoff);
    expect(short.missing).toBe(true);
    expect(() => cutList(id, c.setup + 1, c.payoff)).toThrow();
    const fixed = JSON.parse(cutList(id, c.setup, c.payoff));
    expect(fixed.start).toBe(lines[c.setup].at);
    expect(fixed.end).toBe(lines[c.payoff].end);
    expect(fixed.cover.at).toBeLessThan(lines[c.payoff].at);
    expect(fixed.cover.text).not.toContain(lines[c.payoff].text);
    expect(fixed.cover.kind).toBe('title');
    expect(clipPlan(id, c.setup - 1, c.payoff + 1).missing).toBe(false);
  },
);
it('never cuts out the punchline or includes an invalid cue', () => {
  for (const [id, a, b] of [
    [-1, 2, 4],
    [0, 5, 6],
    [0, 3, 3],
    [0, 2, 51],
    [0, NaN, 4],
    [0, 2, 4.2],
  ])
    expect(() => cutList(id, a, b)).toThrow();
  expect(clipPlan(0, 2, 4).context).toContain('鼓掌');
  expect(clipPlan(4, 40, 41).replay[0].text).toContain('书包');
});
