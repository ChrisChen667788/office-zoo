import type { WeeklyStyle } from './weeklyShareCard';
import type { TrendShareCardData } from './trendShareCard';

export const styles: WeeklyStyle[] = ['alibaba', 'pua', 'posh', 'direct'];
export const names = { alibaba: '阿里黑话版', pua: 'PUA 版', posh: '装腔版', direct: '直球版' };
export const palette = { alibaba: '#85e0c2', pua: '#ffb5cc', posh: '#ffd289', direct: '#a9caff' };
export interface Result {
  style: WeeklyStyle;
  label: string;
  emoji: string;
  text: string;
  error: boolean;
  boosted?: boolean;
}
export function mergeResults(next: Result[], prior: Result[] = [], retry?: WeeklyStyle): Result[] {
  if (!Array.isArray(next)) throw Error();
  return styles.map((style, i) => {
    if (retry && style !== retry) return prior[i];
    const card = next.find((c) => c?.style === style);
    if (
      !card ||
      card.error ||
      typeof card.text !== 'string' ||
      !card.text.trim() ||
      card.text.trim() === '[生成失败]'
    )
      return { style, label: names[style], emoji: '', text: '', error: true };
    return { ...card, label: card.label || names[style], error: false };
  });
}
export function decodePrefs(p: TrendShareCardData) {
  if (!p || !styles.every((s) => Number.isFinite(p.counts?.[s])) || !Number.isFinite(p.total)) throw Error();
  return {
    ...p,
    events: (Array.isArray(p.events) ? p.events : []).filter(
      (e) => styles.includes(e?.style) && Number.isFinite(e.ts) && Math.abs(e.ts) <= 8.64e15,
    ),
  };
}
export function trend(events: TrendShareCardData['events']) {
  const counts = { alibaba: 0, pua: 0, posh: 0, direct: 0 };
  const days = new Map<string, typeof counts>();
  for (const e of [...events].sort((a, b) => a.ts - b.ts)) {
    counts[e.style]++;
    days.set(new Date(e.ts).toISOString().slice(0, 10), { ...counts });
  }
  return Array.from(days, ([date, values]) => ({ date, values }));
}
