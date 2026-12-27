// Visible practice cues derived from the player's words, never an estimate of
// a real person's intentions. They do not overwrite the model's four scores.
const cues = {
  opening: '开场',
  terms: '确认条件',
  date: '明确时间',
  record: '索要记录',
  proposal: '提出方案',
  pressure: '施压',
  open: '继续沟通',
  repeat: '重复原话',
};
export type NegotiationCue = {
  currentTactic: keyof typeof cues;
  defensiveness: number;
  before: number;
  reason: string;
};
export function practiceLabel(tactic: NegotiationCue['currentTactic']) {
  return cues[tactic];
}
export function isPracticeCue(x: unknown): x is NegotiationCue {
  const p = x as NegotiationCue;
  return (
    !!p &&
    typeof p.currentTactic === 'string' &&
    Object.hasOwn(cues, p.currentTactic) &&
    [p.before, p.defensiveness].every((n) => Number.isInteger(n) && n >= 0 && n <= 100) &&
    typeof p.reason === 'string' &&
    p.reason.length > 0 &&
    p.reason.length <= 90
  );
}
function classify(text: string): [NegotiationCue['currentTactic'], number, string] {
  if (/威胁|你给我等着|走着瞧|不然就|否则我就|曝光你|等着瞧/.test(text))
    return ['pressure', 10, '出现了施压措辞，对方更倾向于防守。'];
  if (/书面|邮件|考核记录|复印件|会议纪要|白纸黑字|签收|盖章/.test(text))
    return ['record', -8, '你提出了可留存的材料，双方有了核对依据。'];
  if (/(?:周|星期)[一二三四五六日天]|今天|明天|下周|\d{1,2}[月日号点]|交接日期|截止时间/.test(text))
    return ['date', -6, '你说出了要核对的具体时间。'];
  if (/要不|能否改|建议|不如|另一种|折中|分两次|如果.{1,45}(?:就|可以|那么)/.test(text))
    return ['proposal', -7, '你提出了可以继续讨论的方案。'];
  if (/怎么[算定]|依据|标准|明细|请确认|确认一下|具体条件|多少/.test(text))
    return ['terms', -4, '你要求对方说清条件或计算依据。'];
  return ['open', 0, '这句话未触发本局的时间、材料、条件或方案提示。'];
}
export function practiceCue(personality: 'rookie' | 'veteran' | 'demon', lines: string[]): NegotiationCue {
  const start = { rookie: 40, veteran: 55, demon: 70 }[personality];
  let current: NegotiationCue = {
    currentTactic: 'opening',
    before: start,
    defensiveness: start,
    reason: '开局阻力由本局 HR 的难度决定。',
  };
  const seen = new Set<string>();
  for (const raw of lines) {
    const line = raw.trim().replace(/[\s、。，！？,.!?]/g, '');
    const [kind, delta, reason] = classify(line);
    const before = current.defensiveness;
    current = seen.has(line)
      ? { before, currentTactic: 'repeat', defensiveness: before, reason: '这句话之前说过，换个角度再试。' }
      : { before, currentTactic: kind, defensiveness: Math.max(0, Math.min(100, before + delta)), reason };
    seen.add(line);
  }
  return current;
}
