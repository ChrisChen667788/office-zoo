// The only input is the current public line. No role, answer or stored profile.
const cues = {
  doubt: {
    at: 480,
    ready: 880,
    paper: '笔停在下车那一栏。',
    eyes: '他抬眼看着你。',
    reply: '他在等你的回答。',
  },
  count: {
    at: 360,
    ready: 760,
    paper: '他看了看自己那半张空票。',
    eyes: '他抬眼看你手里的票。',
    reply: '他想看看你那半张。',
  },
  choice: {
    at: 620,
    ready: 1080,
    paper: '他的指尖沿着票缝慢慢划过去。',
    eyes: '他望向你，没再往下说。',
    reply: '他在等你的主意。',
  },
} as const;

export function cueFor(page: string) {
  return page === 'doubt' || page === 'count' || page === 'choice' ? cues[page] : undefined;
}

export function rideLook(page: string, elapsed: number, moving: boolean) {
  const cue = cueFor(page);
  if (!cue) return null;
  if (!moving || !Number.isFinite(elapsed) || elapsed >= cue.ready)
    return { phase: 'reply', frame: 2, note: cue.reply, next: 0 } as const;
  const t = Math.max(0, elapsed);
  return t < cue.at
    ? ({ phase: 'paper', frame: 0, note: cue.paper, next: cue.at - t } as const)
    : ({ phase: 'eyes', frame: 2, note: cue.eyes, next: cue.ready - t } as const);
}
