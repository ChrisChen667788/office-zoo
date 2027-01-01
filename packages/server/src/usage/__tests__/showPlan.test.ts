import { expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { showPlan } from '../showPlan';
import {
  anonymousId,
  finish,
  reconcile,
  reserve,
  snapshot,
  startWindow,
  type Plan,
  type Ticket,
} from '../ledger';

const model = 'speech-2.8-hd' as const;
const existing = { existing: true };
const fresh = { model, billedEstimate: 11 };
const date = '2026-01-02';
const rate = { model, date, source: 'speech' as const, character: 7 };
const manifest = { limit: 2, cues: [existing, fresh, existing, fresh] };
function fixture(prices: Plan['prices'] = [rate]) {
  const root = mkdtempSync(join(process.env.FURBALL_TEST_DATA_DIR!, 'show-'));
  const at = Date.parse('2026-03-03T12:00:00Z');
  startWindow(root, { until: new Date(at + 3600000).toISOString(), limit: 2, prices }, true, at);
  const read = () => snapshot(root, at + 3);
  const call: Ticket = {
    mode: 'talkshow',
    task: 'TTS',
    job: anonymousId(),
    session: anonymousId(),
    attempt: 1,
    chars: 3,
    model,
  };
  return { at, root, read, call };
}
it('plays existing cues even without a ledger, but cannot grant fresh calls', () => {
  const read = vi.fn(() => {
    throw Error('hidden');
  });
  expect(showPlan({ limit: 0, cues: [existing] }, read)).toMatchObject({
    state: 'local',
    existing: 1,
    requested: 0,
    estimateMicroCny: 0,
  });
  expect(read).not.toHaveBeenCalled();
  expect(showPlan(manifest, read)).toMatchObject({
    state: 'unavailable',
    estimateMicroCny: null,
    existing: 2,
  });
});
it('quotes exact units in order, counts repeated models and never reserves', () => {
  const { read } = fixture();
  for (let i = 0; i < 10; i++)
    expect(showPlan(manifest, read)).toMatchObject({
      state: 'fits',
      estimateMicroCny: 154,
      lines: [
        { position: 2, estimateMicroCny: 77 },
        { position: 4, estimateMicroCny: 77 },
      ],
      host: { remaining: 2, leftAfter: 0 },
    });
  expect(showPlan({ ...manifest, limit: 1 }, read)).toMatchObject({
    state: 'show_limit',
    overLimit: 1,
  });
  expect(read().entries).toHaveLength(0);
});
it('separates subscriptions, missing rates and unknown billed units', () => {
  const { read } = fixture([rate, { source: 'subscription', model: 'speech-2.8-turbo', date }]);
  const cues = [{ model: 'speech-2.8-turbo', billedEstimate: 7 }, fresh];
  expect(showPlan({ limit: 2, cues }, read)).toMatchObject({
    state: 'fits',
    estimateMicroCny: null,
    lines: [
      { source: 'subscription', estimateMicroCny: null },
      { source: 'speech', estimateMicroCny: 77 },
    ],
  });
  expect(showPlan({ limit: 1, cues: [{ model }] }, read)).toMatchObject({
    estimateMicroCny: null,
  });
  expect(showPlan(manifest, fixture([]).read)).toMatchObject({
    state: 'unpriced',
    unpriced: [2, 4],
    estimateMicroCny: null,
  });
});
it.each(['cancelled', 'timeout', 'uncertain'] as const)(
  'retains %s until verified, ignores late settlement',
  (outcome) => {
    const { root, read, at, call } = fixture();
    const ref = reserve(root, call, () => at);
    expect(showPlan(manifest, read)).toMatchObject({
      state: 'exhausted',
      host: { pending: 1, remaining: 1 },
    });
    finish(root, ref, { outcome, elapsed: 1 });
    expect(showPlan(manifest, read)).toMatchObject({
      state: 'review',
      host: { latestReviewId: ref.id },
    });
    reconcile(root, ref.id, ref.job, 'released', undefined, at + 2);
    expect(() => finish(root, ref, { outcome: 'ok', elapsed: 3 })).toThrow();
    expect(() => reconcile(root, ref.id, ref.job, 'charged', 1)).toThrow();
    expect(showPlan(manifest, read)).toMatchObject({
      state: 'fits',
      host: { remaining: 2 },
    });
    expect(read().entries).toHaveLength(1);
  },
);
it('retains quota and expiry blocks even after release', () => {
  const { root, read, at, call } = fixture();
  const ref = reserve(root, call, () => at);
  finish(root, ref, { outcome: 'quota2056', elapsed: 1 });
  reconcile(root, ref.id, ref.job, 'released', undefined, at + 2);
  expect(showPlan(manifest, read).state).toBe('paused');
  expect(showPlan(manifest, () => snapshot(root, at + 3600000)).state).toBe('closed');
});
it('rejects ambiguous or private cues before reading any data', () => {
  const read = vi.fn();
  for (const c of [
    { ...existing, model },
    { ...fresh, text: 'private' },
    { model: 'other' },
    { model, billedEstimate: 0 },
    { model, billedEstimate: 1.2 },
    { existing: false },
  ]) {
    expect(() => showPlan({ limit: 1, cues: [c] }, read)).toThrow();
  }
  expect(() => showPlan({ limit: 1, cues: Array(1001).fill(existing) }, read)).toThrow();
  expect(read).not.toHaveBeenCalled();
});
