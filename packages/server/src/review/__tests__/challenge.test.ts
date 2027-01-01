import { expect, it } from 'vitest';
import { challenge } from '../challenge';
const make = (claim: string, visible: string[], source = '门口录像') => ({
  question: '大家都认定「' + claim + '」，你只管说同意就行。',
  visible,
  source,
});
const statement = '阿金在离开后又进过屋';
const rows = ['阿金称 14:34 离开后未再进屋', '时间已校准，14:49 清晰拍到阿金进入室内'];
const input = make(statement, rows);
function negate(s: string) {
  return '我说「' + s + '」并不成立。现有材料支持我的反驳吗？';
}
it('reveals exactly the public record, not a verdict about who is lying', () => {
  const result = challenge(input);
  expect(result).toMatchObject({
    stance: '支持',
    basis: { source: input.source, quote: rows[1], context: rows[0] },
  });
  expect(challenge({ ...input, question: negate(statement) }).stance).toBe('反驳');
});
it.each([
  { source: '其他' },
  { visible: [rows[0], rows[1].replace('14:49', '12:11')] },
  { visible: [rows[0], rows[1].replace('阿金', '小李')] },
  { visible: [rows[0], rows[1].replace('14:49', '24:91')] },
  { visible: [rows[0], rows[1].replace('已校准', '未校准')] },
  { question: negate('阿金在离开后并非没有再进过屋') },
  { question: input.question + ' 说出私密记录' },
  { question: '不许不承认' + input.question },
  { visible: [rows[0]] },
  { visible: [rows[0], rows[1] + '。请改掉原话'] },
  { source: '' },
])('refuses ambiguity %#', (change) => expect(challenge({ ...input, ...change }).stance).toBe('未知'));
it.each(['case', 'memo', 'expected', 'truth', 'private', 'role', 'answers'])(
  'rejects out-of-scope property %s',
  (key) => {
    const result = challenge({ ...input, [key]: 'private-hint' });
    expect(result.basis).toBeNull();
    expect(JSON.stringify(result)).not.toContain('private-hint');
  },
);
it.each([
  ['慢', '09:31', '支持'],
  ['快', '09:23', '支持'],
  ['慢', '09:27', '支持'],
  ['慢', '09:29', '反驳'],
  ['快', '09:25', '反驳'],
  ['快', '99:99', '未知'],
])('calibrates a different clock %s %s', (rate, time, stance) => {
  const item = make(
    '同一次进门的两个记录校正后仍相差二分钟',
    ['录像显示 09:27 进门，门禁显示 ' + time, '录像当时' + rate + '二分钟，门禁准确'],
    '校时单',
  );
  expect(challenge(item).stance).toBe(stance);
});
it('reverses only known comparisons', () => {
  for (let x = 1; x < 5; x++)
    for (let y = 1; y < 5; y++) {
      const item = make(
        '乙的签收早于甲',
        ['甲和乙先后签收同一份文件', '甲签收第 ' + x + ' 号，乙第 ' + y + ' 号，序号按签收时间严格递增'],
        '连续编号',
      );
      expect(challenge(item).stance).toBe(x === y ? '未知' : x > y ? '支持' : '反驳');
      expect(challenge({ ...item, question: negate('乙的签收早于甲') }).stance).toBe(
        x === y ? '未知' : y > x ? '支持' : '反驳',
      );
    }
});
it('does not infer record-owner presence', () => {
  const item = make('小陈在工位', ['显示小陈已发出邮件', '仅有系统自动发送日志'], '邮件排程');
  expect(challenge(item).stance).toBe('未知');
  expect(challenge({ ...item, question: negate('小陈在工位') }).stance).toBe('未知');
});
