import { it, expect } from 'vitest';
import { cardCopy, fitTitle, type Scorecard } from '../scorecard';
import { captureFrames } from '../../../utils/captureFrames';

const cases: Scorecard[] = [
  { kind: 'classic', winner: 'cat_win', rounds: 5, joined: 8, retained: 3 },
  { kind: 'deal', grade: 'S', months: 6.5, max: 8 },
  { kind: 'stage', title: '周五的会议', seconds: 120 },
];
it.each(cases)('selects only fields intended for export in $kind', (data) => {
  const contaminated = {
    ...data,
    userId: 'sensitive',
    privateNote: 'sensitive',
    dialogue: 'sensitive',
    teammates: ['sensitive'],
    gameId: 'sensitive',
  };
  expect(cardCopy(contaminated)).toEqual(cardCopy(data));
  expect(JSON.stringify(cardCopy(contaminated))).not.toContain('sensitive');
});
it('avoids prototype labels and invalid grades', () => {
  expect(
    cardCopy({ ...cases[0], kind: 'classic', winner: 'constructor', rounds: 1, joined: 2, retained: 0 })
      .title,
  ).toBe('本场没有胜方');
  expect(cardCopy({ kind: 'deal', grade: 'bad', months: Infinity, max: NaN }).stats.map((p) => p[0])).toEqual(
    ['—', '—', '—'],
  );
});
it.each([
  '会议'.repeat(50),
  '👓'.repeat(25),
  '資料の共有'.repeat(20),
  '회의'.repeat(40),
  'extremelylongword'.repeat(12),
])('limits title width and marks truncation', (text) => {
  const measureText = (s: string) => ({ width: Array.from(s).length * 10 }) as TextMetrics;
  const lines = fitTitle({ measureText }, text, 90);
  expect(lines).toHaveLength(2);
  expect(lines[1].endsWith('…')).toBe(true);
  expect(lines.every((l) => measureText(l).width <= 90)).toBe(true);
});
it('aborts before creating timers and frame workers', async () => {
  await expect(
    captureFrames(new EventTarget() as MediaRecorder, AbortSignal.abort(), 30, 30000, () => {}),
  ).rejects.toMatchObject({ name: 'AbortError' });
});

it('refuses a recording whose audio clock never starts', async () => {
  const { vi } = await import('vitest');
  vi.useFakeTimers();
  try {
    const recorder = new EventTarget() as MediaRecorder;
    const capture = captureFrames(
      recorder,
      undefined,
      30,
      500,
      () => {},
      () => 0,
    );
    const rejected = expect(capture).rejects.toThrow('Audio clock stalled');
    await vi.advanceTimersByTimeAsync(3600);
    await rejected;
  } finally {
    vi.useRealTimers();
  }
});
