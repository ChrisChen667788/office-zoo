import type { PlayerState } from '@furball/shared';
export type Observation = { round: number; targetId: string; prompt: string; line: string };
export function collectObservations(round: number, people: readonly PlayerState[]) {
  const alive = people.filter((p) => p.isAlive);
  const clues = new Map<string, Observation>();
  if (alive.length < 2) return clues;
  // Ring order varies by round. There is no role, faction or hidden objective in
  // an observation, only a dated location from the shared board before movement.
  const step = 1 + ((round - 1) % (alive.length - 1));
  alive.forEach((p, i) => {
    const other = alive[(i + step) % alive.length];
    const room = other.position.room;
    const target = other.name;
    if (!room || !target) return;
    const topic = [
      target + '后来去了哪儿？',
      '有人能证实吗？',
      '谁记得当时的先后顺序？',
      '这和你说的路线对得上吗？',
    ][i % 4];
    const opener = ['我留意了一下工位图', '先对一下时间', '我只说我看到的', '有个细节我没想通'][i % 4];
    clues.set(p.id, {
      round,
      targetId: other.id,
      prompt: '第 ' + round + ' 轮开始时，工位图显示' + target + '在' + room + '。之后的位置未知。',
      line: opener + '，这轮刚开始时，图上' + target + '还在' + room + '。' + topic,
    });
  });
  return clues;
}
export function testimonyTable(
  config: { testimony?: boolean; mode?: string; locale?: string; companyPackId?: string },
  classic: boolean,
) {
  return (
    classic &&
    config.testimony === true &&
    config.mode !== 'dual' &&
    config.locale === 'zh' &&
    !config.companyPackId
  );
}

// Read only an already published ballot. Never store a target, speaker or vote.
export class TestimonyDirector {
  private latest = 0;
  private unresolved = 0;
  private next?: string;

  observe(round: number, votes: readonly string[], eliminated?: string) {
    if (round <= this.latest) return;
    if (round !== this.latest + 1) this.unresolved = 0;
    this.latest = round;
    this.next = undefined;
    const tally = new Map<string, number>();
    for (const v of votes) if (v && v !== 'skip') tally.set(v, (tally.get(v) ?? 0) + 1);
    const peak = Math.max(0, ...tally.values());
    this.unresolved = eliminated && eliminated !== 'skip' ? 0 : this.unresolved + 1;
    if (this.unresolved >= 2) {
      this.next =
        peak === 0
          ? '先别猜身份。谁能说出刚开局时，自己旁边坐着谁？'
          : '两轮都没定论。谁能找出两份证词对不上的地方？';
      this.unresolved = 0;
    } else if (peak >= 3) {
      this.next = '先替被怀疑的人想一想。哪条证据也可能有别的解释？';
    }
  }

  question(round: number) {
    return round === this.latest + 1 ? this.next : undefined;
  }
}

// Lexical proxies for review, not a judgement about the truth of a claim.
// Aggregate only, never log speech, private clues or participant identities.
export function mentionStats(
  lines: readonly { playerId: string; playerName: string; text: string }[],
  clues: ReadonlyMap<string, Observation>,
) {
  const names = new Map(lines.map((s) => [s.playerId, s.playerName]));
  let eligible = 0,
    mentions = 0,
    responses = 0;
  const previous = new Set<string>();
  for (const line of lines) {
    const target = names.get(clues.get(line.playerId)?.targetId ?? '');
    if (target) {
      eligible++;
      if (line.text.includes(target)) mentions++;
    }
    if ([...previous].some((name) => name && line.text.includes(name))) responses++;
    previous.add(line.playerName);
  }
  return { eligible, mentions, opportunities: Math.max(0, lines.length - 1), responses };
}
