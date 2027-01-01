import { z } from 'zod';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
export { inspectContacts } from './inspectContacts';
import { readAsset, type Asset } from './stageApproval';
import { inserts, captions } from '../../../client/src/first-show/performance';

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
export function timestamps(bytes: Buffer) {
  const proc = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-protocol_whitelist',
      'pipe',
      '-select_streams',
      'v:0',
      '-show_entries',
      'frame=best_effort_timestamp_time',
      '-of',
      'json',
      '-i',
      'pipe:0',
    ],
    { input: bytes, timeout: 10000, maxBuffer: 512000 },
  );
  if (proc.error || proc.status !== 0 || proc.stderr.length) throw Error('probe');
  const frames = z
    .object({
      frames: z
        .array(
          z.object({
            best_effort_timestamp_time: z.string().regex(/^\d+\.\d+$/),
          }),
        )
        .min(2)
        .max(512),
    })
    .parse(JSON.parse(proc.stdout.toString())).frames;
  return frames.map((x) => Math.round(+x.best_effort_timestamp_time * 1e6));
}
export function contactSheet(load = readAsset, probe = timestamps) {
  const voice = sha(load('show.mp3'));
  const clips = inserts.map(({ name, start, end }) => {
    const bytes = load((name + '.mp4') as Asset);
    const relative = probe(bytes);
    const origin = Math.round(start * 1e6);
    const until = Math.round(end * 1e6);
    // The four current cuts stop just before EOF. Never guess frame times
    // from the text, container rate, or a neighbouring scene.
    if (
      relative.length !== 96 ||
      relative[0] !== 0 ||
      relative.some(
        (us, i) =>
          !Number.isSafeInteger(us) ||
          us < 0 ||
          (i > 0 && us <= relative[i - 1]) ||
          origin + us >= until,
      )
    )
      throw Error('pts');
    return { name, video: sha(bytes), until, framesUs: relative.map((t) => origin + t) };
  });
  const beats = captions.map((cue, i) => ({
    beat: i + 1,
    line: cue.index + 1,
    from: Math.round(cue.at * 1e6),
    until: Math.round(cue.end * 1e6),
  }));
  const binding = sha(JSON.stringify([voice, clips, beats, captions.map((c) => c.text)]));
  return { format: 'oz-contacts-1', binding, language: 'zh-CN', clips, beats };
}
