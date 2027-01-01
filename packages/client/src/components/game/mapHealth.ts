export type MapTier = 'standard' | 'light' | 'text';
export type MapFailure = 'context-lost' | 'no-context' | 'draw-failed';
export type Drawing = Exclude<MapTier, 'text'>;
export const titles = { standard: '标准地图', light: '轻量地图', text: '文字席位' } as const;
export const reasons = {
  'context-lost': '地图显示中断',
  'no-context': '设备暂时无法显示地图',
  'draw-failed': '地图绘制出错',
} as const;

// Intervals between actual foreground paints. Never infer hardware or GPU from them.
export function mapMeter() {
  let last: number | undefined;
  let times: { at: number; ms: number }[] = [];
  const trim = (now: number) => {
    while (times.length && (now - times[0].at > 5000 || times.length > 240)) times.shift();
  };
  return {
    gap() {
      last = undefined;
    },
    painted(now: number) {
      if (!Number.isFinite(now)) return;
      if (last !== undefined && now > last && now - last <= 5000)
        times.push({ at: now, ms: Math.round(now - last) });
      last = now;
      trim(now);
    },
    snapshot(now: number) {
      trim(now);
      const sorted = times.map((t) => t.ms).sort((a, b) => a - b);
      return {
        count: sorted.length,
        p95ms: sorted.length >= 10 ? sorted[Math.ceil(sorted.length * 0.95) - 1] : null,
      };
    },
  };
}
export type Reading = ReturnType<ReturnType<typeof mapMeter>['snapshot']>;
export type RecordEntry = { tier: MapTier; code: MapFailure | 'manual'; at: number; reading: Reading };
export function expired(entry: RecordEntry, now: number) {
  return !Number.isFinite(now - entry.at) || now < entry.at || now - entry.at >= 60_000;
}
// Keep game state, exact time, device IDs and raw exceptions outside the serialization boundary.
export function preview(entry: RecordEntry, now: number) {
  if (expired(entry, now)) return null;
  const {
    tier,
    code,
    reading: { count, p95ms },
  } = entry;
  if (
    !Object.hasOwn(titles, tier) ||
    !(code === 'manual' || Object.hasOwn(reasons, code)) ||
    !Number.isInteger(count) ||
    count < 0 ||
    count > 240 ||
    (p95ms !== null && (!Number.isInteger(p95ms) || p95ms < 0 || p95ms > 5000))
  )
    return null;
  return JSON.stringify({ schema: 1, source: 'classic-2d', tier, code, count, p95ms }, null, 2);
}
