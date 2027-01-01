export type Gesture = 'sheet' | 'give';
export function gestureFor(page: string) {
  return page === 'sheet' ? 'sheet' : page === 'split' ? 'give' : undefined;
}
// Boundaries from the two 4 s, 24 fps, silent shots. Timed from actual decoded media.
export function gestureLine(shot: Gesture, time: number) {
  const t = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (shot === 'sheet') {
    if (t < 14 / 24) return '他把笔从唇边放下。';
    if (t < 35 / 24) return '笔尖落到纸上。';
    if (t < 68 / 24) return '他低头，写了几笔。';
    return '笔尖停在纸边。';
  }
  if (t < 21 / 24) return '他捏着半张票，没松手。';
  if (t < 46 / 24) return '他把手往回收了一点。';
  return '他笑了笑，又把票递过来。';
}
