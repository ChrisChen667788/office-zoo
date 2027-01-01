import { it, expect } from 'vitest';
import { canSeek } from '../seek';
function ranges(...items: number[][]): TimeRanges {
  return { length: items.length, start: (i) => items[i][0], end: (i) => items[i][1] };
}
it.each([
  ranges(),
  ranges([0, 0]),
  ranges([0, 34]),
  ranges([0, 1], [36, 180]),
  ranges([0, NaN]),
  ranges([90, 0]),
])('preserves a requested cue beyond available bytes %#', (r) => {
  expect(canSeek(r, 35.9)).toBe(false);
  expect(canSeek(r, 0)).toBe(true);
});
it('checks each range, and does not assume the last range covers every cue', () => {
  const r = ranges([0, 1], [34, 39], [90, 180]);
  for (const cue of [0, 1, 34, 35.9, 39, 90, 179.95]) expect(canSeek(r, cue)).toBe(true);
  for (const cue of [-1, 2, 32, 40, 181, NaN]) expect(canSeek(r, cue)).toBe(false);
});
it('survives a source change between calls', () =>
  expect(
    canSeek(
      {
        ...ranges([0, 180]),
        end: () => {
          throw Error();
        },
      },
      1,
    ),
  ).toBe(false));
