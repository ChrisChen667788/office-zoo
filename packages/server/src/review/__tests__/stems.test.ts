import { it, expect } from 'vitest';
import { planStems } from '../stems';
import { digest } from '../voiceCut';
const cue = { id: 'a', text: '抬手', startMs: 2, endMs: 1010 };
const track = { kind: 'dialogue', sha: 'a'.repeat(64) };
const book = { format: 'oz-edit-1', episode: 'test', durationMs: 600000, tracks: [track], cues: [cue] };
const load = (change: object = {}, rights: object = {}) => {
  const raw = Buffer.from(JSON.stringify({ ...book, ...change }));
  return planStems(
    raw,
    {
      source: digest(raw),
      scope: 'local-review',
      status: 'approved',
      expires: '2040-01-01T00:00:00Z',
      allowed: ['dialogue'],
      subtitles: true,
      ...rights,
    },
    100,
  );
};
it('writes sample-independent SRT without private notes', () => {
  const result = load({ cues: [cue, { ...cue, id: 'z', startMs: 599000, endMs: 600000 }] });
  expect(result.text).toContain('00:09:59,000 --> 00:10:00,000');
  expect(() => result.report([])).toThrow('audio');
  expect(() => result.inspect(0, Buffer.from('bad'))).toThrow('audio');
});
it('rejects overlapping, duplicate and out-of-bounds cues', () => {
  for (const c of [
    { ...cue, id: 'b', startMs: 1000 },
    { ...cue, startMs: 1010, endMs: 1020 },
    { ...cue, id: 'c', startMs: 600000, endMs: 599999 },
  ])
    expect(() => load({ cues: [cue, c] })).toThrow();
});
it('requires an independent grant covering the exact tracks and source', () => {
  for (const flags of [
    { status: 'revoked' },
    { source: 'other' },
    { expires: '1970-01-01T00:00:00Z' },
    { allowed: [] },
    { subtitles: false },
  ])
    expect(() => load({}, flags)).toThrow();
  for (const kind of ['private', 'ambience', 'dialogue'])
    expect(() => load({ tracks: [track, { ...track, kind }] })).toThrow();
});
