import { expect, it } from 'vitest';
import { addEvent, receiptFile, checkResult, type EventRow } from '../connectionLog';
it('discards raw payloads, preserves relative order and bounds the file', () => {
  let rows: EventRow[] = [];
  for (let i = 0; i < 50; i++) rows = addEvent(rows, 'offline', 1000 * i, 'entry');
  expect(rows).toHaveLength(16);
  const raw = receiptFile(rows.map((r) => ({ ...r, room: 'secret', voice: 'private', text: 'draft' })));
  expect(raw).not.toMatch(/secret|private|draft/);
  expect(JSON.parse(raw).events[0]).toEqual({ step: 35, second: 34, state: 'offline', focus: 'entry' });
  expect(addEvent(rows, 'joined', -10, 'table').at(-1)?.second).toBe(49);
});
it.each([null, undefined, 'ok', 'private', { text: 'private' }, 1, false])(
  'rejects invalid reply %#',
  (value) => {
    expect(checkResult(value)).toBe('unavailable');
    expect(addEvent([], value as never, 0, 'entry')).toEqual([]);
  },
);
it.each(['received', 'expired', 'unknown', 'busy'])('accepts only known states %s', (value) =>
  expect(checkResult(value)).toBe(value),
);
