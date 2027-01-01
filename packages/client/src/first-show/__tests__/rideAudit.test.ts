import { it, expect } from 'vitest';
import { auditRide, repairRide, type Script } from '../rideAudit';
import { story } from '../story';
import { takes } from '../takes';

const assets = new Set(Object.keys(takes).map(Number));
it('visits every ending, both conditional voices and the badge', () => {
  const saved = JSON.stringify(story);
  const report = auditRide(story, assets);
  expect(report.issues).toEqual([]);
  expect(report.endings).toHaveLength(4);
  expect(report.takes).toEqual([...assets].sort((a, b) => a - b));
  expect(JSON.stringify(story)).toBe(saved);
});
const bad: [string, string, (s: Script) => void][] = [
  [
    'missing-scene',
    'split',
    (s) => {
      delete s.split;
    },
  ],
  [
    'missing-scene',
    'blank',
    (s) => {
      delete s.blank;
    },
  ],
  [
    'missing-scene',
    'wait',
    (s) => {
      delete s.wait;
    },
  ],
  [
    'dead-end',
    'sheet',
    (s) => {
      s.sheet.choices = [];
    },
  ],
  ['ticket', 'count', (s) => s.list.choices.push(['绕行', 'count'])],
  ['no-count', 'choice', (s) => s.split.choices.push(['抢先决定', 'choice'])],
  ['no-form', 'blank', (s) => s.list.choices.push(['直接修表', 'blank'])],
  ['not-edited', 'signed', (s) => s.sheet.choices.push(['签字', 'signed'])],
  ['no-basis', 'wait', (s) => s.list.choices.push(['撤回', 'wait'])],
  ['conflict', 'blank', (s) => s.count.choices.push(['再改表', 'blank'])],
  [
    'invented-count',
    'blank',
    (s) => {
      s.blank.direction = '上车 0 人';
    },
  ],
  [
    'quiet',
    'quiet',
    (s) => {
      s.quiet.line = 1;
    },
  ],
  [
    'unreachable',
    'bag',
    (s) => {
      s.seat.choices.shift();
    },
  ],
  [
    'wrong-line',
    'count',
    (s) => {
      s.count.line = 11;
    },
  ],
  ['after-end', 'signed', (s) => s.signed.choices.push(['折返', 'seat'])],
  ['reserved', 'seat', (s) => s.seat.choices.push(['离场', 'exit'])],
  ['ambiguous', 'seat', (s) => s.seat.choices.push(['我想静一静', 'count'])],
  ['duplicate-target', 'seat', (s) => s.seat.choices.push(['再选一次', 'list'])],
  [
    'missing-stage',
    'list',
    (s) => {
      s.list.name = '  ';
    },
  ],
];
it.each(bad)('locates %s at %s and recovers on original input', (code, at, edit) => {
  const draft = structuredClone(story);
  edit(draft);
  const analysis = auditRide(draft, assets);
  expect(analysis.ok).toBe(false);
  expect(analysis.issues).toContainEqual(expect.objectContaining({ code, at }));
  expect(auditRide(story, assets).ok).toBe(true);
});
it('uses a shortest path even when a good route reaches the same ending first', () => {
  const d = structuredClone(story);
  d.list.choices.push(['绕过计数', 'wait']);
  expect(auditRide(d, assets).issues.find((x) => x.code === 'no-basis')?.path).toEqual([
    'seat',
    'list',
    'wait',
  ]);
});
it('rejects a closed cycle, permits one with an exit and does not invent facts on re-entry', () => {
  const d = structuredClone(story);
  d.bag.choices.push(['重新入座', 'seat']);
  expect(auditRide(d, assets).ok).toBe(true);
  d.bag.choices = [['再来一次', 'bag']];
  expect(auditRide(d, assets).issues).toContainEqual(
    expect.objectContaining({ code: 'no-ending', path: ['seat', 'bag'] }),
  );
});
it('checks conditional takes and the optional prop independently', () => {
  for (const n of assets) {
    const available = new Set(assets);
    available.delete(n);
    const f = auditRide(story, available).issues;
    expect(f.find((x) => x.needs === 'zhou-' + n + '.mp3')).toBeDefined();
  }
});
it('does not traverse inherited keys', () => {
  const d = structuredClone(story);
  d.bag.choices = [['错误目标', 'constructor']];
  expect(auditRide(d, assets).issues[0]?.code).toBe('missing-scene');
});

it('rejects removing immediate silence even if it can still be reached later', () => {
  const d = structuredClone(story);
  d.seat.choices.pop();
  d.list.choices.push(['静默', 'quiet']);
  expect(auditRide(d, assets).issues.some((x) => x.code === 'missing-refusal')).toBe(true);
});

it('repairs ten independently broken routes without touching the loaded scene or adjacent choices', () => {
  const first = JSON.stringify(story);
  for (const id of ['bag', 'list', 'doubt', 'split', 'count', 'sheet', 'blank', 'choice', 'wait', 'quiet']) {
    const d = structuredClone(story);
    delete d[id];
    const r = auditRide(d, assets);
    expect(r.issues.some((x) => x.at === id && x.code === 'missing-scene' && x.path.at(-1) === id)).toBe(
      true,
    );
    const fixed = repairRide(d, { type: 'restore', scene: id });
    expect(auditRide(fixed, assets).ok).toBe(true);
    expect(d[id]).toBeUndefined();
  }
  expect(JSON.stringify(story)).toBe(first);
});
it('distinguishes a valid return from an infinite branch, without redirecting its neighbours', () => {
  const op = { type: 'edge', scene: 'bag', index: 0, to: 'bag' } as const;
  const loop = repairRide(story, op);
  expect(auditRide(loop, assets).issues.find((i) => i.code === 'no-ending')?.path).toEqual(['seat', 'bag']);
  const next = repairRide(loop, { ...op, to: 'seat' });
  expect(auditRide(next, assets).ok).toBe(true);
  expect(loop.bag.choices[0][1]).toBe('bag');
  expect(repairRide(next, { ...op, to: null }).bag.choices).toHaveLength(0);
  for (const to of ['exit', 'missing', 'constructor'])
    expect(() => repairRide(loop, { ...op, to })).toThrow();
  expect(() => repairRide(loop, { ...op, index: 2 })).toThrow();
});
it('shows the shortest path to each use of an alternate voice and shared take', () => {
  const book = structuredClone(story);
  book.list.line = book.bag.line;
  const { uses } = auditRide(book, assets);
  expect(uses.filter((u) => u.take === 1).map((u) => u.page)).toEqual(['bag', 'list']);
  expect(uses.find((u) => u.take === 16)?.path).toEqual(['seat', 'list', 'split', 'count', 'choice', 'wait']);
  expect(uses.find((u) => u.take === 15)?.path).toContain('doubt');
});
