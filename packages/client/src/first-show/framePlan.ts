import { inserts } from './performance';
export type FrameName = (typeof inserts)[number]['name'];
// Horizontal subject envelopes are measured against the original 1152 × 648
// shots, including movement between the three inspection marks.
export const subjects: Record<FrameName, { left: number; right: number; label: string }> = {
  stub: { left: 0.25, right: 0.76, label: '翻工牌' },
  hand: { left: 0.39, right: 0.88, label: '举手' },
  bench: { left: 0.25, right: 0.85, label: '长椅' },
  lift: { left: 0.34, right: 0.68, label: '电梯' },
};
export const marks = [5, 47, 90] as const;
export function framePlan(name: FrameName, tall: boolean, wide = false) {
  const { left, right } = subjects[name];
  const width = tall ? 9 : 16,
    height = tall ? 16 : 9;
  const zone = tall ? 0.65 : 0.76;
  const wanted = tall ? 1 / (right - left + 0.1) : 1;
  const zoom = wide && tall ? 1 : Math.min(wanted, (((zone * height) / width) * 16) / 9);
  const offset = !tall ? (1 - zoom) / 2 : Math.min(0, Math.max(1 - zoom, 0.5 - (zoom * (left + right)) / 2));
  const size = (((zoom * width) / height) * 9) / 16;
  const top = (zone - size) / 2 + (tall ? 0.055 : 0);
  return { zoom, offset, top, size, safeLeft: offset + zoom * left, safeRight: offset + zoom * right };
}
