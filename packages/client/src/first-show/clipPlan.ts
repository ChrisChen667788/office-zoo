import lines from './show';

export const clips = [
  { name: '第一天开会', setup: 2, payoff: 4, cover: '一场会，先从掌声开始。' },
  { name: '九分钟', setup: 5, payoff: 11, cover: '这间会议室里，有一把专座。' },
  { name: '替我开会', setup: 19, payoff: 24, cover: '五点五十九，交班。' },
  { name: '再大一点', setup: 29, payoff: 33, cover: '有人在共享屏幕。' },
  { name: '长椅', setup: 39, payoff: 41, cover: '我赶上了六点零四。' },
] as const;

export function clipPlan(id: number, first: number, last: number) {
  const point = clips[id];
  if (
    !point ||
    ![id, first, last].every(Number.isInteger) ||
    first < 0 ||
    first > point.payoff ||
    last < point.payoff ||
    last >= lines.length
  )
    throw Error('range');
  // Never point a cover at a payoff frame. Use an original title card.
  return {
    start: lines[first].at,
    end: lines[last].end,
    missing: first > point.setup,
    context: lines[point.setup].text,
    cover: { kind: 'title', text: point.cover, at: lines[point.setup].at },
    replay: lines.slice(first, last + 1),
  };
}
export function cutList(id: number, first: number, last: number) {
  const { start, end, cover, missing } = clipPlan(id, first, last);
  if (missing) throw Error('missing setup');
  return JSON.stringify(
    { format: 'oz-clip-review-1', episode: 'meeting-light', source: 'original', start, end, cover },
    null,
    2,
  );
}
