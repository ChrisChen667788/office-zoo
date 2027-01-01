import { expect, it, afterEach, vi } from 'vitest';
import { acceptedTracks, effectiveLanguage, translatedBeat, voiceBlob } from '../stageTracks';
import { english } from '../translation';
import { captions } from '../performance';
const source = 'b'.repeat(64);
const meta = { format: 'oz-tracks-1', source, duration: 4000, en: english, voice: source };
afterEach(() => {
  vi.unstubAllGlobals();
});
it('fall back for a single missing translation without moving the next beat or toggling hidden captions', () => {
  for (let i = 0; i < english.length; i++) {
    const list = english.map((v, j) => (j === i ? null : v));
    const parsed = acceptedTracks({ ...meta, en: list }, source, 10);
    expect(parsed.until).toBe(4010);
    for (const [k, beat] of captions.entries())
      expect(translatedBeat(parsed.en, beat.at, false)).toBe(k === i ? '' : english[k]);
    for (const choice of ['zh', 'en', 'off', 'both'] as const)
      expect(effectiveLanguage(choice, '', '原话')).toBe(choice === 'off' ? 'off' : 'zh');
  }
  expect(translatedBeat([...english.slice(0, -1), null], 180, true)).toBe('');
  expect(translatedBeat(english, 36.018, false)).not.toContain('respect');
  expect(translatedBeat(english, 36.019, false)).toContain('respect');
});
it.each([
  { source: 'x' },
  { duration: 0 },
  { duration: 6000 },
  { voice: 'https://example.test/' },
  { en: ['extra'] },
  { format: 'draft' },
])('rejects stale or malformed editions %#', (change) => {
  expect(() => acceptedTracks({ ...meta, ...change }, source, 0)).toThrow();
});
it('ignores object-shaped edits and invisible override characters without revealing notes', () => {
  const { en } = acceptedTracks(
    { ...meta, en: [{ note: 'DRAFT' }, '\u202Etext', '  ', ...english.slice(3)] },
    source,
    0,
  );
  expect(en.slice(0, 3)).toEqual([null, null, null]);
  expect(JSON.stringify(en)).not.toContain('DRAFT');
});
it('rejects an old response or wrong bytes even if the transport succeeds', async () => {
  const revision = '3ebb153fb24e4411400e94a9a92b0ec458c3a8473e51e03cd37d4a34c99dfda6';
  const get = vi.fn();
  vi.stubGlobal('fetch', get);
  const load = () => voiceBlob(revision, new AbortController().signal);
  for (const [body, id, status] of [
    ['recording', source, 200],
    ['stale', revision, 200],
    ['recording', revision, 206],
    ['recording', revision, 200],
  ] as const) {
    get.mockResolvedValueOnce(
      new Response(body, {
        status,
        headers: { 'content-type': 'audio/mpeg', 'x-stage-revision': id },
      }),
    );
    if (id === revision && status === 200 && body === 'recording')
      expect(await (await load()).text()).toBe(body);
    else await expect(load()).rejects.toThrow();
  }
});
