import { expect, it } from 'vitest';
import { framePlan, marks, subjects, type FrameName } from '../framePlan';
import { inserts, performanceAt } from '../performance';
it.each(Object.keys(subjects) as FrameName[])(
  'preserves the subject, aspect and caption lane for %s',
  (name) => {
    const shot = inserts.find((s) => s.name === name)!;
    for (const tall of [false, true])
      for (const wide of [false, true]) {
        const plan = framePlan(name, tall, wide);
        expect(plan.top).toBeGreaterThanOrEqual(0);
        expect(plan.safeLeft).toBeGreaterThan(0.02);
        expect(plan.safeRight).toBeLessThan(0.98);
        expect(plan.top + plan.size).toBeLessThan(tall ? 0.72 : 0.78);
        expect((plan.zoom * (tall ? 9 / 16 : 16 / 9)) / plan.size).toBeCloseTo(16 / 9);
        if (wide && tall) expect(plan.zoom).toBe(1);
        for (const frame of marks) {
          const t = shot.start + (frame + 0.5) / 24;
          expect(t).toBeLessThan(shot.end);
          expect(performanceAt(t).text).toBeTruthy();
        }
      }
  },
);
