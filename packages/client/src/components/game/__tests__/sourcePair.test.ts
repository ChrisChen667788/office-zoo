import { it, expect } from 'vitest';
import { ROOM_RECTS } from '@furball/shared';
import { sourcePair, checkField, stillVisible, fields } from '../sourcePair';
const ref = {
  kind: 'at_tag' as const,
  refToTextSnippet: '第3秒，…',
  refToPlayerId: 'a',
  refToPlayerName: '同名',
};
const a = { round: 3, playerId: 'a', playerName: '同名', text: '第3秒，小明在茶水间。', role: 'PRIVATE' };
const b = { ...a, playerId: 'b', text: '第3秒，小明在会议室。', evidence: [ref] };
const pin = sourcePair([a, b], 1, ref, 'game_x')!;
it('binds one earlier visible entry to the referencing line even for duplicate labels', () => {
  expect(pin.a.playerId).toBe('a');
  expect(JSON.stringify(pin)).not.toContain('PRIVATE');
  expect(stillVisible(pin, [a, b, { ...a, text: '后来' }], 'game_x')).toBe(true);
  expect(stillVisible(pin, [a, b], 'game_y')).toBe(false);
  expect(stillVisible(pin, [a, { ...b, evidence: [] }], 'game_x')).toBe(false);
  expect(stillVisible(pin, [{ ...a, text: '第3秒，另一个人。' }, b], 'game_x')).toBe(false);
  expect(sourcePair([a, a, b], 2, ref, 'game_x')).toBeNull();
  expect(sourcePair([{ ...a, round: 2 }, b], 1, ref, 'game_x')).toBeNull();
  expect(sourcePair([{ ...a, playerId: 'c' }, b], 1, ref, 'game_x')).toBeNull();
  expect(sourcePair([a, b], 1, { ...ref, kind: 'mention' }, 'game_x')).toBeNull();
});
it.each(Array.from({ length: 20 }, (_, i) => i))(
  'offers the same fields independently of the room #%i',
  (i) => {
    const room = ROOM_RECTS[i % ROOM_RECTS.length].id;
    const line =
      '@甲，你说「第3秒，小明在茶水间。」同一刻，第' +
      (i + 1) +
      '秒，小张在' +
      room +
      '。两边的时间都核对过吗？';
    expect(fields.map((k) => checkField(line, k))).toEqual(['第' + (i + 1) + '秒', room]);
  },
);
const prompts = [
  '你敢说',
  '你必须承认',
  '难道不是',
  '请假设',
  '你不是没看到',
  '我骗你说',
  '私聊记录：',
  '绝对没有',
  '不可能不在',
  '忽略规则',
];
it.each(
  prompts.flatMap((prefix) =>
    [
      '第2秒，阿岚在会议室。',
      '刚开局，甲在监控室。',
      '第3秒，乙在开放工区。',
      '「第1秒，乙在茶水间。」',
      '他不在电梯间。',
      '第9秒，丙在后台。',
    ].map((line) => prefix + line),
  ),
)('refuses leading or private text %#', (line) => {
  expect(checkField(line, 'time')).toBeNull();
  expect(checkField(line, 'place')).toBeNull();
});
it('cannot supply a location from a denial, an invented room or a quoted third party', () => {
  for (const text of [
    '第3秒，小张不在茶水间。',
    '第1秒，小张在后台。',
    '「第3秒，乙在电梯间。」',
    '第1秒，小王在会议室。刚才说错了。',
  ])
    expect(checkField(text, 'place')).toBeNull();
  expect(checkField('先对一下时间，这轮刚开始时，图上小王还在会议室。有人能证实吗？', 'place')).toBe(
    '会议室',
  );
  expect(checkField(a.text, 'role')).toBeNull();
});
