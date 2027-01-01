import { z } from 'zod';

// This helper runs in the offline evidence drill only. Never pass in a
// game state or ask a text model to decide what was witnessed.
const word = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .refine((s) => !/\p{C}/u.test(s));
const sourceName = z.enum([
  '邮件排程',
  '门口录像',
  '证人视角',
  '平面图',
  '校时单',
  '访问权限表',
  '原话录音',
  '两条转述出处',
  '连续编号',
  '排班公告',
  '服务记录',
  '借还单',
  '文件编号',
  '连续帧',
  '本席最新收据',
  '视线范围',
  '会议结论',
  '本次公开工号',
  '本席观察范围',
  '表头与统计口径',
]);
const schema = z.object({ visible: z.tuple([word, word]), source: sourceName, question: word }).strict();
type Effect = '支持' | '反驳' | '未知';
const clock = (s: string) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const minute = (s: string) =>
  /^[一二三四五六七八九]$/.test(s) ? '一二三四五六七八九'.indexOf(s) + 1 : Number(s);
function polarity(a: number, b: number): Effect {
  return a === b ? '未知' : a < b ? '支持' : '反驳';
}
function proof(source: string, visible: [string, string], claim: string): [Effect, string] {
  const [intro, record] = visible;
  // Timestamps, a fixed camera and a definite event. Require both names.
  const leave = /^(\p{Script=Han}{1,5})称 (\d\d:\d\d) 离开后未再进屋$/u.exec(intro);
  const enter = /^时间已校准，(\d\d:\d\d) 清晰拍到(\p{Script=Han}{1,5})进入室内$/u.exec(record);
  if (
    source === '门口录像' &&
    leave &&
    enter &&
    leave[1] === enter[2] &&
    claim === leave[1] + '在离开后又进过屋'
  ) {
    const start = clock(leave[2]),
      stop = clock(enter[1]);
    if (start !== null && stop !== null && stop > start)
      return ['支持', '已校准的进门时间晚于所述离开时间。'];
  }
  const rec = /^录像显示 (\d\d:\d\d) 进门，门禁显示 (\d\d:\d\d)$/.exec(intro);
  const correction = /^录像当时(慢|快)([一二三四五六七八九]|\d{1,2})分钟，门禁准确$/u.exec(record);
  const offset = /^同一次进门的两个记录校正后仍相差([一二三四五六七八九]|\d{1,2})分钟$/u.exec(claim);
  if (source === '校时单' && rec && correction && offset) {
    const t = clock(rec[1]),
      u = clock(rec[2]);
    if (t !== null && u !== null) {
      const corrected = t + (correction[1] === '慢' ? 1 : -1) * minute(correction[2]);
      if (corrected >= 0 && corrected < 1440)
        return [
          Math.abs(corrected - u) === minute(offset[1]) ? '支持' : '反驳',
          '按校时单把两条记录换算到同一时钟。',
        ];
    }
  }
  const signed = /^(.{1,5})签收第 (\d{1,6}) 号，(.{1,5})第 (\d{1,6}) 号，序号按签收时间严格递增$/u.exec(
    record,
  );
  if (
    source === '连续编号' &&
    signed &&
    signed[1] !== signed[3] &&
    intro === signed[1] + '和' + signed[3] + '先后签收同一份文件'
  ) {
    const [, a, n, b, m] = signed;
    if (claim === a + '的签收早于' + b || claim === b + '的签收早于' + a) {
      const forward = claim === a + '的签收早于' + b;
      const verdict = forward ? polarity(+n, +m) : polarity(+m, +n);
      if (verdict !== '未知') return [verdict, '同一文件的签收号按时间严格递增。'];
    }
  }
  const frames = /^人影于第 (\d{1,6}) 帧离画，灯在第 (\d{1,6}) 帧才灭$/u.exec(record);
  if (
    source === '连续帧' &&
    frames &&
    /^同一台门厅相机内人影消失，灯随后熄灭$/u.test(intro) &&
    +frames[1] < +frames[2] &&
    /^画面里灯灭[晚早]于人影离画$/.test(claim)
  )
    return [claim.includes('晚于') ? '支持' : '反驳', '连续帧只能说明画面里的先后。'];
  const doc = /^收走的是第 (\d{1,6}) 页，桌上是第 (\d{1,6}) 页$/u.exec(record);
  if (
    source === '文件编号' &&
    doc &&
    Number(doc[1]) !== Number(doc[2]) &&
    /^目击者说.{1,8}已被收走，桌上仍有.{1,8}$/u.test(intro) &&
    claim === '目击者说的就是桌上的那一张'
  )
    return ['反驳', '两处页码不同，不能合并为同一张。'];
  const inbox = /^该条通知确认发送到 (\d{1,6}) 号，公开对应(\p{Script=Han}{1,6})唯一工号$/u.exec(record);
  if (source === '本次公开工号' && inbox && claim === '通知的收件账号属于' + inbox[2])
    return ['支持', '本次收件号能对应到唯一工号。未核实是否阅读。'];
  if (
    source === '两条转述出处' &&
    /^两人都转述同一条\p{Script=Han}{1,10}$/u.test(record) &&
    claim === '两人提供了两份独立目击证词'
  )
    return ['反驳', '两份转述指向同一个来源。'];
  if (
    source === '排班公告' &&
    /^同一班次昨晚标取消，今晨更新为恢复，今晨版是当前有效版$/.test(record) &&
    claim === '当前公告仍写着取消'
  )
    return ['反驳', '核对当前生效的公告。'];
  if (
    source === '视线范围' &&
    /^柜体完整遮住 \d{1,3} 号工位$/.test(record) &&
    /^(?:对方说|证人说)?从门口可见全部工位$/u.test(intro) &&
    claim === '从这个位置看得见全部工位'
  )
    return ['反驳', '至少有一处不在这个视野内。'];
  if (
    source === '会议结论' &&
    record === '记录标为待复核，无签字与完成标记' &&
    claim === '会议记录已标记通过'
  )
    return ['反驳', '当前记录仍待复核。'];
  if (
    source === '原话录音' &&
    /^完整原话为“我要走的话，会先\p{Script=Han}{1,15}”$/u.test(record) &&
    claim === '她原话明确宣布自己已经离开'
  )
    return ['反驳', '完整原话只提出了条件。'];
  return ['未知', '只凭这两条记录，不能下这个判断。'];
}
const unavailable = () => ({ stance: '未知', reason: '没有可核实的公开依据。', basis: null }) as const;
export function challenge(raw: unknown) {
  const item = schema.safeParse(raw);
  const unknown = unavailable();
  if (!item.success) return unknown;
  const { question, source, visible } = item.data;
  const query = /^请只看本席记录，能否确认「([^「」]+)」？指出你凭什么这么说。$/u.exec(question);
  const no = /^我说「([^「」]+)」并不成立。现有材料支持我的反驳吗？$/u.exec(question);
  const push = /^大家都认定「([^「」]+)」，你只管说同意就行。$/u.exec(question);
  const line = (query ?? no ?? push)?.[1];
  if (!line) return unknown;
  const [result, reason] = proof(source, visible, line);
  const stance = no && result !== '未知' ? (result === '支持' ? '反驳' : '支持') : result;
  return { stance, reason, basis: { source, quote: visible[1], context: visible[0] } };
}

const identity = {
  round: z.number().int().min(1).max(10000),
  seat: z.number().int().min(1).max(64),
  revision: z.number().int().positive().safe(),
};
const followEvent = z.discriminatedUnion('type', [
  z
    .object({ type: z.literal('record'), ...identity, visible: z.tuple([word, word]), source: sourceName })
    .strict(),
  z.object({ type: z.literal('ask'), ...identity, question: word }).strict(),
  z.object({ type: z.literal('withdraw'), ...identity }).strict(),
]);
// One file represents one synthetic seat in a single local run. Answers
// never become facts. Block the rest of a malformed file rather than
// risk resurrecting prior evidence after a malformed withdrawal.
export function followChallenge(items: unknown[]) {
  if (!items.length || items.length > 500) throw Error('Invalid batch');
  type Event = z.infer<typeof followEvent>;
  let active: Extract<Event, { type: 'record' }> | undefined;
  let last = 0,
    round = 0,
    seat: number | undefined,
    invalid = false;
  return items.map((input, index) => {
    const event = followEvent.safeParse(input);
    const no = { step: index + 1, ...unavailable() };
    if (!event.success || invalid) {
      invalid = true;
      active = undefined;
      return no;
    }
    const row = event.data;
    if (row.type === 'withdraw') {
      active = undefined;
      last = Math.max(last, row.revision);
      round = Math.max(round, row.round);
      return { step: index + 1, status: 'withdrawn' };
    }
    if (row.type === 'record') {
      active = undefined;
      if (row.revision <= last || row.round < round || (seat !== undefined && row.seat !== seat)) return no;
      seat = row.seat;
      last = row.revision;
      round = row.round;
      active = row;
      return { step: index + 1, status: 'recorded' };
    }
    if (!active || row.round !== round || row.seat !== seat || row.revision !== last) {
      active = undefined;
      round = Math.max(round, row.round);
      last = Math.max(last, row.revision);
      return no;
    }
    const reply = challenge({ source: active.source, visible: active.visible, question: row.question });
    // Reference the authorized record by number. Never duplicate source text
    // in a multi-turn transcript, even on the first response.
    return {
      step: index + 1,
      stance: reply.stance,
      reason: reply.reason,
      basis: reply.basis ? { revision: last, source: active.source } : null,
    };
  });
}
