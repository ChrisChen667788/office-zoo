import { expect, it } from 'vitest';
import { addEvent, parseTrace, receiptFile, traceStats, type EventRow } from '../connectionLog';
const row: EventRow = { step: 1, state: 'restored', second: 0, focus: 'table' };
function raw(...events: unknown[]) {
  return JSON.stringify({ format: 'oz-guest-1', events });
}
it('ignores a duplicate recovery snapshot, never a second explicit query', () => {
  const rows = addEvent([row], 'restored', 230, 'table');
  expect(rows).toHaveLength(1);
  const twice = addEvent(addEvent(rows, 'check', 1000, 'action'), 'check', 7500, 'action');
  expect(parseTrace(receiptFile(twice))).toEqual(twice);
  expect(traceStats(twice)).toEqual({ sends: 0, checks: 2, seconds: 7, partial: true });
});
it('keeps old exports readable without attributing the same room to them', () => {
  const rows = [row, { ...row, step: 2 }];
  expect(parseTrace(raw(...rows))).toEqual(rows);
  expect(traceStats([{ ...row, state: 'unsent' }]).sends).toBe(0);
  expect(
    traceStats([
      { ...row, state: 'sent' },
      { ...row, step: 2, state: 'retry' },
    ]).sends,
  ).toBe(2);
});
it('bounds records and rejects untrusted text, labels, extra fields and future formats', () => {
  for (const data of [
    '',
    'oops',
    raw(),
    raw(row) + ' '.repeat(8192),
    raw(row).replace('guest-1', 'guest-2'),
    raw(null),
    raw([...Array(20)]),
    raw(...Array.from({ length: 17 }, (_, i) => ({ ...row, step: i + 1 }))),
    JSON.stringify({ format: 'oz-guest-1', events: [row], room: 'demo' }),
  ])
    expect(parseTrace(data)).toBeNull();
  for (const invalid of [
    { step: -1 },
    { second: 1.5 },
    { second: 86401 },
    { state: 'bad' },
    { focus: 'private' },
    { text: 'private' },
    { url: 'audio' },
    { receipt: 'demo' },
    { user: 'demo' },
  ]) {
    expect(parseTrace(raw({ ...row, ...invalid }))).toBeNull();
  }
});
it('rejects gaps, reordering, and non-monotonic clocks without discarding the source', () => {
  for (const next of [{ step: 3 }, { step: 1 }, { step: 2, second: 0 }])
    expect(parseTrace(raw({ ...row, second: 1 }, { ...row, ...next }))).toBeNull();
  const sample = Array.from({ length: 16 }, (_, i) => ({ ...row, step: i + 101, second: i + 80 }));
  expect(traceStats(parseTrace(raw(...sample))!)).toMatchObject({ partial: true, seconds: 15 });
});
