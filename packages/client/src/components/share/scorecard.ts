import { parseRecap, type PublicRecap } from '@furball/shared';
import { drawAiWatermark, AI_CONTENT_NOTICE } from '../../utils/aiLabel';

// Keep the canvas independent of room, profile, observations, messages and playback stores.
export type Scorecard =
  | { kind: 'classic'; winner: string; rounds: number; joined: number; retained: number }
  | { kind: 'deal'; grade: string; months: number; max: number }
  | { kind: 'stage'; title: string; seconds: number };

const outcomes: Record<string, string> = {
  cat: '打工人阵营胜利',
  dog: '资本家阵营胜利',
  neutral: '摸鱼阵营胜利',
  cat_win: '打工人阵营胜利',
  dog_win: '资本家阵营胜利',
  neutral_win: '摸鱼阵营胜利',
  company_a_win: 'A 公司胜利',
  company_b_win: 'B 公司胜利',
  none: '本场没有胜方',
};
const safeNumber = (x: number) =>
  Number.isFinite(x) && x >= 0 && x <= 999999 ? String(Math.round(x * 100) / 100) : '—';
export function cardCopy(input: Scorecard) {
  switch (input.kind) {
    case 'classic':
      return {
        mark: '01',
        label: '经典推理',
        edition: 'THE VERDICT',
        title: Object.hasOwn(outcomes, input.winner) ? outcomes[input.winner] : outcomes.none,
        stats: [
          [safeNumber(input.rounds), '工作日'],
          [safeNumber(input.joined), '入局'],
          [safeNumber(input.retained), '留任'],
        ],
        accent: '#94e1fa',
        scope: '仅含胜方、天数和人数，隐去姓名和发言。',
      };
    case 'deal':
      return {
        mark: '02',
        label: '裁了么',
        edition: 'THE DEAL',
        title: '谈判成绩单',
        stats: [
          [/^[SABCD]$/.test(input.grade) ? input.grade : '—', '模拟评级'],
          [safeNumber(input.months), '争取月数'],
          [safeNumber(input.max), '本局上限'],
        ],
        accent: '#ffc28c',
        scope: '仅含模拟评级和谈判月数。不含对话、个人资料或谈判建议。',
      };
    case 'stage':
      return {
        mark: '03',
        label: '班味单口',
        edition: 'ON STAGE',
        title:
          input.title.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() || '今夜单口',
        stats: [[safeNumber(Math.round(input.seconds)), '预计时长 · 秒']],
        accent: '#c9b6ff',
        scope: '仅含节目标题和预计时长。请检查标题是否含个人信息，不含台词和声音。',
      };
  }
}

export function fitTitle(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number) {
  const words =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text.slice(0, 512)),
          (x) => x.segment,
        )
      : Array.from(text.slice(0, 512));
  let i = 0;
  const lines: string[] = [];
  for (let line = 0; line < 2 && i < words.length; line++) {
    let str = '';
    while (i < words.length && ctx.measureText(str + words[i]).width <= width) str += words[i++];
    if (line === 1 && (i < words.length || text.length > 512)) {
      let rest = Array.from(str);
      while (rest.length && ctx.measureText(rest.join('') + '…').width > width) rest.pop();
      str = rest.join('') + '…';
    }
    lines.push(str.trim());
  }
  return lines;
}

export function boardCopy(data: Scorecard, value: unknown) {
  if (data.kind !== 'classic') return null;
  const board = parseRecap(value, data.rounds);
  if (!board) return null;
  return {
    heading: '公开表决 · ' + (board.removed + board.held) + ' 组',
    tally: '出局 ' + board.removed + ' 人　无人出局 ' + board.held + ' 组',
    events: board.latest.map((e) => '第 ' + e.day + ' 天 · ' + (e.result === 'out' ? '出局' : '无人出局')),
  };
}

export function drawCard(canvas: HTMLCanvasElement, data: Scorecard, wide: boolean, recap?: PublicRecap) {
  const card = cardCopy(data);
  const w = (canvas.width = wide ? 1920 : 1080),
    h = (canvas.height = wide ? 1080 : 1440);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  const c = ctx;
  const font = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  function text(s: string, x: number, y: number, px: number, color: string, bold = false, max = w - 160) {
    c.fillStyle = color;
    c.font = (bold ? '700 ' : '500 ') + px + 'px ' + font;
    c.fillText(s, x, y, max);
  }
  c.fillStyle = '#111724';
  c.fillRect(0, 0, w, h);
  const glow = c.createRadialGradient(
    wide ? 1540 : 550,
    wide ? 490 : 420,
    20,
    wide ? 1540 : 550,
    wide ? 490 : 420,
    wide ? 700 : 650,
  );
  glow.addColorStop(0, card.accent + '38');
  glow.addColorStop(1, card.accent + '00');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  text('OFFICE ZOO', 80, 105, 43, '#fafbff', true);
  text(card.edition, 80, 165, 25, card.accent, true);
  c.save();
  c.translate(wide ? 1490 : 540, wide ? 512 : 431);
  if (wide) c.scale(1.38, 1.38);
  c.lineWidth = 3;
  c.strokeStyle = card.accent + '44';
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    c.arc(0, 0, 158 + j * 34, 0, Math.PI * 2);
    c.stroke();
  }
  for (let j = 0; j < 60; j++) {
    c.rotate(Math.PI / 30);
    c.fillStyle = j % 5 ? '#ffffff50' : card.accent;
    c.fillRect(-2, -239, 4, j % 5 ? 9 : 19);
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = card.accent;
  c.lineWidth = 14;
  const path = (d: string) => c.stroke(new Path2D(d));
  if (data.kind === 'classic') {
    path('M-97 58 L-33 -55 M29 -58 L92 52 M-61 81 H54');
    for (const [x, y] of [
      [0, -86],
      [-96, 80],
      [96, 80],
    ]) {
      c.beginPath();
      c.arc(x, y, 34, 0, Math.PI * 2);
      c.fillStyle = '#162439';
      c.fill();
      c.stroke();
    }
  } else if (data.kind === 'deal') {
    path(
      'M-88 72 V-83 Q-88 -103 -68 -103 H65 Q85 -103 85 -83 V84 Q85 104 65 104 H-68 Q-88 104 -88 84 Z M-45 -54 H42 M-45 -12 H0 M-35 44 L-9 67 L49 14',
    );
  } else {
    path('M-98 -9 V9 M-60 -50 V50 M-20 -102 V102 M20 -62 V62 M60 -36 V36 M98 -14 V14');
  }
  c.restore();
  const y = wide ? 317 : 770;
  text(card.mark + '   /   ' + card.label, 80, y, 36, card.accent, true);
  c.font = '700 82px ' + font;
  const lines = fitTitle(c, card.title, wide ? 960 : 920);
  lines.forEach((s, i) => text(s, 80, y + 112 + i * 98, 82, '#f8f9ff', true, wide ? 960 : 920));
  const board = boardCopy(data, recap);
  const baseline = h - (board ? 446 : 330);
  c.fillStyle = '#ffffff40';
  c.fillRect(80, baseline, wide ? 960 : 920, 2);
  card.stats.forEach(([value, key], index) => {
    const x = 80 + index * 310;
    text(value, x, baseline + 113, 78, card.accent, true, 282);
    text(key, x, baseline + 169, 34, '#e5e9f2');
  });
  if (board) {
    const top = h - 222;
    c.fillStyle = '#1e3246';
    c.beginPath();
    if (typeof c.roundRect === 'function') c.roundRect(80, top, wide ? 960 : 920, 121, 21);
    else c.rect(80, top, wide ? 960 : 920, 121);
    c.fill();
    text(board.heading, 103, top + 44, 31, card.accent, true, 325);
    text(board.tally, 457, top + 44, 30, '#edf7ff', false, 502);
    text('最近', 103, top + 94, 27, '#c9d5e9');
    board.events.forEach((title, i) => text(title, 201 + i * 263, top + 94, 27, '#f8faff', true, 241));
  }
  text(AI_CONTENT_NOTICE, 80, h - 65, 29, '#bdc7da');
  drawAiWatermark(c, { w, h });
}
