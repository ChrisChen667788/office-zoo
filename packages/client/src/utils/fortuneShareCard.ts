import type { FortuneCard } from '@furball/shared';
export const tags = {
  grind: '加班赶工',
  slack: '摸鱼存活',
  snark: '阴阳话术',
  social: '社交内卷',
  survive: '苟住为先',
  escape: '撤退避险',
};
export const grade = (score: number) =>
  score >= 80 ? '大吉' : score >= 60 ? '小吉' : score >= 40 ? '中平' : score >= 20 ? '小凶' : '大凶';
export function validCard(c: FortuneCard) {
  return (
    c &&
    [c.id, c.title, c.subtitle, c.advice, c.microAction].every((s) => typeof s === 'string' && s.length) &&
    Number.isFinite(c.vibeScore) &&
    Object.hasOwn(tags, c.tag) &&
    Array.isArray(c.gradient) &&
    c.gradient.length === 2 &&
    c.gradient.every((s) => /^#[a-f0-9]{6}$/i.test(s))
  );
}
export function readDeck(data: { deck: FortuneCard[] }) {
  if (!Array.isArray(data.deck) || !data.deck.length || !data.deck.every(validCard)) throw Error();
  return data.deck;
}
export async function generateFortuneShareCard(
  card: FortuneCard,
  date: string | undefined,
  seal: SVGSVGElement,
) {
  const el = document.createElement('canvas');
  el.width = 1080;
  el.height = 1350;
  const ctx = el.getContext('2d')!;
  const bg = ctx.createRadialGradient(540, 362, 36, 540, 362, 860);
  bg.addColorStop(0, card.gradient[0] + '68');
  bg.addColorStop(0.52, card.gradient[1] + '27');
  bg.addColorStop(1, '#101420');
  ctx.fillStyle = '#101420';
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  const gold = '#ffdfa5';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, 996, 1266);
  const img = new Image(),
    svg = seal.cloneNode(true) as SVGSVGElement;
  svg.setAttribute('width', '840');
  svg.setAttribute('height', '630');
  img.src =
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  ctx.drawImage(img, 218, 122, 644, 483);
  ctx.textAlign = 'center';
  function text(s: string, y: number, size: number, color = gold) {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillText(s, 540, y, 880);
  }
  text('OFFICE ZOO    /    班味占卜    ·    ' + (date || '牌库选摘'), 116, 32);
  text(card.title, 692, 82, '#fff7ef');
  text(card.subtitle, 765, 40, '#fff7ef');
  text(grade(card.vibeScore) + '    ' + card.vibeScore + '   /   100     ·     ' + tags[card.tag], 851, 38);
  ctx.fillRect(430, 909, 220, 2);
  text('五分钟小事', 990, 37);
  let y = 1075,
    line = '';
  for (const ch of card.microAction) {
    if (ctx.measureText(line + ch).width > 842) {
      text(line, y, 37, '#fff7ef');
      line = '';
      y += 53;
    }
    line += ch;
  }
  text(line, y, 37, '#fff7ef');
  text('仅供娱乐     ✦     OFFICE ZOO', 1260, 28);
  return new Promise<Blob>((resolve, reject) =>
    el.toBlob((b) => (b ? resolve(b) : reject(Error())), 'image/png'),
  );
}
