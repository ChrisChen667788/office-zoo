import { expect, it } from 'vitest';
import { filmFrame, publicFilm, savePublicFilm } from '../publicFilm';
import type { PublicRecap } from '@furball/shared';
const card = { kind: 'classic' as const, winner: 'dog_win', rounds: 2, joined: 6, retained: 2 };
const votes: PublicRecap = {
  rounds: 2,
  removed: 1,
  held: 1,
  latest: [
    { day: 1, result: 'stay' },
    { day: 2, result: 'out' },
  ],
};
it('derives preview and film only from final public totals', () => {
  const pages = publicFilm(card, votes);
  expect(pages).toHaveLength(3);
  expect(pages[1].lines).toEqual(['第 1 天 · 无人出局', '第 2 天 · 出局']);
  expect(pages[2].lines.join()).toContain('AI');
});
it.each([
  'speech',
  'name',
  'predictions',
  'ghost',
  'avatar',
  'notes',
  'subtitle',
  'role',
  'content',
  'userId',
])('drops %s and unknown winners', (key) => {
  const data = { ...card, winner: 'PRIVATE', [key]: 'PRIVATE' };
  const board = { ...votes, [key]: 'PRIVATE', latest: votes.latest.map((v) => ({ ...v, [key]: 'PRIVATE' })) };
  expect(JSON.stringify(publicFilm(data, board))).not.toContain('PRIVATE');
});
it('rejects stale or invalid records and unsupported sources', () => {
  expect(() => publicFilm(card, { ...votes, rounds: 3 })).toThrow();
  expect(() => publicFilm(card, { ...votes, removed: -1 })).toThrow();
  expect(() => publicFilm({ kind: 'stage', title: 'PRIVATE', seconds: 60 }, votes)).toThrow();
});
it('does not start recording after the card was closed', async () => {
  const ctrl = new AbortController();
  ctrl.abort();
  await expect(savePublicFilm(publicFilm(card, votes), false, ctrl.signal, () => {})).rejects.toMatchObject({
    name: 'AbortError',
  });
});

import { completeFilm, inspectFilm } from '../publicFilm';
it.each([4.843967, 4.9943, 5.64, 6.36, 0, Infinity, NaN])(
  'rejects an interrupted or unmeasurable file %s',
  (s) => {
    expect(completeFilm(s)).toBe(false);
  },
);
it.each([5.65, 5.871333, 6, 6.021533, 6.35])('allows encoder rounding %s', (s) => {
  expect(completeFilm(s)).toBe(true);
});
it('never reads an aborted file', () => {
  const signal = AbortSignal.abort();
  expect(() => inspectFilm(new Blob(), signal)).toThrow();
});

it.each([true, false])('uses the export size and only public numeric shot filenames (%s)', (wide) => {
  const all = [0, 1, 2].map((i) => filmFrame(i, wide));
  expect(all.map((f) => f.ms)).toEqual([1000, 3000, 5000]);
  expect(all.map((f) => f.filename)).toEqual(
    ['01', '02', '03'].map((n) => 'office-zoo-public-' + (wide ? 'wide' : 'portrait') + '-' + n + '.png'),
  );
  for (const f of all) expect([f.width, f.height]).toEqual(wide ? [1280, 720] : [720, 960]);
});
it.each([-1, 3, NaN, 0.1, Infinity])('rejects an invalid frame index %s', (i) =>
  expect(() => filmFrame(i, false)).toThrow(),
);
