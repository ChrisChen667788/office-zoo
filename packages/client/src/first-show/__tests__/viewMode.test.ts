import { expect, it } from 'vitest';
import { resolved, requestedLevel, frameSummary, degrade, type Status } from '../viewMode';
it.each(['', null, 'other', 'off', 'constructor', 'FILM'])('ignores unsupported view settings %s', (value) =>
  expect(requestedLevel(value)).toBe('film'),
);
it('respects user choice and system motion without mutating either', () => {
  expect(resolved('film', false)).toBe('still');
  expect(resolved('film', true)).toBe('film');
  for (const level of ['still', 'reader'] as const) expect(resolved(requestedLevel(level), true)).toBe(level);
});
it('makes two failovers idempotent and ignores obsolete notifications', () => {
  const start: Status = { level: 'film', failed: null };
  const still = degrade(start, 'video');
  expect(still.level).toBe('still');
  expect(degrade(still, 'video')).toBe(still);
  const reader = degrade(still, 'image');
  expect(reader.level).toBe('reader');
  expect(degrade(reader, 'video')).toBe(reader);
  expect(degrade(start, 'image')).toEqual(reader);
});
it.each([
  [0, 0],
  [1, -1],
  [1, 2],
  [1.2, 1],
  [undefined, 8],
  ['PRIVATE', null],
  [Infinity, 1],
])('rejects stale or unavailable counters %#', (a, b) => expect(frameSummary(a, b)).toBe('未测到有效片段'));
it('compares drops to total decoded frames only', () => expect(frameSummary(25, 2)).toContain('2 / 25'));

import { quickView, retryView } from '../viewMode';
it('toggles back to the last visual setting without overriding reduced motion', () => {
  for (const level of ['still', 'film'] as const) {
    expect(quickView(level, level, true)).toBe('reader');
    expect(quickView('reader', level, true)).toBe(level);
    expect(quickView('reader', level, false)).toBe('still');
  }
  expect(quickView('reader', 'reader', true)).toBe('still');
});
it('retries only one step, respecting current animation policy', () => {
  expect(retryView('image', true)).toBe('still');
  expect(retryView('video', false)).toBe('still');
  expect(retryView('video', true)).toBe('film');
});
