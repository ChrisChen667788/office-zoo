import { it, expect } from 'vitest';
import { sourcePair, compareClaims, stillVisible } from '../sourcePair';
const seats = [
  { name: '小明', id: 'm', role: '秘密', room: '不公开' },
  { name: '小张', id: 'z' },
];
const a = { playerId: 'a', playerName: '甲', text: '第3秒，小明在茶水间。', round: 3 };
const ref = {
  kind: 'at_tag' as const,
  refToPlayerId: a.playerId,
  refToPlayerName: a.playerName,
  refToTextSnippet: a.text,
};
const other = (text: string) => ({ ...a, playerId: 'b', playerName: '乙', text, evidence: [ref] });
const make = (text: string) => sourcePair([a, other(text)], 1, ref, 'game')!;
const second = '第3秒，小明在会议室。';
it.each([
  ['第3秒，小明在茶水间。', 'same'],
  ['第8秒，小明在茶水间。', 'later'],
  ['刚开局，小张在茶水间。', 'different'],
  ['第3秒，小张在会议室。', 'different'],
  ['@甲，你说「第3秒，小张在茶水间。」同一刻，第3秒，小明在会议室。有人能证实吗？', 'split'],
  ['先对一下时间，这轮刚开始时，图上小明还在会议室。有人能证实吗？', 'later'],
  ['第3秒，他在会议室。', 'unresolved'],
  ['第3秒，路人在会议室。', 'unresolved'],
  ['第3秒，小明不在会议室。', 'incomplete'],
  ['第3秒，小明在会议室。后来发现我说反了。', 'incomplete'],
  ['第3秒，小明在会议室。为什么？你快承认！', 'incomplete'],
  ['@甲，你说「第3秒，小明在茶水间。」', 'incomplete'],
  ['第3秒，小明在老板家。', 'incomplete'],
  ['第3秒，小明在会议室。'.repeat(800), 'incomplete'],
])('reads only each named source %#', (text, scope) =>
  expect(compareClaims(make(text), seats).scope).toBe(scope),
);
it('won’t use seat positions or identities outside the current roster', () => {
  const p = make(second);
  expect(compareClaims(p, []).scope).toBe('unresolved');
  for (const extra of [
    { name: '小明', id: 'new' },
    { name: '改名', id: 'm' },
  ])
    expect(compareClaims(p, [...seats, extra]).scope).toBe('unresolved');
  const result = compareClaims(p, seats);
  expect(result.scope).toBe('split');
  expect(result.rows[1]?.sentence).toBe(second);
  expect(JSON.stringify(result)).not.toMatch(/秘密|不公开|role/);
  expect(stillVisible(p, [a, other('撤回')], 'game')).toBe(false);
});
