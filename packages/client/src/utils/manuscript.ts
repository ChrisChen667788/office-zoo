export const topics = {
  overtime: '加班与周报',
  kpi: 'KPI 与 OKR',
  pua: '画饼',
  age: '35 岁',
  slacking: '摸鱼',
  jargon: '职场黑话',
  hr: '人事变动',
  boss: '老板与高管',
  meta: '行业自嘲',
};
export const regions = {
  '': '不限地区',
  beijing: '北京',
  shanghai: '上海',
  shenzhen: '深圳',
  hangzhou: '杭州',
  chengdu: '成都',
  overseas: '海外',
};
export type Manuscript = { title: string; text: string; tag: string; region: string; requestId?: string };
export const blank: Manuscript = { title: '', text: '', tag: 'overtime', region: '' };
export function topic(tag: string) {
  return Object.hasOwn(topics, tag) ? topics[tag as keyof typeof topics] : '职场';
}
export function regionName(region?: string) {
  return region && Object.hasOwn(regions, region) ? regions[region as keyof typeof regions] : '';
}
export function readDraft(key: string): Manuscript {
  try {
    const d = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (
      d &&
      typeof d.title === 'string' &&
      d.title.length <= 40 &&
      typeof d.text === 'string' &&
      d.text.length <= 800 &&
      Object.hasOwn(topics, d.tag) &&
      Object.hasOwn(regions, d.region)
    ) {
      return {
        title: d.title,
        text: d.text,
        tag: d.tag,
        region: d.region,
        requestId:
          typeof d.requestId === 'string' && /^[a-z0-9_-]{16,64}$/i.test(d.requestId)
            ? d.requestId
            : undefined,
      };
    }
  } catch {
    /* Storage may be unavailable. */
  }
  return blank;
}
export function draftProblem(d: Manuscript) {
  const title = d.title.trim().length,
    text = d.text.trim().length;
  if (title < 4 || title > 40) return 'title';
  if (text < 30 || text > 800) return 'text';
  return null;
}
export function receiptId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
}
