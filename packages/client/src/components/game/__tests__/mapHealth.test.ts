import { it, expect } from 'vitest';
import { mapMeter, preview, type RecordEntry } from '../mapHealth';
const base: RecordEntry = { at: 90, code: 'context-lost', tier: 'light', reading: { count: 10, p95ms: 47 } };
it('does not infer health from one paint or a short sample', () => {
  const m = mapMeter();
  m.painted(1);
  m.painted(400);
  expect(m.snapshot(400)).toEqual({ count: 1, p95ms: null });
  m.gap();
  m.painted(4700);
  expect(m.snapshot(4750).count).toBe(1);
  expect(m.snapshot(5500).count).toBe(0);
});
it('uses nearest rank and bounds the buffer', () => {
  const m = mapMeter();
  for (let i = 0; i <= 19; i++) m.painted(i * 16);
  m.painted(1400);
  expect(m.snapshot(1400)).toEqual({ count: 20, p95ms: 16 });
  for (let i = 0; i < 500; i++) m.painted(1500 + i);
  expect(m.snapshot(2000)).toEqual({ count: 240, p95ms: 1 });
});
it('never serializes a speech, identifier, timestamp or extra device field', () => {
  const dirty = { ...base, room: 'SECRET', raw: 'SECRET', reading: { ...base.reading, player: 'SECRET' } };
  expect(JSON.parse(preview(dirty, 100)!)).toEqual({
    schema: 1,
    source: 'classic-2d',
    tier: 'light',
    code: 'context-lost',
    count: 10,
    p95ms: 47,
  });
});
it('refuses expired or clock-reversed previews', () => {
  expect(preview(base, 60089)).toBeTruthy();
  expect(preview(base, 60090)).toBeNull();
  expect(preview(base, 89)).toBeNull();
});
it('rejects raw error strings and invalid counts', () => {
  expect(preview({ ...base, code: 'private message' } as unknown as RecordEntry, 90)).toBeNull();
  expect(preview({ ...base, reading: { count: Infinity, p95ms: null } }, 90)).toBeNull();
});
