import { expect, it } from 'vitest';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { forecast, statement } from '../forecast';
import {
  snapshot,
  startWindow,
  reserve,
  reconcile,
  finish,
  pendingMs,
  anonymousId,
  type Ticket,
} from '../ledger';
function fixture() {
  const root = mkdtempSync(join(process.env.FURBALL_TEST_DATA_DIR!, 'forecast-'));
  const at = Date.now();
  const call: Ticket = {
    mode: 'talkshow',
    task: 'TTS',
    job: anonymousId(),
    session: anonymousId(),
    attempt: 1,
    chars: 70,
    model: 'speech-2.8-hd',
  };
  startWindow(root, { until: new Date(at + pendingMs * 4).toISOString(), limit: 2 }, true, at);
  return { root, at, call };
}
it('previews without side effects, ignores caller data and still enforces the final slot in the database', () => {
  const { root, at, call } = fixture();
  const view = () => forecast(snapshot(root, at), 2);
  expect(view()).toMatchObject({ state: 'fits', remaining: 2, leftAfter: 0 });
  const ref = reserve(root, call, () => at);
  expect(view()).toMatchObject({ state: 'exhausted', pending: 1, leftAfter: null });
  for (let i = 0; i < 10; i++) expect(() => reserve(root, call, () => at)).toThrow();
  expect(snapshot(root).entries).toHaveLength(1);
  expect(JSON.stringify(view())).not.toContain(call.session);
  expect(forecast(snapshot(root, at + pendingMs), 1).state).toBe('review');
  finish(root, ref, { outcome: 'ok', elapsed: 20 });
  expect(forecast(snapshot(root, at + pendingMs), 1).state).toBe('fits');
  reserve(root, { ...call, job: anonymousId() }, () => at);
  expect(() => reserve(root, { ...call, job: anonymousId() }, () => at)).toThrow('exhausted');
});
it.each(['cancelled', 'uncertain', 'timeout'] as const)(
  'holds %s through restart until confirmed',
  (outcome) => {
    const { root, call, at } = fixture();
    const ref = reserve(root, call, () => at);
    finish(root, ref, { outcome, elapsed: 100 });
    expect(forecast(snapshot(root), 1)).toMatchObject({ state: 'review', latestReviewId: ref.id });
    expect(forecast(snapshot(root), 0).state).toBe('local');
    reconcile(root, ref.id, ref.job, 'released');
    expect(forecast(snapshot(root), 2)).toMatchObject({ state: 'fits', remaining: 2 });
    expect(() => finish(root, ref, { outcome: 'ok', elapsed: 101 })).toThrow();
    expect(snapshot(root).entries).toHaveLength(1);
  },
);
it('distinguishes 2056, a closed window, and an invalid or missing plan', () => {
  const { root, call, at } = fixture();
  const ref = reserve(root, call, () => at);
  finish(root, ref, { outcome: 'quota2056', elapsed: 1 });
  expect(forecast(snapshot(root), 1).state).toBe('paused');
  expect(forecast(snapshot(root, at + pendingMs * 4), 1).state).toBe('closed');
  expect(forecast(snapshot(root, at - 1), 1).state).toBe('closed');
  expect(() => forecast({ windows: [], entries: [], at }, 1)).toThrow();
  for (const n of [-1, NaN, 100001, 0.4]) expect(() => forecast(snapshot(root), n)).toThrow();
});
it('looks up a held call ten times without writing or exposing internal keys', () => {
  const { root, call, at } = fixture();
  const ref = reserve(root, call, () => at);
  const first = snapshot(root, at);
  for (let i = 0; i < 10; i++) {
    const view = statement(snapshot(root, at), ref.id);
    expect(view).toMatchObject({
      id: ref.id,
      state: 'pending',
      heldCalls: 1,
      confirmedMicroCny: null,
      payer: 'host',
    });
    expect(JSON.stringify(view)).not.toContain(call.session);
    expect(JSON.stringify(view)).not.toContain(call.job);
  }
  expect(first).toEqual(snapshot(root, at));
  expect(statement(snapshot(root, at + pendingMs), ref.id).state).toBe('review');
  finish(root, ref, { outcome: 'ok', elapsed: 50, billed: 6, audioMs: 300 });
  expect(statement(snapshot(root), ref.id)).toMatchObject({
    state: 'reported',
    confirmedMicroCny: null,
    billedCharacters: 6,
    audioMs: 300,
  });
  reconcile(root, ref.id, ref.job, 'charged', 19);
  expect(statement(snapshot(root), ref.id)).toMatchObject({ state: 'charged', confirmedMicroCny: 19 });
});
it('keeps rejected and retried references distinct and returns confirmed releases', () => {
  const { root, call } = fixture();
  const first = reserve(root, call);
  finish(root, first, { outcome: 'rejected', elapsed: 1 });
  const second = reserve(root, { ...call, attempt: 2 });
  reconcile(root, first.id, first.job, 'released');
  const data = snapshot(root);
  expect(statement(data, first.id)).toMatchObject({
    state: 'released',
    confirmedMicroCny: 0,
    heldCalls: 0,
    related: [first.id, second.id],
  });
  expect(statement(data, second.id)).toMatchObject({ state: 'pending', heldCalls: 1, attempt: 2 });
  for (const bad of [0, 3, -1, Infinity, 1.5]) expect(() => statement(data, bad)).toThrow();
});
