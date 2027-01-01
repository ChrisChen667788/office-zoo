import { it, expect } from 'vitest';
import { timingTrial } from '../timing';
import { digest } from '../voiceCut';
function fixture() {
  const bytes = Buffer.alloc(32044, 3);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(8000, 24);
  bytes.writeUInt32LE(16000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(32000, 40);
  bytes.fill(0, 8044, 16044);
  return {
    bytes,
    raw: {
      source: digest(bytes),
      startMs: 0,
      stopMs: 2000,
      gapStartMs: 500,
      gapStopMs: 1000,
      ends: [120, 500, 900],
    },
  };
}
const level = () => ({ lu: -20, peak: -2 });
it('preserves every voiced byte, binds each choice to its source, includes a bit-exact control', () => {
  const { bytes, raw } = fixture();
  const results = timingTrial(bytes, raw, level).results;
  expect(results.map((r) => r.pause).sort((a, b) => a - b)).toEqual(raw.ends);
  for (const { pause, wav, hash } of results) {
    expect(wav.length).toBe(24044 + 16 * pause);
    expect(wav.subarray(44, 8044).equals(bytes.subarray(44, 8044))).toBe(true);
    expect(wav.subarray(-16000).equals(bytes.subarray(-16000))).toBe(true);
    expect(digest(wav)).toBe(hash);
    if (pause === 500) expect(hash).toBe(raw.source);
  }
});
it.each([
  { gapStartMs: 499 },
  { ends: [120, 120, 900] },
  { ends: [1, 800, 2000] },
  { stopMs: 2001 },
  { source: digest('x') },
  { gapStopMs: 1001 },
])('fails before exposing bad samples %#', (patch) => {
  const { bytes, raw } = fixture();
  expect(() => timingTrial(bytes, { ...raw, ...patch }, level)).toThrow();
});
it.each([
  { peak: 0, lu: -20 },
  { peak: -1, lu: NaN },
  { peak: -5, lu: -70 },
])('declines clipping or unknown readings %#', (value) => {
  const { bytes, raw } = fixture();
  expect(() => timingTrial(bytes, raw, () => value)).toThrow('peak');
});
it('blocks a loudness jump and permits a replacement', () => {
  const { bytes, raw } = fixture();
  let n = 0;
  expect(() => timingTrial(bytes, raw, () => ({ peak: -2, lu: n++ === 0 ? -22.1 : -20 }))).toThrow('levels');
  expect(timingTrial(bytes, raw, level).results.length).toBe(3);
});

it('requires one original-length control', () => {
  const { bytes, raw } = fixture();
  expect(() => timingTrial(bytes, { ...raw, ends: [120, 460, 900] }, level)).toThrow('control');
});
it('retains the exact 44.1 kHz reference across fractional millisecond boundaries', () => {
  const { bytes, raw } = fixture();
  const source = Buffer.alloc(44 + 44100 * 4, 3);
  bytes.copy(source, 0, 0, 44);
  source.writeUInt32LE(44100, 24);
  source.writeUInt32LE(88200, 28);
  source.writeUInt32LE(source.length - 8, 4);
  source.writeUInt32LE(source.length - 44, 40);
  source.fill(0, 44 + 2 * Math.round(504 * 44.1), 44 + 2 * Math.round(1006 * 44.1));
  const spec = { ...raw, source: digest(source), gapStartMs: 504, gapStopMs: 1006, ends: [120, 502, 950] };
  const { results } = timingTrial(source, spec, level);
  expect(results.find((r) => r.pause === 502)?.hash).toBe(spec.source);
});
