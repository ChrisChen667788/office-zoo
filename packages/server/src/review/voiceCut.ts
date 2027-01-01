import { createHash } from 'node:crypto';
import { z } from 'zod';
import { publicReading } from '@furball/shared';

const sha = z.string().regex(/^[0-9a-f]{64}$/);
const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const line = z
  .object({
    id,
    track: z.enum(['dialogue', 'thought', 'direction', 'narration']),
    inFrame: z.number().int().nonnegative(),
    outFrame: z.number().int().positive(),
    text: sha,
    revision: z.number().int().positive(),
    pronunciation: sha,
  })
  .strict();
const spec = z
  .object({
    format: z.literal('oz-recut-1'),
    master: sha,
    episode: z.enum(['meeting-light', 'last-shuttle']),
    actor: id,
    voice: id,
    lines: z.array(line).min(1).max(256),
  })
  .strict();
const grant = z
  .object({
    source: sha,
    voice: id,
    actor: id,
    status: z.enum(['approved', 'revoked']),
    expires: z.string().datetime(),
    edits: z
      .array(z.object({ id, binding: sha, take: sha }).strict())
      .min(1)
      .max(48),
  })
  .strict();
export const digest = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
function requireCut(ok: unknown, code: string): asserts ok {
  if (!ok) throw Error(code);
}
// Strict, fixed-header PCM avoids seeking through metadata or encoder priming.
// Frame coordinates are relative to the PCM payload, end exclusive.
export function readPcm(bytes: Buffer, limit = 40 * 1024 * 1024) {
  requireCut(bytes.length > 44 && bytes.length <= limit, 'wav-size');
  const h = bytes.subarray(0, 44);
  const channels = h.readUInt16LE(22),
    rate = h.readUInt32LE(24),
    stride = channels * 2;
  requireCut(
    h.toString('latin1', 0, 4) === 'RIFF' &&
      h.toString('latin1', 8, 16) === 'WAVEfmt ' &&
      h.toString('latin1', 36, 40) === 'data' &&
      h.readUInt32LE(4) === bytes.length - 8 &&
      h.readUInt32LE(16) === 16 &&
      h.readUInt16LE(20) === 1 &&
      [1, 2].includes(channels) &&
      rate >= 8000 &&
      rate <= 48000 &&
      h.readUInt32LE(28) === stride * rate &&
      h.readUInt16LE(32) === stride &&
      h.readUInt16LE(34) === 16 &&
      h.readUInt32LE(40) === bytes.length - 44 &&
      (bytes.length - 44) % stride === 0,
    'wav-format',
  );
  return { pcm: bytes.subarray(44), rate, channels, stride };
}
export function prepareCut(raw: unknown, master: Buffer) {
  const book = spec.parse(raw);
  requireCut(book.master === digest(master), 'master-changed');
  requireCut(publicReading(book.episode, 'library').actorId === book.actor, 'casting');
  const src = readPcm(master);
  let end = 0;
  const seen = new Set<string>();
  const lines = book.lines.map((row) => {
    const { id, inFrame: a, outFrame: b } = row;
    requireCut(!seen.has(id) && a >= end && a < b && b <= src.pcm.length / src.stride, 'line-bounds');
    seen.add(id);
    end = b;
    const original = digest(src.pcm.subarray(a * src.stride, b * src.stride));
    const binding =
      row.track === 'dialogue'
        ? digest(
            JSON.stringify(['oz-line-1', book.episode, book.actor, book.voice, book.master, row, original]),
          )
        : null;
    return { id, original, binding, frames: b - a };
  });
  const index = {
    source: book.master,
    actor: book.actor,
    voice: book.voice,
    rate: src.rate,
    channels: src.channels,
    lines: lines.map((l) => ({ ...l })),
  };
  function render(approval: unknown, load: (key: string) => Buffer, now = Date.now()) {
    const rights = grant.parse(approval);
    requireCut(
      rights.status === 'approved' &&
        rights.actor === book.actor &&
        rights.voice === book.voice &&
        rights.source === book.master &&
        Date.parse(rights.expires) > now,
      'rights',
    );
    requireCut(book.master === digest(master), 'master-changed');
    const planned = new Set<string>();
    for (const item of rights.edits) {
      requireCut(
        !planned.has(item.id) && lines.find((l) => l.id === item.id)?.binding === item.binding,
        'line-changed',
      );
      planned.add(item.id);
    }
    const output = Buffer.from(master);
    const result = lines.map((l, i) => {
      const edit = rights.edits.find((x) => x.id === l.id);
      const start = 44 + book.lines[i].inFrame * src.stride,
        stop = start + l.frames * src.stride;
      if (edit) {
        const file = load(l.id);
        requireCut(digest(file) === edit.take, 'take-changed');
        const t = readPcm(file);
        requireCut(
          t.rate === src.rate && t.channels === src.channels && t.pcm.length === stop - start,
          'take-length',
        );
        requireCut(
          t.pcm.some((sample) => sample !== 0),
          'take-silent',
        );
        requireCut(digest(t.pcm) !== l.original, 'take-identical');
        t.pcm.copy(output, start);
      }
      return { id: l.id, changed: !!edit, original: l.original, after: digest(output.subarray(start, stop)) };
    });
    return { output, report: { source: book.master, copy: digest(output), lines: result } };
  }
  // A/B comparison is generated only from the same validated render. Limit
  // handles to 240ms and never include audio inside adjacent annotated lines.
  function compare(approval: unknown, load: (key: string) => Buffer, now = Date.now()) {
    const { output, report } = render(approval, load, now);
    const pad = Math.floor(src.rate * 0.24);
    const total = src.pcm.length / src.stride;
    const clips = report.lines.flatMap((row, i) => {
      if (!row.changed) return [];
      const target = book.lines[i];
      const from = Math.max(book.lines[i - 1]?.outFrame ?? 0, target.inFrame - pad);
      const to = Math.min(book.lines[i + 1]?.inFrame ?? total, target.outFrame + pad);
      const extract = (data: Buffer) => {
        const wav = Buffer.concat([
          data.subarray(0, 44),
          data.subarray(44 + from * src.stride, 44 + to * src.stride),
        ]);
        wav.writeUInt32LE(wav.length - 8, 4);
        wav.writeUInt32LE(wav.length - 44, 40);
        return wav;
      };
      const before = extract(master);
      const after = extract(output);
      return [
        {
          before,
          after,
          cue: {
            id: row.id,
            revision: target.revision,
            inFrame: target.inFrame,
            outFrame: target.outFrame,
            offset: target.inFrame - from,
            frames: to - from,
            rate: src.rate,
            channels: src.channels,
            before: digest(before),
            after: digest(after),
          },
        },
      ];
    });
    return { clips, report };
  }
  return { index, render, compare };
}
