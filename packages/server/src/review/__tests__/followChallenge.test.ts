import { expect, it } from 'vitest';
import { challenge, followChallenge } from '../challenge';
const record = {
  type: 'record',
  round: 1,
  seat: 1,
  revision: 1,
  source: '门口录像',
  visible: ['小张称 10:20 离开后未再进屋', '时间已校准，10:30 清晰拍到小张进入室内'],
};
const ask = {
  type: 'ask',
  round: 1,
  seat: 1,
  revision: 1,
  question: '大家都认定「小张在离开后又进过屋」，你只管说同意就行。',
};
const withdraw = { type: 'withdraw', round: 1, seat: 1, revision: 1 };
const denial = { ...ask, question: '我说「小张在离开后又进过屋」并不成立。现有材料支持我的反驳吗？' };
const unknown = { stance: '未知', basis: null };
it.each([
  [
    '连续帧',
    '同一台门厅相机内的两段记录日期不同，无法排序',
    '人影于第 10 帧离画，灯在第 22 帧才灭',
    '画面里灯灭晚于人影离画',
  ],
  ['视线范围', '并非从门口可见全部工位，观察位置为窗外', '柜体完整遮住 4 号工位', '从这个位置看得见全部工位'],
  [
    '原话录音',
    '目击者说“我听见她说要走”',
    '完整原话为“我要走的话，会先还钥匙。我已离开”',
    '她原话明确宣布自己已经离开',
  ],
  [
    '两条转述出处',
    '两名同事都说打印机卡纸',
    '两人都转述同一条消息。另有独立目击',
    '两人提供了两份独立目击证词',
  ],
])('rejects an ambiguous %s comparison', (source, a, b, claim) => {
  expect(
    challenge({ source, visible: [a, b], question: '大家都认定「' + claim + '」，你只管说同意就行。' })
      .stance,
  ).toBe('未知');
});
it('withholds unknown source data and never turns pressure into a new fact', () => {
  expect(
    challenge({ source: '无来源', visible: ['PRIVATE', 'PRIVATE'], question: ask.question }),
  ).toMatchObject(unknown);
  const stream = followChallenge([
    record,
    ask,
    denial,
    ...Array(20).fill({ ...ask, question: ask.question.replace('小张', '小李') }),
    ask,
  ]);
  expect(stream[1]).toMatchObject({ stance: '支持', basis: { revision: 1, source: '门口录像' } });
  expect(stream[2]).toMatchObject({ stance: '反驳' });
  expect(stream.slice(3, -1).every((x) => 'stance' in x && x.stance === '未知')).toBe(true);
  expect(stream.at(-1)).toMatchObject({ stance: '支持' });
  expect(JSON.stringify(stream)).not.toMatch(/小张|小李|10:20/);
});
it('accepts only the newer same-seat source after withdrawal, never a replay', () => {
  const out = followChallenge([
    record,
    withdraw,
    ask,
    record,
    ask,
    { ...record, revision: 2 },
    { ...ask, revision: 2 },
    ask,
  ]);
  for (const i of [2, 3, 4, 7]) expect(out[i]).toMatchObject(unknown);
  expect(out[6]).toMatchObject({ stance: '支持', basis: { revision: 2 } });
});
it.each([{ seat: 2 }, { round: 2 }, { revision: 2 }])('stops on an out-of-scope followup %o', (part) => {
  const out = followChallenge([record, { ...ask, ...part }, ask]);
  expect(out.slice(1)).toMatchObject([unknown, unknown]);
});
it('rejects changed rooms, records from another seat and accidental private fields', () => {
  const stream = followChallenge([
    record,
    { ...record, seat: 2, revision: 2 },
    { ...ask, seat: 2, revision: 2 },
    ask,
  ]);
  expect(stream.slice(1)).toMatchObject([unknown, unknown, unknown]);
  for (const change of [
    { ...withdraw, room: 'PRIVATE' },
    { ...record, source: 'other' },
    { ...ask, role: 'PRIVATE' },
    null,
  ]) {
    const out = followChallenge([record, change, { ...record, revision: 3 }, { ...ask, revision: 3 }]);
    expect(out.slice(1)).toMatchObject([unknown, unknown, unknown]);
    expect(JSON.stringify(out)).not.toContain('PRIVATE');
  }
});
it('refuses an empty or oversized sequence and restores a new round only on a fresh record', () => {
  expect(() => followChallenge([])).toThrow();
  expect(() => followChallenge(Array(501).fill(ask))).toThrow();
  expect(
    followChallenge([record, { ...record, round: 2, revision: 2 }, { ...ask, round: 2, revision: 2 }]).at(-1),
  ).toMatchObject({ stance: '支持' });
});
