// A single lookup per tab. No message, player, role, seat access, localStorage or cookie.
export type Ticket = { id: string; round: number };
const key = 'oz:check-last:v1';
const lifetime = 10 * 60 * 1000;
const opaque = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function valid(room: unknown, ticket: Ticket) {
  return (
    typeof room === 'string' &&
    /^[\w-]{1,100}$/.test(room) &&
    typeof ticket?.id === 'string' &&
    opaque.test(ticket.id) &&
    Number.isSafeInteger(ticket.round) &&
    ticket.round > 0
  );
}
export function saveTicket(room: string | undefined, ticket: Ticket) {
  try {
    sessionStorage.removeItem(key);
    if (valid(room, ticket))
      sessionStorage.setItem(
        key,
        JSON.stringify({ room, id: ticket.id, round: ticket.round, at: Date.now() }),
      );
  } catch {
    /* storage is optional, in-memory delivery still works */
  }
}
export function forgetTicket(room: string | undefined) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw && JSON.parse(raw)?.room === room) sessionStorage.removeItem(key);
  } catch {
    /* storage may be denied */
  }
}
export function resumeTicket(room: string, round: number): Ticket | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const data = raw.length <= 320 ? JSON.parse(raw) : null;
    const age = Date.now() - data?.at;
    if (
      valid(data?.room, data) &&
      Object.keys(data).length === 4 &&
      Number.isSafeInteger(data.at) &&
      age >= 0 &&
      age < lifetime &&
      room === data.room &&
      round === data.round
    )
      return { id: data.id, round };
  } catch {
    /* discard broken state without blocking entry */
  }
  try {
    sessionStorage.removeItem(key);
  } catch {}
}
