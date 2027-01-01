import { createHash } from 'node:crypto';
import { HUMAN_SPEECH_MAX_LEN, type HumanRoleId } from '@furball/shared';

type Desk = { round: number; sent: Map<string, string> };
// No socket identifiers, room names or raw dialogue. Lifetime is one round
// of one live game. Capacity is bounded by the engine's per-role speech cap.
const desks = new WeakMap<object, Desk>();
export function deliverGuest(
  engine: object,
  round: number,
  role: HumanRoleId,
  id: string | undefined,
  text: string,
  send: () => { accepted: boolean; reason?: string },
) {
  if (id === undefined) return send(); // pre-receipt clients
  if (!/^[a-zA-Z0-9_-]{1,72}$/.test(id)) return { accepted: false, reason: 'invalid_receipt' };
  let desk = desks.get(engine);
  if (desk && desk.round > round) return { accepted: false, reason: 'stale_turn' };
  if (!desk || desk.round !== round) {
    desk = { round, sent: new Map() };
    desks.set(engine, desk);
  }
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([role, text.trim().slice(0, HUMAN_SPEECH_MAX_LEN)]))
    .digest('hex');
  const old = desk.sent.get(id);
  if (old !== undefined)
    return old === fingerprint ? { accepted: true } : { accepted: false, reason: 'receipt_conflict' };
  const ack = send();
  if (ack.accepted) desk.sent.set(id, fingerprint);
  return ack;
}

// The UUID is a one-round lookup capability, never a message or a seat grant.
// Absence is not proof of rejection (late delivery / rotated desk).
export function checkGuestReceipt(engine: object, round: number, id: unknown, sentRound: unknown) {
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id) ||
    !Number.isSafeInteger(sentRound)
  )
    return 'unknown';
  if (round !== sentRound) return 'expired';
  const desk = desks.get(engine);
  return desk?.round === round && desk.sent.has(id) ? 'received' : 'unknown';
}
