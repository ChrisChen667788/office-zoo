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
