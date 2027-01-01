// Offline E1 comparison. No acceptance decision, identity or cross-session state.
export type Clip = 'set' | 'mix';
type Track = { rate: number; channels: number; frames: number; pcm: Uint8Array };
export const maxBytes = 40 * 1024 * 1024;
function invalid(message = '需要未压缩的 16 位 PCM WAV。请重新导出文件。'): never {
  throw Error(message);
}
// Parse by chunk, including odd byte padding. Discard ancillary tags before playback.
export function readWav(buffer: ArrayBuffer): Track {
  if (buffer.byteLength < 44 || buffer.byteLength > maxBytes) invalid('文件过小或超过 40 MiB。');
  const b = new DataView(buffer);
  const tag = (at: number) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || b.getUint32(4, true) + 8 !== buffer.byteLength)
    invalid();
  let rate = 0,
    channels = 0,
    pcm: Uint8Array | undefined;
  for (let i = 12; i < buffer.byteLength;) {
    if (i + 8 > buffer.byteLength) invalid();
    const kind = tag(i),
      len = b.getUint32(i + 4, true),
      p = i + 8;
    i = p + len + (len % 2);
    if (i > buffer.byteLength) invalid('音频不完整，请使用未截断的文件。');
    if (kind === 'fmt ') {
      if (rate || len < 16 || b.getUint16(p, true) !== 1 || b.getUint16(p + 14, true) !== 16) invalid();
      channels = b.getUint16(p + 2, true);
      rate = b.getUint32(p + 4, true);
      if (
        ![1, 2].includes(channels) ||
        rate < 8000 ||
        rate > 48000 ||
        b.getUint16(p + 12, true) !== channels * 2 ||
        b.getUint32(p + 8, true) !== channels * 2 * rate
      )
        invalid();
    }
    if (kind === 'data') {
      if (pcm || !rate || !len || len % (channels * 2)) invalid();
      pcm = new Uint8Array(buffer, p, len);
    }
  }
  if (!pcm || !rate) invalid();
  const frames = pcm.length / (channels * 2);
  if (frames < 171 * rate || frames > 189 * rate) invalid('每份音轨应为 171 至 189 秒。');
  return { rate, channels, frames, pcm };
}
export function pair(set: Track, mix: Track) {
  if (set.rate !== mix.rate || set.channels !== mix.channels)
    invalid('请用相同采样率和声道数导出两份文件。');
  if (set.frames !== mix.frames) invalid('两份音轨长度不一致，请对齐后再试。');
  let diff = false,
    a = false,
    b = false;
  for (let i = 0; i < set.pcm.length; i += 2) {
    if (set.pcm[i] || set.pcm[i + 1]) a = true;
    if (mix.pcm[i] || mix.pcm[i + 1]) b = true;
    if (set.pcm[i] !== mix.pcm[i] || set.pcm[i + 1] !== mix.pcm[i + 1]) diff = true;
    if (a && b && diff) break;
  }
  if (!a || !b) invalid('检测到全零静音轨，请重新检查录音。');
  if (!diff) invalid('音频内容相同，请分别选整场和拼盘。');
  return set.frames / set.rate;
}
export function stripped(x: Track) {
  const h = new DataView(new ArrayBuffer(44));
  h.setUint32(0, 0x52494646);
  h.setUint32(4, 36 + x.pcm.length, true);
  h.setUint32(8, 0x57415645);
  h.setUint32(12, 0x666d7420);
  h.setUint32(16, 16, true);
  h.setUint16(20, 1, true);
  h.setUint16(22, x.channels, true);
  h.setUint32(24, x.rate, true);
  h.setUint32(28, x.rate * x.channels * 2, true);
  h.setUint16(32, x.channels * 2, true);
  h.setUint16(34, 16, true);
  h.setUint32(36, 0x64617461);
  h.setUint32(40, x.pcm.length, true);
  return new Blob([h.buffer, x.pcm.slice().buffer], { type: 'audio/wav' });
}
// Each consecutive pair starts with opposite recordings. Slot is chosen by the facilitator.
export function sequence(slot: number): Clip[] {
  if (!Number.isInteger(slot) || slot < 1 || slot > 24) throw Error('请选择 1 至 24 的场次。');
  return slot % 2 ? ['set', 'mix'] : ['mix', 'set'];
}
export type Span = [number, number];
export function mergeRanges(ranges: Span[], duration: number): Span[] {
  if (!Number.isFinite(duration) || duration <= 0) throw Error('Invalid duration');
  const out: Span[] = [];
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      start >= duration
    )
      continue;
    const prev = out.at(-1);
    if (prev && prev[1] >= start) prev[1] = Math.max(prev[1], Math.min(end, duration));
    else out.push([start, Math.min(duration, end)]);
  }
  return out;
}
export function measured(ranges: Span[], duration: number, ended: boolean) {
  const merged = mergeRanges(ranges, duration);
  const seconds = merged.reduce((sum, [a, b]) => sum + b - a, 0);
  const atEnd = ended && merged.length > 0 && duration - merged[merged.length - 1][1] <= 0.05;
  return {
    playedMs: Math.round(seconds * 1000),
    atEnd,
    coverage90: atEnd && seconds >= 0.9 * duration,
    validStart: seconds >= 3,
  };
}
export type Pass = {
  spans: Span[];
  ended: boolean;
  mark: number | null;
  pauseCount: number;
  hiddenCount: number;
  errors: number;
  recall: 'pending' | 'said' | 'none' | 'skip';
  stoppedAt: number | null;
};
export const fresh = (): Pass => ({
  spans: [],
  ended: false,
  mark: null,
  pauseCount: 0,
  hiddenCount: 0,
  errors: 0,
  recall: 'pending',
  stoppedAt: null,
});
export function record(
  slot: number,
  duration: number,
  passes: Pass[],
  vote: 0 | 1 | 2 | null,
  simulation: boolean,
) {
  const order = sequence(slot);
  if (
    !Number.isFinite(duration) ||
    duration < 171 ||
    duration > 189 ||
    passes.length < 1 ||
    passes.length > 2
  )
    throw Error('Invalid pair');
  const complete =
    passes.length === 2 &&
    passes.every(
      (p) =>
        p.recall !== 'pending' &&
        p.stoppedAt === null &&
        measured(p.spans, duration, p.ended).coverage90,
    );
  if (vote !== null && (!complete || ![0, 1, 2].includes(vote))) throw Error('Incomplete observation');
  return {
    version: 'e1.1',
    mode: simulation ? 'automation' : 'unverified',
    slot,
    durationMs: Math.round(duration * 1000),
    state: complete && vote !== null ? 'recorded' : 'interrupted',
    preference: vote === null ? null : vote === 2 ? 'tie' : order[vote],
    takes: passes.map((p, index) => ({
      clip: order[index],
      ...measured(p.spans, duration, p.ended),
      exitWishMs: p.mark,
      stoppedAtMs: p.stoppedAt,
      recall: p.recall,
      pauses: p.pauseCount,
      backgrounds: p.hiddenCount,
      errors: p.errors,
    })),
  };
}
