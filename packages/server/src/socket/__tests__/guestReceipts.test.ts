import { expect, it, vi } from 'vitest';
import { deliverGuest } from '../guestReceipts';

it.each(['before', 'no-ack', 'late-ack'])('keeps a single action when interrupted at %s', (phase) => {
  for (let trial = 0; trial < 50; trial++) {
    const engine = {},
      send = vi.fn(() => ({ accepted: true })),
      id = 'guest_' + trial;
    const submit = () => deliverGuest(engine, 1, 'hr', id, '我只看到时间。', send);
    if (phase !== 'before') submit();
    expect(submit()).toEqual({ accepted: true });
    if (phase === 'late-ack') expect(submit().accepted).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  }
});
it('never carries the receipt into a different game, accepts a deliberate repeat and rejects a collision', () => {
  const engine = {},
    send = vi.fn(() => ({ accepted: true }));
  deliverGuest(engine, 1, 'hr', 'a', 'first', send);
  expect(deliverGuest(engine, 1, 'union', 'a', 'first', send).accepted).toBe(false);
  expect(deliverGuest(engine, 1, 'hr', 'a', 'edited', send).accepted).toBe(false);
  expect(deliverGuest({}, 1, 'hr', 'a', 'first', send).accepted).toBe(true);
  expect(deliverGuest(engine, 1, 'hr', 'b', 'first', send).accepted).toBe(true);
  expect(deliverGuest(engine, 2, 'hr', 'c', 'first', send).accepted).toBe(true);
  expect(deliverGuest(engine, 1, 'hr', 'a', 'first', send).accepted).toBe(false);
  expect(send).toHaveBeenCalledTimes(4);
});
it('does not record a failed submission, accepts old clients and rejects malformed receipts', () => {
  const engine = {},
    send = vi.fn(() => ({ accepted: true })).mockReturnValueOnce({ accepted: false });
  const tryId = (id?: string) => deliverGuest(engine, 1, 'hr', id, 'test', send).accepted;
  expect([tryId(''), tryId('abc'), tryId('abc'), tryId('abc'), tryId(), tryId()]).toEqual([
    false,
    false,
    true,
    true,
    true,
    true,
  ]);
  expect(send).toHaveBeenCalledTimes(4);
});
