import { describe, expect, it } from 'vitest';
import { blank, draftProblem } from '../manuscript';
import { blankRow, cleanRows, rosterIssues, unpack } from '../pack';
import { mergeResults, names, styles, trend, decodePrefs } from '../weeklyDraft';

describe('editing in the studio', () => {
  it('uses trimmed title and text lengths, including exact boundaries', () => {
    const sample = { ...blank, title: '四个字符', text: '会'.repeat(30) };
    expect(draftProblem({ ...sample, title: '  三个字 ' })).toBe('title');
    expect(draftProblem({ ...sample, text: '会'.repeat(29) + ' ' })).toBe('text');
    expect(draftProblem(sample)).toBeNull();
    expect(draftProblem({ ...sample, text: '会'.repeat(801) })).toBe('text');
  });
  it('points to the first collision and omits unchosen roster properties', () => {
    const rows = ['小东', ' 小东 ', '', '小南'].map((name) => ({ ...blankRow(), name }));
    expect(rosterIssues(rows)).toEqual(['', '与第 1 人重名', '请填昵称', '']);
    expect(JSON.parse(JSON.stringify(cleanRows(rows)[1]))).toEqual({ name: '小东' });
  });
  it('rejects broken packs and normalizes optional fields on import', () => {
    const pack = {
      packId: 'pack-id',
      name: '周会',
      ownerUserId: 'owner',
      npcs: Array.from({ length: 6 }, (_, i) => ({ ...blankRow(), name: String(i) })),
    };
    expect(() => unpack({ pack: { ...pack, npcs: [] } })).toThrow();
    expect(
      unpack({ pack: JSON.parse(JSON.stringify({ ...pack, npcs: cleanRows(pack.npcs) })) }).npcs,
    ).toEqual(pack.npcs);
  });
});
describe('weekly editions', () => {
  const cards = styles.map((style) => ({
    style,
    text: '同一周的四种写法',
    label: names[style],
    emoji: '',
    error: false,
  }));
  it('places sparse results by style and replaces only the retried card', () => {
    const before = mergeResults([cards[3], cards[0], cards[2]]);
    expect(before[1].error).toBe(true);
    const after = mergeResults([cards[1], { ...cards[0], text: '不应覆盖' }], before, 'pua');
    expect(after).toEqual(cards);
    expect(after[0]).toBe(before[0]);
  });
  it('cannot export an upstream failure as a legitimate edition', () => {
    for (const text of [' ', '[生成失败]']) expect(mergeResults([{ ...cards[0], text }])[0].error).toBe(true);
  });
  it('orders dates before accumulating, combines a day and keeps snapshots independent', () => {
    const days = trend([
      { style: 'direct', ts: 86400001 },
      { style: 'posh', ts: 3 },
      { style: 'direct', ts: 1 },
    ]);
    expect(days.map((d) => [d.date, d.values.posh, d.values.direct])).toEqual([
      ['1970-01-01', 1, 1],
      ['1970-01-02', 1, 2],
    ]);
    expect(trend([])).toEqual([]);
  });
  it('drops out-of-range dates instead of crashing the chart', () => {
    const prefs = decodePrefs({
      total: 1,
      counts: { alibaba: 1, pua: 0, direct: 0, posh: 0 },
      dominantStyle: null,
      dominantLabel: null,
      events: [{ ts: 1e19, style: 'alibaba' }],
    });
    expect(prefs.events).toEqual([]);
  });
});
