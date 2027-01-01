import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { saveTicket, resumeTicket, forgetTicket } from '../pendingTicket';
const ticket = { id: 'eb9cf534-8a07-4f8b-ab19-bc3bc5fa4958', round: 4 };
let value: string | null;
beforeEach(() => {
  value = null;
  vi.stubGlobal('sessionStorage', {
    getItem: () => value,
    setItem: (_: string, v: string) => {
      value = v;
    },
    removeItem: () => {
      value = null;
    },
  });
  vi.useFakeTimers();
  vi.setSystemTime(500000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('keeps only a scoped opaque lookup for the last unconfirmed message', () => {
  const draft = { ...ticket, text: 'not stored', role: 'hr' };
  saveTicket('desk', draft);
  expect(JSON.parse(value!)).toEqual({ ...ticket, room: 'desk', at: Date.now() });
  expect(resumeTicket('desk', 4)).toEqual(ticket);
  forgetTicket('another');
  expect(resumeTicket('desk', 4)).toEqual(ticket);
  forgetTicket('desk');
  expect(value).toBeNull();
});
it.each([
  ['room', 4, 0],
  ['desk', 5, 0],
  ['desk', 4, 600000],
  ['desk', 4, -1],
] as const)('expires on changed scope and clock %#', (room, round, time) => {
  saveTicket('desk', ticket);
  vi.setSystemTime(Date.now() + time);
  expect(resumeTicket(room, round)).toBeUndefined();
  expect(value).toBeNull();
});
it('never revives an invalid or legacy ID and tolerates storage failure', () => {
  saveTicket('desk', { ...ticket, id: 'fallback-id' });
  expect(value).toBeNull();
  for (const raw of [
    'null',
    '{',
    'x'.repeat(400),
    JSON.stringify({ ...ticket, room: 'desk', at: Date.now(), role: 'hr' }),
  ]) {
    value = raw;
    expect(resumeTicket('desk', 4)).toBeUndefined();
    expect(value).toBeNull();
  }
  vi.stubGlobal('sessionStorage', undefined);
  saveTicket('desk', ticket);
  forgetTicket('desk');
  expect(resumeTicket('desk', 4)).toBeUndefined();
});
