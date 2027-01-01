import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { checkActorDraft } from './actorCheck';

const token = z.string().uuid();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const reviewer = z.string().regex(/^[a-zA-Z0-9_-]{3,32}$/);
const verdict = z.enum(['ok', 'wrong-actor', 'unsupported', 'privacy', 'uncertain']);
const mark = z.object({ line: z.number().int().positive().max(200), decision: verdict }).strict();
const form = z
  .object({
    version: z.literal(1),
    digest: hash,
    seat: token,
    reviewer,
    marks: z.array(mark).min(1).max(200),
  })
  .strict();
const batch = z.object({ version: z.literal(1), digest: hash, seats: z.tuple([token, token]) }).strict();

// Keep dialogue in the already-authorized source. Return only line numbers
// and independent blank forms, never the other seat or its previous marks.
export function actorForms(draft: unknown) {
  const { digest, lines, problems } = checkActorDraft(draft);
  if (problems.length) throw Error('Correct the draft first');
  const seats = [randomUUID(), randomUUID()];
  return {
    owner: { version: 1, digest, seats },
    forms: seats.map((seat) => ({
      version: 1,
      digest,
      seat,
      reviewer: '',
      marks: Array.from({ length: lines }, (_, i) => ({ line: i + 1, decision: null })),
    })),
  };
}
export function compareActors(draft: unknown, owner: unknown, a: unknown, b: unknown, approval?: unknown) {
  const check = checkActorDraft(draft, approval);
  const manifest = batch.parse(owner);
  if (manifest.digest !== check.digest || new Set(manifest.seats).size !== 2)
    throw Error('Stale or mixed draft');
  const sheets = [form.parse(a), form.parse(b)];
  const ids = sheets.map((f) => f.reviewer.toLowerCase());
  if (ids[0] === ids[1] || sheets[0].seat === sheets[1].seat) throw Error('Duplicate review');
  const marks = sheets.map((f) => {
    if (f.digest !== manifest.digest || !manifest.seats.includes(f.seat)) throw Error('Wrong batch');
    const byLine = new Map(f.marks.map((m) => [m.line, m.decision]));
    if (
      byLine.size !== check.lines ||
      f.marks.length !== check.lines ||
      f.marks.some((m) => m.line > check.lines)
    )
      throw Error('Incomplete review');
    return byLine;
  });
  const disputes: number[] = [],
    correct: number[] = [],
    privacy: number[] = [],
    uncertain: number[] = [];
  for (let n = 1; n <= check.lines; n++) {
    const left = marks[0].get(n)!,
      right = marks[1].get(n)!;
    if (left !== right) disputes.push(n);
    if (left === 'privacy' || right === 'privacy') privacy.push(n);
    if (left === 'uncertain' || right === 'uncertain') uncertain.push(n);
    if (left === right && ['wrong-actor', 'unsupported'].includes(left)) correct.push(n);
  }
  const review = privacy.length
    ? 'stop'
    : check.problems.length || correct.length
      ? 'correct'
      : disputes.length || uncertain.length
        ? 'resolve'
        : check.review;
  return { ...check, review, disputes, correct, privacy, uncertain };
}
