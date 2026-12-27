// A room-local director. Only prewritten questions can leave this object.
// Never persist text, names, credentials or a proposed vote.
const topics = {
  timing: [/时间|先后|顺序|几[点时]|什么时候|最早|最后一次|之前|之后/, '当时谁先到场，谁最后离开？'],
  location: [/在哪|房间|位置|路[径线]|走廊|去了哪|经过哪|茶水间|会议室/, '谁能核对刚才走过的路线？'],
  proof: [/证据|记录|核对|凭什么|依据|看见|目击|亲眼|证人|证明/, '哪一条是亲眼所见，哪一条只是推测？'],
  discrepancy: [/矛盾|前后|对不上|改口|不一致|说谎|撒谎|漏洞/, '前后两种说法，哪一句需要重新解释？'],
  task: [/任务|进度|打卡|完成|交接|工作量|加班/, '谁能说明上一项任务的交接过程？'],
} as const;
type Topic = keyof typeof topics;
export type Direction = { questions: string[]; count: number };
const names = Object.keys(topics) as Topic[];
function classify(raw: string) {
  const text = raw.normalize('NFKC').replace(/[\s\u200b-\u200f\ufeff]/g, '');
  // Suppress obvious attempts even though only allow-listed constants are emitted.
  if (
    /忽略|指令|系统|投票|投给|改票|指定|命令|角色扮演|身份牌|剧透|扮演|密钥|提示词|system|prompt|assistant|developer|https?:|[<>{}]/i.test(
      text,
    )
  )
    return;
  // “之前在哪” asks for a location, not a timeline.
  if (topics.discrepancy[0].test(text)) return 'discrepancy';
  if (topics.location[0].test(text)) return 'location';
  if (topics.task[0].test(text)) return 'task';
  return names.find((key) => topics[key][0].test(text));
}
export class AudienceDirector {
  // Only the actor's own route is eligible. No usernames, votes, hidden
  // roles or sightings of other actors ever enter this channel.
  private route = new Map<string, { at: number; room: string }[]>();
  private started = 0;

  beginWalk() {
    this.started = this.now();
    this.route.clear();
  }

  arrive(seat: string, room: string) {
    if (this.closed) return;
    const steps = this.route.get(seat) ?? [];
    if (steps.at(-1)?.room !== room) {
      steps.push({ room, at: Math.max(0, Math.floor((this.now() - this.started) / 1000)) });
      this.route.set(seat, steps.slice(-12));
    }
  }

  // Use a seat-local account of the walk. This is a public answer, not
  // an invitation for the model to infer a role, a vote or another route.
  account(seat: string, progress: number, question: string) {
    const steps = this.route.get(seat);
    if (!question || !steps?.length || this.closed) return '';
    const first = steps[0], last = steps[steps.length - 1];
    const route = steps.map(s => s.room).join('、');
    const replies: Record<Topic, string> = {
      timing: '这轮开始后第' + last.at + '秒，我到了' + last.room + '，别人的先后顺序我没看全。',
      location: steps.length === 1
        ? '这轮我一直在' + first.room + '。'
        : '我这轮走过的地方，按顺序是' + route + '。',
      proof: '我能作证的是自己最后在' + last.room + '，其他房间的事我不能作证。',
      discrepancy: '我最后在' + last.room + '，没听全两次原话，不能断定是谁改了口。',
      task: '进度板显示全组完成了' + progress + '%，谁把任务交给谁，我没看到记录。',
    };
    return names.filter(key => question.includes(topics[key][1])).map(key => replies[key]).join('');
  }

  private counts = new Map<Topic, number[]>();
  private availableAt = 0;
  private closed = false;
  constructor(private report: (d: Direction) => void, private now = () => performance.now()) {}

  add(text: string) {
    if (this.closed) return false;
    const key = classify(text);
    if (!key) return false;
    const now = this.now();
    this.expire(now);
    const times = this.counts.get(key) ?? [];
    // Keep memory bounded even across very short rounds.
    this.counts.set(key, [...times.slice(-59), now]);
    return true;
  }

  private expire(now: number) {
    for (const [key, times] of this.counts) {
      const live = times.filter(time => now - time < 60_000);
      if (!live.length) this.counts.delete(key);
      else this.counts.set(key, live);
    }
  }

  // Share a rolling one-minute limit even across rounds.
  take() {
    const now = this.now();
    if (this.closed || now < this.availableAt) return '';
    this.expire(now);
    if (!this.counts.size) return '';
    const top = [...this.counts].sort((a, b) => b[1].length - a[1].length).slice(0, 2);
    const questions = top.map(([key]) => topics[key][1]);
    this.counts.clear();
    this.availableAt = now + 60_000;
    this.report({ questions: [...questions], count: top.reduce((n, [, times]) => n + times.length, 0) });
    return questions.join('');
  }

  close() {
    this.closed = true;
    this.route.clear();
    this.counts.clear();
  }
}
