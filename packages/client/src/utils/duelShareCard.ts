import { PERSONALITY_LABELS_LITE } from '../constants/personalityLabels';
import { hasVotes, type Scores } from './duel';

// The exported snapshot leaves out browser identifiers, invite URLs and unjoined games.
export async function generateDuelShareCard(s: Scores, zh = true): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  if (!c) throw Error();
  const mint = '#99eed4',
    gold = '#ffce93',
    paper = '#f5f6ff',
    muted = '#bdc9db';
  const bg = c.createLinearGradient(0, 0, 920, 1150);
  bg.addColorStop(0, '#274455');
  bg.addColorStop(0.5, '#161c2b');
  bg.addColorStop(1, '#221e35');
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 1350);
  const print = (text: string, x: number, y: number, size: number, color = paper, width = 880) => {
    c.font = '650 ' + size + 'px system-ui, sans-serif';
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  };
  const label = (id: string) => (zh ? PERSONALITY_LABELS_LITE[id].label : id.replaceAll('_', ' '));
  const active = hasVotes(s);
  print('OFFICE ZOO     /     1 × 1', 70, 102, 37, mint);
  print(s.leadersWeekKey, 760, 102, 36, muted, 245);
  print(zh ? '谁更懂同事？' : 'Who knows the team?', 70, 224, 76);
  c.textAlign = 'center';
  print(active ? s.hostScore + ' : ' + s.guestScore : '– : –', 540, 422, 144);
  c.textAlign = 'left';
  [s.perPickHost, s.perPickGuest].forEach((rows, i) => {
    const x = 62 + i * 494;
    const tone = i ? gold : mint;
    print(i ? (zh ? '应邀方' : 'Guest') : zh ? '发起方' : 'Host', x + 18, 536, 46, tone);
    rows.forEach((p, n) => {
      const y = 585 + 198 * n;
      c.fillStyle = '#ffffff0f';
      c.beginPath();
      c.roundRect(x, y, 458, 178, 26);
      c.fill();
      print(p.rat, x + 25, y + 66, 46, paper, 175);
      print(label(p.personality), x + 214, y + 66, 35, paper, 218);
      print(
        p.matched
          ? zh
            ? '猜中  +1'
            : 'Match  +1'
          : p.currentDominant
            ? (zh ? '榜首   ' : 'Top   ') + label(p.currentDominant)
            : zh
              ? '待投票'
              : 'No votes',
        x + 25,
        y + 134,
        34,
        p.matched ? tone : muted,
        406,
      );
    });
  });
  print(
    zh ? '本周比分快照   /   随性格榜投票变化' : 'Weekly snapshot   /   Scores change with votes',
    75,
    1274,
    33,
    muted,
    936,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error())), 'image/png'),
  );
}
