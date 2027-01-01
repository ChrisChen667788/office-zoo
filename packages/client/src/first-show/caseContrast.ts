import { clue, people, possible, queries, suspects, type Claim } from './deduction';

// A receipt is a copy of what the player already saw. Do not keep the
// solution, deck index, unopened traces or the player's unsubmitted choices.
export function routeReceipt(statements: Claim[], inspected: Claim[]) {
  if (statements.length !== 3 || !inspected.length || inspected.length > 2) return;
  const steps: string[] = [];
  for (const row of inspected) {
    if (typeof row.yes !== 'boolean' || !queries.some((q) => q.who === row.who && q.place === row.place))
      return;
    steps.push(clue(row));
  }
  if (
    inspected.length === 2 &&
    inspected[0].who === inspected[1].who &&
    inspected[0].place === inspected[1].place
  )
    return;
  const remaining = suspects(possible(statements, inspected))
    .sort()
    .map((i) => people[i]);
  if (!remaining.length) return;
  return { steps, remaining };
}
export type RouteReceipt = NonNullable<ReturnType<typeof routeReceipt>>;
export function compareRoutes(initial: RouteReceipt, now: RouteReceipt) {
  const excluded = initial.remaining.filter((name) => !now.remaining.includes(name));
  const restored = now.remaining.filter((name) => !initial.remaining.includes(name));
  const sameOrder =
    initial.steps.length === now.steps.length && initial.steps.every((s, i) => s === now.steps[i]);
  const swap =
    initial.steps.length === 2 && initial.steps[0] === now.steps[1] && initial.steps[1] === now.steps[0];
  if (sameOrder) return '两次查的是同一组录像，顺序也一样。';
  if (swap) return '只是交换了查证顺序，能排除的人没有变化。';
  if (!excluded.length && !restored.length) return '换了录像，但留下的人选相同。';
  const common = initial.steps[0] === now.steps[0];
  const intro = common ? '保留第一查后，' : '换线后，';
  return (
    intro +
    [
      excluded.length ? '这次能多排除' + excluded.join('、') : '',
      restored.length ? '这次还不能排除' + restored.join('、') : '',
    ]
      .filter(Boolean)
      .join('，') +
    '。'
  );
}
