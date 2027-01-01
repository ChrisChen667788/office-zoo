// Scripted actor cues. Personal choices live only in the mounted scene.
export interface Scene {
  name: string;
  beat: string;
  direction: string;
  line: number;
  choices: [string, string][];
}
export const story: Record<string, Scene> = {
  seat: {
    name: '空着的座位',
    beat: '18:04　·　后排',
    direction: '他弯腰，冲座位上那个瘪背包小声说了句“借过”。',
    line: 0,
    choices: [
      ['坐下，问问那个包', 'bag'],
      ['站着聊，先看排班表', 'list'],
      ['我想静一静', 'quiet'],
    ],
  },
  bag: {
    name: '包也得歇会儿',
    beat: '18:05　·　后排',
    direction: '他忍着笑，抱起包。拉链上挂着一张用铅笔画了圈的环线车票。',
    line: 1,
    choices: [['票背上写着什么？', 'list']],
  },
  list: {
    name: '末站，要划掉吗？',
    beat: '18:09　·　排班表',
    direction: '这班车绕回起点前，会停一次旧厂门口。周屿的撤站申请还差一个签名。',
    line: 2,
    choices: [
      ['你数的是哪一边？', 'doubt'],
      ['我们分头数一趟', 'split'],
      ['把原表给我看看', 'sheet'],
    ],
  },
  doubt: {
    name: '那支笔停了',
    beat: '18:10　·　核对',
    direction: '他接过笔，却一直没写。',
    line: 3,
    choices: [
      ['我去看前门', 'split'],
      ['先查原表', 'sheet'],
    ],
  },
  split: {
    name: '你看前门',
    beat: '18:12　·　末站前',
    direction: '他从包上解下今晚的票，沿折痕撕成两半。左半给你，右半留给自己。',
    line: 4,
    choices: [['记下刚上车的乘客', 'count']],
  },
  count: {
    name: '两半车票',
    beat: '18:14　·　末站',
    direction: '前门上来一个拎着饭盒的人。你画了一竖。周屿把他的半张票摊开，一片空白。',
    line: 7,
    choices: [['把两半拼回去', 'choice']],
  },
  sheet: {
    name: '表头只有三个字',
    beat: '18:11　·　调度表',
    direction: '他用指腹顺着表格一行行划过去。到了纸边，手指还往右挪了一格。',
    line: 5,
    choices: [
      ['补上统计缺项', 'blank'],
      ['趁还没进站，分头数', 'split'],
    ],
  },
  blank: {
    name: '缺一列，不是零',
    beat: '18:15　·　修订',
    direction: '车已经驶离站台。你补上“上车数”一栏。他拿橡皮擦掉了习惯性写下的零。',
    line: 8,
    choices: [
      ['只改表，不猜人数', 'signed'],
      ['请他先撤回申请', 'wait'],
    ],
  },
  choice: {
    name: '这五分钟算谁的？',
    beat: '18:15　·　修订',
    direction: '周屿拿指腹按住车票中间的裂缝。过了一会儿，他把那份申请反扣在膝盖上。',
    line: 9,
    choices: [
      ['一起签字，保留末站', 'keep'],
      ['先不下结论，再查一晚', 'wait'],
    ],
  },
  keep: {
    name: '明晚，这里还会停',
    beat: '回执　·　留站试行',
    direction: '他把车票拼好，收在了工牌背面。你们各自在那一竖旁签了名。',
    line: 10,
    choices: [],
  },
  wait: {
    name: '申请已经撤回',
    beat: '回执　·　明晚复查',
    direction: '他划掉了“撤站”两个字，把铅笔削尖，收回包里。',
    line: 11,
    choices: [],
  },
  signed: {
    name: '少填了一个零',
    beat: '回执　·　补齐表头',
    direction: '他签完名，在刚补的空格上画了个小小的问号。',
    line: 12,
    choices: [],
  },
  quiet: {
    name: '让包也坐一会儿',
    beat: '后排　·　安静同行',
    direction: '车厢暗下来。他把包往里挪了挪，没再问你。你可以随时下车。',
    line: 13,
    choices: [],
  },
};
export function cueAt<T extends { at: number }>(lines: T[], time: number) {
  let i = lines.length - 1;
  while (i > 0 && lines[i].at > time) i--;
  return i;
}
export const timecode = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((x) => String(x).padStart(2, '0')).join(':');

export type Ride = { bag: boolean; questioned: boolean; counted: boolean; sawCard: boolean };
export const boarding: Ride = { bag: false, questioned: false, counted: false, sawCard: false };
export function rideNext(previous: Ride, to: string): Ride {
  if (to === 'seat' || to === 'exit' || to === 'quiet') return boarding;
  return {
    ...previous,
    bag: previous.bag || to === 'bag',
    questioned: previous.questioned || to === 'doubt',
    counted: previous.counted || to === 'count',
    sawCard: previous.sawCard || to === 'badge',
  };
}
export function reply(page: string, ride: Ride) {
  return rideLine(page, ride, story[page]?.line);
}
export function rideLine(page: string, ride: Ride, base: number) {
  if (page === 'wait' && ride.counted) return 16;
  if (page === 'keep' && ride.questioned) return 15;
  return base;
}
export function receipt(page: string, ride: Ride, detailOn = false) {
  if (!['keep', 'wait', 'signed'].includes(page)) return [];
  const outcome =
    page === 'keep'
      ? '两人署名 · 留站试行'
      : page === 'signed'
        ? '只补表头 · 人数待查'
        : '申请撤回 · 明晚复核';
  const note = detailOn && page === 'wait'
    ? ride.counted
      ? '前门上车 1 人　后门下车 0 人'
      : '上车人数未核实　下车 0 人'
    : ride.counted ? '上车 1 人　下车 0 人' : '上车人数未核实';
  const detail = ride.questioned
    ? '他把笔还给你。笔帽上多了一圈细细的牙印。'
    : ride.sawCard
      ? '他把旧车票翻过来。“正面给公司看，背面，留给我爸。”'
      : '';
  return [
    outcome,
    note,
    detail,
    ride.bag ? '他掂了掂包，冲你眨了下眼。“歇够了，走吧。”' : '',
  ].filter(Boolean);
}
export function rideFrame(page: string, card: boolean) {
  if (card || ['list', 'doubt', 'sheet', 'blank'].includes(page)) return 0;
  if (['split', 'count'].includes(page)) return 1;
  if (['bag', 'keep', 'signed'].includes(page)) return 2;
  if (['quiet', 'choice', 'wait', 'exit'].includes(page)) return 3;
  return -1;
}

// Optional marginalia belong only to the current withdrawal receipt.
export function ticketNote(page: string, ride: Ride) {
  if (page !== 'wait') return undefined;
  return ride.counted
    ? {
        direction: '他把两半票对齐，铅笔尖在你画的那一竖旁停了停。',
        note: '你在前门画的那一竖，我留着。明晚我站前门。',
      }
    : {
        direction: '他在新添的一栏画了个方框，把橡皮也收进笔袋。',
        note: '你说那格该空着。我把橡皮也装上了。',
      };
}

// Only public observations, never the private side of the slip. A single
// passenger is evidence for this run, not for the missing fortnight.
export function rideEvidence(page: string, ride: Ride) {
  if (!['wait', 'keep', 'signed'].includes(page)) return;
  if (ride.counted && page !== 'signed') return {
    source: '两半车票',
    finding: '前门上来一个拎饭盒的人。你画了一竖，后门没人下车。',
    pending: page === 'wait' ? '明晚换个门数，看看还有谁。' : '这趟有人上车，之前两周还得另查。',
  };
  if (!ride.counted && page !== 'keep') return {
    source: '调度原表',
    finding: '原表只记了下车人数。上车人数未核实，那一格得空着。',
    pending: page === 'wait' ? '明晚对着两个门，把漏掉的那一列补上。' : '先改好表头，别替没看见的那趟车填数。',
  };
}
