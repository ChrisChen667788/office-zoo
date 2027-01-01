import { z } from 'zod';
import { sequence } from './listening';
const counter = z.number().int().min(0).max(99999);
const ms = z.number().int().min(0).max(189000);
const take = z
  .object({
    clip: z.enum(['set', 'mix']),
    playedMs: ms,
    atEnd: z.boolean(),
    coverage90: z.boolean(),
    validStart: z.boolean(),
    exitWishMs: ms.nullable(),
    stoppedAtMs: ms.nullable(),
    recall: z.enum(['pending', 'said', 'none', 'skip']),
    pauses: counter,
    backgrounds: counter,
    errors: counter,
  })
  .strict();
const internal = z
  .object({
    version: z.literal('e1.1'),
    mode: z.literal('unverified'),
    slot: z.number().int().min(1).max(24),
    durationMs: ms.min(171000),
    state: z.enum(['recorded', 'interrupted']),
    preference: z.enum(['set', 'mix', 'tie']).nullable(),
    takes: z.array(take).min(1).max(2),
  })
  .strict()
  .refine((x) => {
    const order = sequence(x.slot);
    if ((x.preference === null) !== (x.state === 'interrupted')) return false;
    if (x.state === 'recorded' && x.takes.length !== 2) return false;
    return x.takes.every((t, i) => {
      if (
        t.clip !== order[i] ||
        t.playedMs > x.durationMs ||
        (t.exitWishMs ?? 0) > x.durationMs ||
        (t.stoppedAtMs ?? 0) > x.durationMs
      )
        return false;
      // The player measures in seconds and exports rounded ms. Preserve the boundary uncertainty.
      if ((t.playedMs < 3000 && t.validStart) || (t.playedMs > 3000 && !t.validStart)) return false;
      if (t.coverage90 && (!t.atEnd || t.playedMs + 1 < 0.9 * x.durationMs)) return false;
      if (t.atEnd && t.playedMs > 0.9 * x.durationMs + 1 && !t.coverage90) return false;
      if ((t.stoppedAtMs !== null || !t.coverage90) && t.recall !== 'pending') return false;
      if (
        (x.state === 'recorded' || i < x.takes.length - 1) &&
        (!t.coverage90 || t.recall === 'pending' || !t.validStart)
      )
        return false;
      return true;
    });
  });
// Integrity checks only. The file cannot establish listener identity, rights, source audio,
// silence quality or whether a spoken recollection identifies an actual punchline.
export function inspectListening(files: unknown[]) {
  if (!files.length || files.length > 24) throw Error('Expected 1–24 local session records');
  const rows = files.map((f) => internal.parse(f));
  const seen = new Set(rows.map((r) => r.slot));
  if (seen.size !== rows.length) throw Error('Repeated session slot');
  if (new Set(rows.map((r) => r.durationMs)).size !== 1) throw Error('Mixed runtimes');
  const missing = Array.from({ length: 24 }, (_, i) => i + 1).filter((i) => !seen.has(i));
  const completed = rows.filter((r) => r.state === 'recorded');
  const interrupted = rows
    .filter((r) => r.state === 'interrupted')
    .map((r) => r.slot)
    .sort((a, b) => a - b);
  const followUp = rows
    .filter((r) => r.takes.some((t) => t.errors || t.backgrounds))
    .map((r) => r.slot)
    .sort((a, b) => a - b);
  return {
    status: missing.length || interrupted.length ? 'incomplete' : 'manual-review',
    missing,
    interrupted,
    followUp,
    finished: completed.length,
    firstSet: completed.filter((r) => r.takes[0].clip === 'set').length,
    firstMix: completed.filter((r) => r.takes[0].clip === 'mix').length,
    preference: {
      set: completed.filter((r) => r.preference === 'set').length,
      mix: completed.filter((r) => r.preference === 'mix').length,
      tie: completed.filter((r) => r.preference === 'tie').length,
    },
    setRecallToListenFor: completed
      .filter((r) => r.takes.find((t) => t.clip === 'set')?.recall === 'said')
      .map((r) => r.slot)
      .sort((a, b) => a - b),
    specificRecallVerified: null,
    eligibleForRelease: false,
  };
}
