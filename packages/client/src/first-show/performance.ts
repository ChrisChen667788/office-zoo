import lines from './show';
import { cueAt } from './story';

// Reveal the second half only when the performer turns the line.
// Seconds are measured in the new 24 kHz recording, relative to each line.
export const turns: Record<number, readonly [number, string]> = {
  0: [2.915, '是会议室'],
  1: [0.953, '我负责'],
  8: [1.11, '我就有了'],
  11: [2.42, '尊重我'],
  12: [2.98, '经理说'],
  14: [1.94, '坐下'],
  17: [1.36, '还挺宽裕'],
  18: [0.96, '那天'],
  24: [2.69, '均未'],
  25: [2.22, '采光极差'],
  28: [0.99, '截止'],
  33: [3.61, '再大一点'],
  36: [1.525, '她说'],
  38: [2.35, '那把椅子'],
  41: [2.52, '你也坐'],
  47: [1.78, '我人'],
  49: [2.71, '给我留'],
  50: [2.025, '电梯的灯'],
};
export function intervals(sheet: typeof lines) {
  return sheet.flatMap((cue, i) => {
    const turn = turns[i],
      offset = turn ? cue.text.indexOf(turn[1]) : -1;
    const cut = turn ? cue.at + turn[0] : 0;
    if (offset <= 0 || cut >= cue.end) return [{ ...cue, index: i }];
    return [
      { ...cue, index: i, end: cut, text: cue.text.slice(0, offset) },
      { ...cue, index: i, at: cut, text: cue.text.slice(offset) },
    ];
  });
}
export const captions = intervals(lines);
// Preserve complete lines in the reader and on deliberate seeks.
export function performanceAt(t: number) {
  const beat = captions[cueAt(captions, t)];
  return {
    idx: beat.index,
    text: beat.text,
    prop: beat.prop,
    speaking: t >= beat.at && t < beat.end,
  };
}

// All timing in seconds on the unchanged master. No timeouts attached to cuts.
export const inserts = [
  { name: 'stub', start: 50.4089, end: 54.4089 },
  { name: 'hand', start: 79.4, end: 83.4 },
  { name: 'bench', start: 136.4475, end: 140.4475 },
  { name: 'lift', start: 166.5645, end: 170.5645 },
] as const;
// 96 frames at 24 fps. Seek inside the last frame, never to EOF.
export const lastBenchFrame = 95.5 / 24;
export const insertAt = (time: number, hold = false) =>
  inserts.find((i) => time >= i.start && time < (hold && i.name === 'bench' ? 142.5635 : i.end));

// A movement track independent of dialogue. A scrub can enter anywhere
// without revealing future lines or announcing a visual cue twice.
const movements = [
  [3.535, 5.1721, '会议室暗了下来。'],
  [50.4089, 53.1132, '他翻过工牌，露出一张旧车票。'],
  [53.1132, 55.5862, '票面上印着 18:04。'],
  [79.4, 83.4, '他又把手举了起来。'],
  [136.4475, 142.5635, '长椅上，书包占着一个座位。'],
  [166.5645, 170.5645, '镜头切到电梯门边，手停在按钮上。'],
] as const;
export function stageAction(time: number) {
  return movements.find(([start, end]) => time >= start && time < end)?.[2];
}
