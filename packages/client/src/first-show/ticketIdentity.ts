import { publicReading, stageActor } from '@furball/shared';
import cast from './actor';
import lines from './show';

// The private rehearsal is not a routable public episode. In particular,
// "last-shuttle" is Liang Ce's script and must never be re-assigned.
export const ticketContext = 'zhou-yu:ride:1804';
export function ticketActor(context: unknown) {
  if (context !== ticketContext) return null;
  const onStage = stageActor(publicReading('meeting-light', 'curtain').actorId);
  return onStage?.actorId === 'zhou-yu' ? onStage : null;
}
export function ticketCopy(side: 'stage' | 'ride', masked: boolean) {
  const who = ticketActor(ticketContext)!;
  const cue = lines.findIndex((line) => line.prop === '票');
  const stageText =
    cue < 0
      ? ''
      : lines
          .slice(cue, cue + 2)
          .map((l) => l.text)
          .join('');
  return {
    credit: masked ? '' : who.name + '　/　' + who.age + ' 岁 · ' + who.job,
    quote: side === 'stage' ? stageText : cast[2].text,
    reason:
      side === 'stage'
        ? '台下刚笑完。他低头捻平那张票，第一次没接着讲笑话。'
        : '他想把末站划掉，省下五分钟去接父亲。可表上只数了下车的人。',
    ticket: masked ? '别看照片，看背面。六点零四。我爸给我留的第一张车票。' : cast[14].text,
    take: side === 'ride' && !masked ? 2 : undefined,
  };
}
export function publicDirection(line: string, masked: boolean) {
  return masked ? line.replaceAll('周屿', '他') : line;
}
