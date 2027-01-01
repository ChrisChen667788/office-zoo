import { randomInt } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { digest, readPcm } from './voiceCut';
import { z } from 'zod';
const request = z
  .object({
    source: z.string().regex(/^[a-f0-9]{64}$/),
    startMs: z.number().int().nonnegative(),
    stopMs: z.number().int().positive(),
    gapStartMs: z.number().int().positive(),
    gapStopMs: z.number().int().positive(),
    ends: z.tuple([z.number().int(), z.number().int(), z.number().int()]),
  })
  .strict();
export type Meter = (bytes: Buffer) => { lu: number; peak: number };
export const meter: Meter = (bytes) => {
  const r = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-nostats',
      '-f',
      'wav',
      '-i',
      'pipe:0',
      '-af',
      'ebur128=peak=true',
      '-f',
      'null',
      '-',
    ],
    { input: bytes, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 },
  );
  const tail = r.stderr?.split('Summary:').at(-1) ?? '';
  const lu = Number(tail.match(/\bI:\s+(-?[\d.]+) LUFS/)?.[1]);
  const peak = Number(tail.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  if (r.status !== 0 || !tail.includes('Integrated loudness')) throw Error('meter');
  return { lu, peak };
};
export function timingTrial(master: Buffer, raw: unknown, measure: Meter = meter) {
  const p = request.parse(raw);
  if (digest(master) !== p.source) throw Error('source');
  const { pcm, stride, rate } = readPcm(master);
  const { startMs: a, stopMs: b, gapStartMs: c, gapStopMs: d, ends } = p;
  const at = (ms: number) => Math.round((ms * rate) / 1000) * stride;
  if (
    c - a < 300 ||
    b - d < 300 ||
    b - a > 20000 ||
    d - c < 50 ||
    d - c > 3000 ||
    at(b) > pcm.length ||
    ends[0] < 50 ||
    ends[2] > 3000 ||
    ends[1] - ends[0] < 100 ||
    ends[2] - ends[1] < 100
  )
    throw Error('range');
  if (!ends.includes(d - c)) throw Error('control');
  const gap = pcm.subarray(at(c), at(d));
  if (gap.some((v) => v !== 0)) throw Error('sound');
  const before = pcm.subarray(at(a), at(c)),
    after = pcm.subarray(at(d), at(b));
  if (!before.some(Boolean) || !after.some(Boolean)) throw Error('silence');
  const results = ends.map((pause) => {
    // Fractional frames at 44.1 kHz: preserve the exact sample span of the control.
    const length = pause === d - c ? gap.length : at(pause);
    const wav = Buffer.concat([master.subarray(0, 44), before, Buffer.alloc(length), after]);
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.writeUInt32LE(wav.length - 44, 40);
    const { lu, peak } = measure(wav);
    if (!Number.isFinite(lu) || !Number.isFinite(peak) || lu <= -70 || peak >= 0) throw Error('peak');
    return { pause, lu, peak, wav, hash: digest(wav) };
  });
  const levels = results.map((x) => x.lu);
  if (Math.max(...levels) - Math.min(...levels) > 2) throw Error('levels');
  for (let i = results.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [results[i], results[j]] = [results[j], results[i]];
  }
  return { source: p.source, inMs: a, outMs: b, results };
}
