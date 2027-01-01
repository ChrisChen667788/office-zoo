/** Classic share export. Never interpolate input into a shell, path, filter or URL. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const exec = promisify(execFile);
export const MAX_INPUT_BYTES = 50 * 1024 * 1024;
const MAX_OUTPUT = 64 * 1024 * 1024;
const MAX_JOBS = 2;
let active = 0;
let probe: Promise<boolean> | undefined;
export async function isFfmpegAvailable() {
  if (process.env.OFFICE_ZOO_DISABLE_TRANSCODE === '1') return false;
  return (probe ??= exec('ffmpeg', ['-hide_banner', '-encoders'], { timeout: 4000 }).then(
    ({ stdout }) => /\blibx264\b/.test(stdout) && /\baac\b/.test(stdout),
    () => false,
  ));
}

export function videoContainer(b: Buffer) {
  if (
    b.length >= 12 &&
    b.readUInt32BE(0) === 0x1a45dfa3 &&
    b.subarray(0, Math.min(256, b.length)).includes('webm')
  )
    return 'matroska';
  if (
    b.length >= 12 &&
    b.toString('ascii', 4, 8) === 'ftyp' &&
    /^(isom|iso[2-9]|mp4[12]|avc1|M4V |qt  )$/.test(b.toString('ascii', 8, 12))
  )
    return 'mov';
  return null;
}

export interface TranscodeResult {
  ok: true;
  buffer: Buffer;
  mimeType: 'video/mp4';
}
export interface TranscodeError {
  ok: false;
  reason:
    'no-ffmpeg' | 'too-large' | 'ffmpeg-failed' | 'timeout' | 'busy' | 'cancelled' | 'unsupported';
  message: string;
}
function error(reason: TranscodeError['reason'], message: string): TranscodeError {
  return { ok: false, reason, message };
}
const cancelled = () => error('cancelled', 'Conversion cancelled');

// MediaRecorder WebM streams often omit container duration. Measure video
// packets, not the late audio track. Bound the scan and avoid decoding frames.
// FFmpeg -shortest with an endless apad can flush extra padded AAC packets.
export function stageSpan(packetList: string): number | null {
  let start = Infinity;
  let last = -Infinity;
  let previous = -Infinity;
  let tail = 0;
  for (const raw of packetList.split('\n')) {
    if (!raw.trim()) continue;
    const [pts, duration] = raw.split(',');
    if (!/^-?\d+([.]\d+)?$/.test(pts)) return null;
    const t = Number(pts);
    start = Math.min(start, t);
    if (t > last) {
      previous = last;
      last = t;
      tail = Number(duration);
    } else if (t < last) previous = Math.max(previous, t);
  }
  if (!Number.isFinite(start)) return null;
  if (!Number.isFinite(tail) || tail <= 0) tail = last - previous;
  const span = last - start + tail;
  return Number.isFinite(span) && span > 0 && span <= 86400 ? span : null;
}

async function stageLength(file: string, signal?: AbortSignal) {
  const { stdout } = await exec(
    'ffprobe',
    [
      '-v',
      'error',
      '-protocol_whitelist',
      'file',
      '-f',
      'matroska',
      '-select_streams',
      'v:0',
      '-show_packets',
      '-show_entries',
      'packet=pts_time,duration_time',
      '-of',
      'csv=p=0',
      '-i',
      file,
    ],
    { timeout: 5000, killSignal: 'SIGKILL', maxBuffer: 4 * 1024 * 1024, signal },
  );
  return stageSpan(stdout);
}

export async function transcodeToMp4(
  inputBytes: Buffer,
  signal?: AbortSignal,
  stageRecording = false,
): Promise<TranscodeResult | TranscodeError> {
  if (signal?.aborted) return cancelled();
  if (inputBytes.length > MAX_INPUT_BYTES) return error('too-large', 'Input exceeds 50 MiB');
  const format = videoContainer(inputBytes);
  if (!format) return error('unsupported', 'Expected a WebM or MP4 video');
  if (active >= MAX_JOBS) return error('busy', 'Conversion busy. Please try again shortly.');
  active++;
  let dir: string | undefined;
  try {
    if (!(await isFfmpegAvailable())) return error('no-ffmpeg', 'The MP4 encoder is unavailable');
    if (signal?.aborted) return cancelled();
    dir = await mkdtemp(join(tmpdir(), 'office-zoo-export-'));
    const input = join(dir, 'source'),
      output = join(dir, 'clip.mp4');
    await writeFile(input, inputBytes, { mode: 0o600, flag: 'wx', signal });
    const stage = stageRecording && format === 'matroska';
    let span: number | null = null;
    if (stage) {
      try {
        span = await stageLength(input, signal);
      } catch (e) {
        if (signal?.aborted) return cancelled();
        if ((e as NodeJS.ErrnoException).code === 'ENOENT')
          return error('no-ffmpeg', 'Stage export requires ffprobe');
      }
      if (!span) return error('ffmpeg-failed', 'Cannot verify stage timing');
    }
    // Ordinary MP4 needs seekable output for the second pass. Never use -an:
    // keep one optional audio stream, but do not fabricate sound for silent cards.
    const args = [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-n',
      '-protocol_whitelist',
      'file',
      '-threads',
      '2',
      '-max_pixels',
      '8388608',
      '-f',
      format,
      ...(format === 'mov' ? ['-enable_drefs', '0', '-use_absolute_path', '0'] : []),
      '-i',
      input,
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      '-sn',
      '-dn',
      '-vf',
      (stage ? 'setpts=PTS-STARTPTS,' : '') + 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-c:v',
      'libx264',
      '-profile:v',
      'baseline',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-threads',
      '2',
      // Stage audio already includes the intro. Some browsers timestamp the
      // first packet late under load. Start at zero, preserve gaps within
      // the stream and extend silence to the end of the picture, if needed.
      ...(span
        ? [
            '-af',
            'asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0:min_hard_comp=0.03,' +
              'apad,atrim=end=' +
              span.toFixed(6),
          ]
        : []),
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-fs',
      String(MAX_OUTPUT),
      '-f',
      'mp4',
      output,
    ];
    // Wait for close, even on abort, before removing the temporary directory.
    const state = await new Promise<'ok' | 'failed' | 'timeout' | 'cancelled'>((resolve) => {
      let why: 'timeout' | 'cancelled' | undefined;
      const child = execFile('ffmpeg', args, { maxBuffer: 65536, killSignal: 'SIGKILL' }, (e) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        resolve(why ?? (e ? 'failed' : 'ok'));
      });
      function stop(reason: 'timeout' | 'cancelled') {
        why ??= reason;
        child.kill('SIGKILL');
      }
      const abort = () => stop('cancelled');
      const timer = setTimeout(() => stop('timeout'), 60000);
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) abort();
    });
    if (signal?.aborted || state === 'cancelled') return cancelled();
    if (state === 'timeout') return error('timeout', 'Conversion exceeded 60 seconds');
    if (state !== 'ok') return error('ffmpeg-failed', 'Video could not be decoded or encoded');
    const size = (await stat(output)).size;
    if (size >= MAX_OUTPUT) return error('too-large', 'Output exceeded 64 MiB');
    if (!size) return error('ffmpeg-failed', 'Empty video');
    const buffer = await readFile(output, { signal });
    return { ok: true, buffer, mimeType: 'video/mp4' };
  } catch {
    return signal?.aborted ? cancelled() : error('ffmpeg-failed', 'Could not create the video');
  } finally {
    if (dir)
      await rm(dir, { recursive: true, force: true, maxRetries: 2 }).catch(() =>
        console.warn('[share] temporary export cleanup failed'),
      );
    active--;
  }
}
