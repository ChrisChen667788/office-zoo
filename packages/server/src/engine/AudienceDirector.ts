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
  return names.find((key) => topics[key][0].test(text));
}
export class AudienceDirector {
  private counts = new Map<Topic, number>();
  private next: Direction | null = null;
  private interval?: ReturnType<typeof setInterval>;
  private closed = false;
  constructor(private report: (d: Direction) => void) {}
  add(text: string) {
    if (this.closed) return false;
    const key = classify(text);
    if (!key) return false;
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    if (!this.interval) {
      this.interval = setInterval(() => this.flush(), 60_000);
      this.interval.unref?.();
    }
    return true;
  }
  private flush() {
    // Expire even when no new topic was submitted.
    this.next = null;
    if (this.closed || !this.counts.size) {
      clearInterval(this.interval);
      this.interval = undefined;
      return;
    }
    const top = [...this.counts].sort((a, b) => b[1] - a[1]).slice(0, 2);
    this.counts.clear();
    this.next = { questions: top.map(([key]) => topics[key][1]), count: top.reduce((n, [, c]) => n + c, 0) };
    this.report({ ...this.next, questions: [...this.next.questions] });
  }
  take() {
    const current = this.next;
    this.next = null;
    return current?.questions.join('') ?? '';
  }
  close() {
    this.closed = true;
    this.counts.clear();
    this.next = null;
    clearInterval(this.interval);
    this.interval = undefined;
  }
}
