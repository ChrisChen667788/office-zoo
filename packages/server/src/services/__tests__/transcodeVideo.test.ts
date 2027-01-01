import { execFileSync, spawnSync } from 'node:child_process';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isFfmpegAvailable, transcodeToMp4, videoContainer, stageSpan } from '../transcodeVideo';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'zoo-export-test-'));
  vi.stubEnv('TMPDIR', root);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});
it('rejects text, playlists, incomplete media, bad container labels and aborted work', async () => {
  for (const value of ['#EXTM3U', 'file://example', '1234ftyptext', ''])
    expect(videoContainer(Buffer.from(value))).toBeNull();
  expect(await transcodeToMp4(Buffer.from('#EXTM3U'))).toMatchObject({ reason: 'unsupported' });
  expect(await transcodeToMp4(Buffer.alloc(0), AbortSignal.abort())).toMatchObject({
    reason: 'cancelled',
  });
});
it('can disable conversion while leaving on-device exports available', async () => {
  vi.stubEnv('OFFICE_ZOO_DISABLE_TRANSCODE', '1');
  expect(await isFfmpegAvailable()).toBe(false);
  expect(await transcodeToMp4(Buffer.from('1234ftypisom'))).toMatchObject({ reason: 'no-ffmpeg' });
});
const toolchain = spawnSync('ffmpeg', ['-encoders'], { encoding: 'utf8' });
const local =
  toolchain.status === 0 &&
  ['libvpx', 'libopus', 'libx264', 'aac'].every((c) => toolchain.stdout.includes(c)) &&
  spawnSync('ffprobe', ['-version']).status === 0;
const source = (withAudio: boolean, delay = false) =>
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=192x320:r=24',
    ...(withAudio
      ? [
          ...(delay ? ['-itsoffset', '0.4'] : []),
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:sample_rate=48000',
          '-c:a',
          'libopus',
        ]
      : []),
    '-t',
    '1.2',
    '-threads',
    '1',
    '-c:v',
    'libvpx',
    '-f',
    'webm',
    'pipe:1',
  ]);
it.skipIf(!local)(
  'keeps AAC in faststart MP4 and preserves silence when no audio exists',
  async () => {
    for (const sound of [true, false]) {
      const result = await transcodeToMp4(source(sound));
      if (!result.ok) throw new Error(result.reason);
      expect(result.buffer.indexOf('moov')).toBeLessThan(result.buffer.indexOf('mdat'));
      const streams = JSON.parse(
        execFileSync(
          'ffprobe',
          ['-v', 'error', '-show_entries', 'stream=codec_name,duration', '-of', 'json', 'pipe:0'],
          { input: result.buffer, encoding: 'utf8' },
        ),
      ).streams;
      expect(streams.map((s: { codec_name: string }) => s.codec_name)).toEqual(
        sound ? ['h264', 'aac'] : ['h264'],
      );
      if (sound)
        expect(
          Math.abs(Number(streams[0].duration) - Number(streams[1].duration)),
        ).toBeLessThanOrEqual(0.25);
      expect((await transcodeToMp4(result.buffer)).ok).toBe(true);
    }
    expect(readdirSync(root)).toEqual([]);
  },
  20000,
);
it.skipIf(!local)(
  'bounds concurrent jobs, aborts, and cleans up on malformed media',
  async () => {
    const clip = source(true);
    const control = new AbortController();
    const a = transcodeToMp4(clip, control.signal),
      b = transcodeToMp4(clip);
    expect(await transcodeToMp4(clip)).toMatchObject({ reason: 'busy' });
    control.abort();
    expect(await a).toMatchObject({ reason: 'cancelled' });
    expect((await b).ok).toBe(true);
    expect(await transcodeToMp4(Buffer.from('1234ftypisom'))).toMatchObject({
      reason: 'ffmpeg-failed',
    });
    expect(readdirSync(root)).toEqual([]);
  },
  20000,
);

it.skipIf(!local)(
  'aligns late browser audio to the stage intro without dropping the end card',
  async () => {
    const input = source(true, true);
    const result = await transcodeToMp4(input, undefined, true);
    if (!result.ok) throw new Error(result.reason);
    const streams = JSON.parse(
      execFileSync(
        'ffprobe',
        ['-v', 'error', '-show_entries', 'stream=start_time,duration', '-of', 'json', 'pipe:0'],
        { input: result.buffer, encoding: 'utf8' },
      ),
    ).streams;
    expect(streams.length).toBe(2);
    for (const stream of streams) {
      expect(Number(stream.start_time)).toBeLessThan(0.1);
      expect(Math.abs(Number(stream.duration) - 1.2)).toBeLessThan(0.25);
    }
  },
  15000,
);

it('measures video span using presentation timestamps including reordered frames', () => {
  expect(stageSpan('1.000,0.042\n1.080,0.04\n1.04,0.04')).toBeCloseTo(0.12);
  expect(stageSpan('0.4,N/A\n0.44,N/A\n0.48,N/A')).toBeCloseTo(0.12);
  expect(stageSpan('0.401,0.040')).toBeCloseTo(0.04);
  for (const input of ['', '0.1,N/A', 'n/a,0.1', '0,1\n9999999,1', 'not a video'])
    expect(stageSpan(input)).toBeNull();
});
it.skipIf(!local)(
  'caps padded audio at the last frame during concurrent stage exports',
  async () => {
    const input = source(true, true);
    const jobs = await Promise.all([0, 1].map(() => transcodeToMp4(input, undefined, true)));
    for (const job of jobs) {
      if (!job.ok) throw Error(job.reason);
      const [video, audio] = JSON.parse(
        execFileSync(
          'ffprobe',
          [
            '-v',
            'error',
            '-show_entries',
            'stream=codec_type,duration,nb_frames',
            '-of',
            'json',
            'pipe:0',
          ],
          { input: job.buffer, encoding: 'utf8' },
        ),
      ).streams;
      expect(video.codec_type).toBe('video');
      expect(Number(video.nb_frames)).toBe(29);
      expect(audio.codec_type).toBe('audio');
      expect(Math.abs(Number(video.duration) - Number(audio.duration))).toBeLessThan(0.05);
    }
    const silent = await transcodeToMp4(source(false), undefined, true);
    if (!silent.ok) throw Error(silent.reason);
    expect(
      JSON.parse(
        execFileSync(
          'ffprobe',
          ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', 'pipe:0'],
          { input: silent.buffer, encoding: 'utf8' },
        ),
      ).streams.map((s: { codec_type: string }) => s.codec_type),
    ).toEqual(['video']);
    expect((await transcodeToMp4(input.subarray(0, 34), undefined, true)).ok).toBe(false);
    expect(readdirSync(root)).toEqual([]);
  },
  20000,
);
