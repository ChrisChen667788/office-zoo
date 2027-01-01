import { z } from 'zod';
import { digest, readPcm } from './voiceCut';

// Local edit-room interchange only. Never take the permissions from the source package.
const key = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const kinds = z.enum(['dialogue', 'ambience', 'props', 'music']);
const integer = z.number().int().nonnegative().max(600000);
const spec = z
  .object({
    format: z.literal('oz-edit-1'),
    episode: key,
    durationMs: integer.positive(),
    tracks: z
      .array(z.object({ kind: kinds, sha: z.string().regex(/^[a-f0-9]{64}$/) }).strict())
      .min(1)
      .max(4),
    cues: z
      .array(
        z
          .object({
            id: key,
            startMs: integer,
            endMs: integer,
            text: z
              .string()
              .trim()
              .min(1)
              .max(320)
              .refine((t) => !/[\x00-\x1f<>\u202a-\u202e]/.test(t)),
          })
          .strict(),
      )
      .min(1)
      .max(1200),
  })
  .strict();
const permit = z
  .object({
    scope: z.literal('local-review'),
    source: z.string(),
    expires: z.string().datetime(),
    status: z.literal('approved'),
    allowed: z.array(kinds).max(4),
    subtitles: z.literal(true),
  })
  .strict();
export const stemLimit = 116 * 1024 * 1024;
function clock(ms: number) {
  return (
    [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':') +
    ',' +
    String(ms % 1000).padStart(3, '0')
  );
}
export function planStems(raw: Buffer, rights: unknown, now = Date.now()) {
  const grant = permit.parse(rights);
  const source = digest(raw);
  if (grant.source !== source || Date.parse(grant.expires) <= now) throw Error('rights');
  const sheet = spec.parse(JSON.parse(raw.toString('utf8')));
  const { tracks, cues, episode, durationMs } = sheet;
  const roles = new Set(tracks.map((t) => t.kind));
  if (
    !roles.has('dialogue') ||
    roles.size !== tracks.length ||
    tracks.some((t) => !grant.allowed.includes(t.kind))
  )
    throw Error('track');
  let end = 0;
  const ids = new Set<string>();
  const text = cues
    .map(({ startMs, endMs, id, text }, i) => {
      if (ids.has(id) || startMs < end || startMs >= endMs || endMs > durationMs) throw Error('cue');
      end = endMs;
      ids.add(id);
      return [i + 1, clock(startMs) + ' --> ' + clock(endMs), text, ''].join('\n');
    })
    .join('\n');
  const binding = digest(JSON.stringify({ source, grant }));
  function inspect(index: number, data: Buffer) {
    const entry = tracks[index];
    if (!entry || digest(data) !== entry.sha) throw Error('audio');
    const { pcm, rate, channels, stride } = readPcm(data, stemLimit);
    const frames = pcm.length / stride;
    if (frames !== Math.round((durationMs * rate) / 1000)) throw Error('duration');
    const empty: number[] = [];
    for (let c = 0; c < channels; c++) {
      let i = c * 2;
      while (i < pcm.length && pcm.readInt16LE(i) === 0) i += stride;
      if (i >= pcm.length) empty.push(c + 1);
    }
    return { ...entry, rate, channels, frames, empty, startMs: 0, file: entry.kind + '.wav' };
  }
  function report(info: ReturnType<typeof inspect>[]) {
    if (
      info.length !== tracks.length ||
      info.some((t, i) => tracks[i].sha !== t.sha || tracks[i].kind !== t.kind)
    )
      throw Error('audio');
    return {
      format: 'oz-wav-srt-1',
      source,
      binding,
      episode,
      durationMs,
      scope: grant.scope,
      expires: grant.expires,
      subtitles: { file: 'captions.srt', sha: digest(text) },
      tracks: info,
      cues: cues.map(({ id, startMs, endMs }) => ({ id, startMs, endMs })),
    };
  }
  return { binding, text, tracks, inspect, report, expires: Date.parse(grant.expires) };
}
