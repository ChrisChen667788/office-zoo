// Chromium can report a single [0,0] seekable interval on a static host
// that ignores Range. A gap must not clamp a deliberate seek to another cue.
export function canSeek(ranges: TimeRanges, to: number) {
  if (!Number.isFinite(to) || to < 0) return false;
  if (to === 0) return true;
  try {
    for (let i = 0; i < ranges.length; i++) {
      const a = ranges.start(i),
        b = ranges.end(i);
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 0 && a < b && a <= to && to <= b) return true;
    }
  } catch {
    /* resource changed between reads */
  }
  return false;
}
