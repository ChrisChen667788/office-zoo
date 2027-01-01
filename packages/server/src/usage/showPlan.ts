import { z } from 'zod';
import { forecast } from './forecast';
import type { Snapshot } from './ledger';

const cue = z.union([
  z.object({ existing: z.literal(true) }).strict(),
  z
    .object({
      model: z.enum(['speech-2.8-hd', 'speech-2.8-turbo', 'gpt-4o-mini-tts']),
      // An optional operator estimate in billed units. Never infer it from the script.
      billedEstimate: z.number().int().positive().max(1000000).optional(),
    })
    .strict(),
]);
const manifest = z
  .object({
    limit: z.number().int().min(0).max(1000),
    cues: z.array(cue).min(1).max(1000),
  })
  .strict();

// Read-only. A new cue is one attempt, even when two lines use the same model.
// Only the live reservation transaction can grant a call.
export function showPlan(raw: unknown, read: () => Snapshot) {
  const { limit, cues } = manifest.parse(raw);
  const fresh = cues.filter((c) => 'model' in c);
  const counts = {
    existing: cues.length - fresh.length,
    requested: fresh.length,
    showLimit: limit,
  };
  if (!fresh.length)
    return {
      ...counts,
      state: 'local',
      host: null,
      lines: [],
      estimateMicroCny: 0,
    };
  let data: Snapshot;
  let host: ReturnType<typeof forecast>;
  try {
    data = read();
    host = forecast(data, fresh.length);
  } catch {
    return {
      ...counts,
      state: 'unavailable',
      host: null,
      lines: [],
      estimateMicroCny: null,
    };
  }
  const window = data.windows[0];
  const lines = cues.flatMap((c, i) => {
    if ('existing' in c) return [];
    const p = window.plan.prices.find((price) => price.model === c.model);
    const current =
      p &&
      Number.isSafeInteger(data.at) &&
      data.at >= 0 &&
      data.at <= 8.64e15 &&
      p.date <= new Date(data.at).toISOString().slice(0, 10);
    const source = current && (p.source === 'speech' || p.source === 'subscription') ? p.source : 'unknown';
    return [
      {
        position: i + 1,
        model: c.model,
        source,
        effective: source === 'unknown' ? null : p?.date,
        billedEstimate: c.billedEstimate ?? null,
        estimateMicroCny:
          current && p.source === 'speech' && c.billedEstimate ? c.billedEstimate * p.character : null,
      },
    ];
  });
  // Return every blocking condition that the operator can fix, in cue order.
  const unpriced = lines.filter((l) => l.source === 'unknown').map((l) => l.position);
  const overLimit = Math.max(0, fresh.length - limit);
  const state =
    host.state !== 'fits' ? host.state : overLimit ? 'show_limit' : unpriced.length ? 'unpriced' : 'fits';
  const estimateMicroCny = lines.some((l) => l.estimateMicroCny === null)
    ? null
    : lines.reduce((sum, l) => sum + l.estimateMicroCny!, 0);
  return {
    ...counts,
    state,
    host,
    lines,
    overLimit,
    unpriced,
    estimateMicroCny,
  };
}
