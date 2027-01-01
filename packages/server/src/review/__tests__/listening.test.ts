import { describe, it, expect } from 'vitest';
import { listeningPage } from '../listening-build';
import {
  readWav,
  pair,
  stripped,
  maxBytes,
  sequence,
  fresh,
  measured,
  mergeRanges,
  record,
  type Pass,
} from '../listening';
const pcm = async (value = 1, seconds = 180, rate = 8000, channels = 1) => {
  const frames = seconds * rate;
  const data = new Uint8Array(frames * channels * 2);
  data[data.length - 1] = value;
  return stripped({ rate, channels, frames, pcm: data }).arrayBuffer();
};
const done = (): Pass => ({ ...fresh(), ended: true, spans: [[0, 180]], recall: 'none' });
describe('E1 | private playback', () => {
  it('discards even untrusted odd-length tags and padding before playback', async () => {
    const good = new Uint8Array(await pcm());
    const tagged = new Uint8Array(good.length + 12);
    tagged.set(good.slice(0, 36));
    tagged.set([76, 73, 83, 84, 3, 0, 0, 0, 65, 66, 67, 0], 36);
    tagged.set(good.slice(36), 48);
    new DataView(tagged.buffer).setUint32(4, tagged.length - 8, true);
    const clean = await stripped(readWav(tagged.buffer)).arrayBuffer();
    expect(Buffer.from(clean).equals(good)).toBe(true);
  });
  it.each([0, 8, 12, 20, 22, 24, 28, 32, 34, 36, 40])(
    'rejects inconsistent WAV fields at byte %i',
    async (n) => {
      const source = await pcm();
      new Uint8Array(source)[n] ^= 255;
      expect(() => readWav(source)).toThrow();
    },
  );
  it('checks length, sample format, alignment and silence before playback', async () => {
    const track = readWav(await pcm());
    const similar = readWav(await pcm(2));
    expect(pair(track, similar)).toBe(180);
    expect(() => pair(track, readWav(new ArrayBuffer(4)))).toThrow();
    expect(() => pair(track, track)).toThrow(/相同/);
    for (const args of [[0], [1, 180, 8000, 2], [1, 180, 12000], [1, 171]]) {
      const test = readWav(await pcm(...args));
      expect(() => pair(test, track)).toThrow();
    }
    expect(() => readWav(new ArrayBuffer(maxBytes + 1))).toThrow();
    for (const sec of [170, 190]) {
      const raw = await pcm(1, sec);
      expect(() => readWav(raw)).toThrow(/171/);
    }
    for (const sec of [171, 189]) expect(readWav(await pcm(1, sec)).frames).toBe(sec * 8000);
  });
  it('alternates first take while rejecting invalid slots', () => {
    const slots = Array.from({ length: 24 }, (_, i) => sequence(i + 1));
    expect(slots.filter((a) => a[0] === 'set')).toHaveLength(12);
    expect(slots.every((s, i) => s[0] !== s[1] && (!i || s[0] !== slots[i - 1][0]))).toBe(true);
    for (const n of [0, 2.5, 25, NaN]) expect(() => sequence(n)).toThrow();
  });
  it('counts only distinct actually played intervals and requires the end', () => {
    expect(
      mergeRanges(
        [
          [100, 120],
          [0, 10],
          [3, 28],
          [0, 0],
          [NaN, 3],
          [170, 190],
        ],
        180,
      ),
    ).toEqual([
      [0, 28],
      [100, 120],
      [170, 180],
    ]);
    expect(measured([[0, 2.999]], 180, false).validStart).toBe(false);
    expect(measured([[0, 3]], 180, false).validStart).toBe(true);
    expect(measured([[0, 180]], 180, false).coverage90).toBe(false);
    expect(measured([[0, 179]], 180, true).coverage90).toBe(false);
    expect(
      measured(
        [
          [0, 160],
          [0, 160],
          [179, 180],
        ],
        180,
        true,
      ).coverage90,
    ).toBe(false);
    expect(
      measured(
        [
          [0, 160],
          [178, 180],
        ],
        180,
        true,
      ).coverage90,
    ).toBe(true);
  });
  it('blocks preference on interruption, skipped coverage, missing recall or missing take', () => {
    for (const p of [
      [fresh()],
      [done()],
      [done(), { ...done(), ended: false }],
      [done(), { ...done(), stoppedAt: 55 }],
      [done(), { ...done(), recall: 'pending' as const }],
    ]) {
      expect(() => record(1, 180, p, 0, false)).toThrow();
      expect(record(1, 180, p, null, false)).toMatchObject({ state: 'interrupted', preference: null });
    }
  });
  it('does not export filenames, raw recall, event ranges or human acceptance', () => {
    const enriched = { ...done(), filename: 'hidden', comment: 'hidden', mark: 14000 };
    const x = record(2, 180, [enriched, done()], 0, true);
    expect(x).toMatchObject({ mode: 'automation', preference: 'mix' });
    expect(x.takes[0].exitWishMs).toBe(14000);
    expect(JSON.stringify(x)).not.toMatch(/hidden|spans|accepted/);
    expect(record(2, 180, [done(), done()], 1, false)).toMatchObject({
      mode: 'unverified',
      preference: 'set',
    });
    expect(record(1, 180, [done(), done()], 2, false).preference).toBe('tie');
  });
  it('builds a standalone page without imports, remote sources or storage', () => {
    const page = listeningPage();
    expect(page).toContain("connect-src 'none'");
    expect(page).toContain('audio.played');
    expect(page).not.toMatch(
      /\/\*listen\*\/|^\s*import |https?:|fetch\(|localStorage|indexedDB|sendBeacon/m,
    );
  });
});
