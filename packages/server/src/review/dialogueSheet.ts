import { createHash } from 'node:crypto';
import { z } from 'zod';
import { captions } from '../../../client/src/first-show/performance';
import { english } from '../../../client/src/first-show/translation';
import actor from '../../../client/src/first-show/actor';
import { boarding, story, rideNext, reply } from '../../../client/src/first-show/story';

type Context = [string, string, string, string];
const point = (speaker: string, listener: string, relationship: string, direction: string): Context => [
  speaker,
  listener,
  relationship,
  direction,
];
const manager = point('经理', '周屿', '上级称下属「小周」', '复述经理的话，指令针对周屿。');
const boss = point('周屿', '经理', '下属对上级', '举手想发言，别把灯拟人化为听者。');
const digital = point('数字替身', '周屿', '程序对使用者，以「您」称呼', '播报记录，保持机器的礼貌。');
const toBot = point('周屿', '数字替身', '使用者对程序', '质疑程序查到的记录。');
const quoted: Record<number, Context> = {
  4: manager,
  5: boss,
  6: manager,
  14: boss,
  15: manager,
  22: point(
    '周屿与数字替身',
    '数字替身与周屿',
    '一问一答，后半句的「您」指周屿',
    '同一拍内有两人，先诧异再平静回答。',
  ),
  23: point('数字替身', '周屿', '模仿周屿在会议中用的敬称', '引述三句惯用语，错屏幕指会议里的分享者。'),
  24: toBot,
  25: digital,
  26: digital,
  28: point('会议纪要', '周屿', '系统提醒', '手机收到通知，新任务给小周。'),
  29: point('会议纪要', '周屿', '系统提醒', '截止时间在后半拍揭示。'),
  30: manager,
  32: point('经理', '数字替身', '把替身误作小周', '要求把动作做大。'),
  41: point('周屿', '父亲', '儿子叫「爸」', '医院门口，看向长椅边的书包。'),
  42: point('父亲', '周屿', '父亲对儿子，用「你」', '先让包休息，再让儿子坐下喘气。'),
  44: point('周屿', '新同事', '同事之间', '拦住刚要起身的新同事。'),
  46: point('周屿', '同事们', '向全屋告别', '挥手离场。'),
  47: manager,
  50: point('经理', '周屿', '上级第一次主动请求同行', '把手伸进电梯，先报车次再请他留座。'),
  51: point('周屿', '经理', '下属仍称「您」，此刻由他照顾经理', '让出里面的位置，留到后半拍再提电梯灯。'),
};
function direction(line: number, part: number): Context {
  if (line === 13 && part === 2) return manager;
  if (line === 34 && part === 2)
    return point('未署名同事', '数字替身', '旁听者小声插话', '别给这句话安上经理的名字。');
  if (line === 37)
    return part === 1
      ? point('经理', '新同事', '工作场合致谢', '感谢身边站起来的人。')
      : point('新同事', '经理', '职场礼貌', '回应致谢，随后离开。');
  return quoted[line] ?? point('周屿', '观众', '台上自述', '按台词中的视角讲述，不替场外人补话。');
}
function row(
  id: string,
  scene: string,
  source: string,
  at: number,
  end: number,
  from: string,
  to: string,
  context: Context,
) {
  const [speaker, listener, relationship, action] = context;
  if (!source.trim() || !scene || context.some((v) => !v.trim()) || !(end > at)) throw Error('incomplete');
  return {
    id,
    scene,
    source,
    startMs: Math.round(at * 1000),
    availableMs: Math.round(end * 1000) - Math.round(at * 1000),
    performer: '周屿',
    speaker,
    listener,
    relationship,
    action,
    original: from,
    reference: to,
  };
}
function lines() {
  const counts = new Map<number, number>();
  if (english.length !== captions.length) throw Error('timing');
  const list = captions.map(({ index, text, at, end, prop }, i) => {
    const k = index + 1,
      part = (counts.get(k) ?? 0) + 1;
    counts.set(k, part);
    const ctx: Context = [...direction(k, part)];
    if (prop) ctx[3] += ' 提示物 · ' + prop;
    return row(
      'stage-' + k + '-' + part,
      '会议室的灯',
      'show.ts / ' + k + ' · ' + part,
      at,
      end,
      text,
      english[i],
      [...ctx],
    );
  });
  const seen = new Set<number>();
  function add(scene: string, n: number, hint: string) {
    const voice = actor[n];
    if (!voice || voice.silent || seen.has(n)) return;
    seen.add(n);
    const sc = story[scene];
    list.push(
      row(
        'bus-' + n,
        '晚班车',
        'actor.ts / ' + n + ' · ' + scene,
        voice.at,
        voice.end,
        voice.text,
        '',
        point('周屿', '玩家', hint, (sc?.direction ?? '翻过工牌，看背面的车票。') + ' ' + (sc?.beat ?? '')),
      ),
    );
  }
  const walk = (scene: string, ride: typeof boarding, path: string[]) => {
    if (path.includes(scene)) return;
    const state = rideNext(ride, scene);
    const take = reply(scene, state);
    if (scene !== 'quiet')
      add(
        scene,
        take,
        (
          {
            0: '初遇，借背包开场',
            1: '同行，提起父亲',
            7: '玩家看前门，周屿看后门',
            8: '两人均未记录上车数',
            10: '两人签字，保留车站',
            11: '查了原表，尚未计数',
            12: '只补表头',
            15: '玩家先质疑过统计口径，后来数到一人',
            16: '玩家数到一人后选择明晚复核',
          } as Record<number, string>
        )[take] ?? '临时同行，面向身边的玩家',
      );
    for (const [, target] of story[scene].choices) walk(target, state, [...path, scene]);
  };
  walk('seat', boarding, []);
  add('badge', 14, '玩家主动查看工牌，父亲是被提及的人');
  return list;
}
const digest = (s: unknown) => createHash('sha256').update(JSON.stringify(s)).digest('hex');
const design = lines();
const revision = digest(design);
export function newSheet() {
  return {
    format: 'office-dialogue-v1',
    revision,
    rows: design.map((cue) => ({ ...cue, translation: cue.reference, status: 'draft', note: '' })),
  };
}
const content = z
  .string()
  .max(1000)
  .refine((t) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(t));
const entry = z
  .object({ translation: content, status: z.enum(['draft', 'return', 'review']), note: content })
  .passthrough();
const input = z
  .object({ format: z.literal('office-dialogue-v1'), revision: z.string(), rows: z.array(entry).max(500) })
  .strict();
export function verifySheet(book: unknown) {
  const parsed = input.safeParse(book);
  if (!parsed.success) return { ready: false, errors: ['format'] };
  const { data } = parsed;
  if (data.revision !== revision || data.rows.length !== design.length)
    return { ready: false, errors: ['version'] };
  const errors: string[] = [];
  const review = [];
  for (const [i, item] of data.rows.entries()) {
    const origin = design[i];
    const { translation, status, note, ...fixed } = item;
    const keys = Object.keys(origin) as (keyof typeof origin)[];
    if (Object.keys(fixed).length !== keys.length || keys.some((k) => origin[k] !== fixed[k])) {
      errors.push(origin.id + ' · source');
      continue;
    }
    if (status === 'return' && !note.trim()) errors.push(origin.id + ' · reason');
    if (status === 'review' && !translation.trim()) errors.push(origin.id + ' · translation');
    if (status !== 'draft')
      review.push({
        id: origin.id,
        status,
        listener: origin.listener,
        note,
        translation: status === 'review' ? translation : origin.original,
      });
  }
  if (errors.length) return { ready: false, errors };
  return { ready: true, revision, review, drafts: data.rows.length - review.length, errors };
}
