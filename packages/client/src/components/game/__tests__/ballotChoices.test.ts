import { expect, it } from 'vitest';
import { seatLabel, seatNumber, ballotOptions } from '../ballotChoices';
import { roomText } from '../relationshipModel';
const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: '林可', isAlive: id !== 'a' }));
const line = (playerId: string, text: string, round = 2) => ({ playerId, playerName: '林可', text, round });
it('席号按完整名单，不能按存活人数、候选顺序或名字重排', () => {
  expect(ballotOptions(players, ['d', 'a', 'd', 'unknown', 'b'], [], 1).map((i) => i.number)).toEqual([
    '04',
    '02',
  ]);
  expect(seatNumber(players, 'no')).toBe('');
});
it('同名、缺失和上一轮发言都不混入本轮候选', () => {
  const [d, b] = ballotOptions(
    players,
    ['d', 'b'],
    [line('d', '原文'), line('d', '这句'), line('b', '上轮', 1), line('c', '旁人')],
    2,
  );
  expect(d.quote).toBe('这句');
  expect(b.quote).toBe('');
});
it('摘要按字符截断，不拆开代理对', () => {
  const text = '🎭'.repeat(55);
  expect(ballotOptions(players, ['b'], [line('b', text)], 2)[0].quote).toBe('🎭'.repeat(54) + '…');
});
it.each(['zh-CN', 'en-US', 'ko-KR', 'ja-JP'] as const)('%s 读出对应席号', (locale) => {
  const { t } = roomText(locale);
  expect(seatLabel(t, '02')).toContain('02');
  expect(seatLabel(t, '')).toBe('');
});
