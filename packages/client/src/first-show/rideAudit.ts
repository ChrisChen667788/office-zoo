import { story, type Scene, rideNext, boarding, rideLine, reply, receipt, ticketNote } from './story';
import cast from './actor';

export type Report = {
  code: string;
  at: string;
  path: string[];
  needs: string;
};
export type Script = Record<string, Scene>;
type State = {
  page: string;
  path: string[];
  hasTicket: boolean;
  seenForm: boolean;
  corrected: boolean;
  ride: typeof boarding;
};
const end = new Set(['wait', 'keep', 'signed', 'quiet']);

const validId = /^[a-z][a-z0-9-]{0,39}$/;
const own = (book: Script, id: string) => validId.test(id) && Object.hasOwn(book, id);

export function auditRide(book: Script, available: ReadonlySet<number>) {
  const issues: Report[] = [];
  const seen = new Set<string>();
  const fail = (code: string, path: string[], needs: string) => {
    const at = path[path.length - 1];
    const key = JSON.stringify([code, at, needs]);
    if (!seen.has(key)) {
      seen.add(key);
      issues.push({ code, at, path, needs });
    }
  };
  const ids = Object.keys(book).sort();
  if (ids.length > 128 || ids.some((id) => !validId.test(id))) throw Error('invalid scene keys');
  const queue: State[] = [
    {
      page: 'seat',
      ride: boarding,
      path: ['seat'],
      hasTicket: false,
      seenForm: false,
      corrected: false,
    },
  ];
  const visited = new Map<string, State>();
  const edges = new Map<string, string[]>();
  const finished = new Set<string>();
  const resources = new Set<number>();
  const uses = new Map<string, { take: number; page: string; path: string[] }>();
  const reached = new Set<string>();
  const signature = (s: State) =>
    [s.page, +s.hasTicket, +s.seenForm, +s.corrected, +s.ride.bag, +s.ride.counted, +s.ride.questioned].join(
      '/',
    );
  // Only the first visit to each (node, facts) matters, even if the author adds loops.
  const discovered = new Set([signature(queue[0])]);
  const predecessors = new Map<string, string[]>();
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head],
      { page, path, ride } = state;
    const key = signature(state);
    if (!own(book, page)) {
      fail('missing-scene', path, '补回场次或修正目标');
      continue;
    }
    const node = book[page];
    visited.set(key, state);
    reached.add(page);
    if (page === 'seat' && !node.choices.some(([, to]) => to === 'quiet'))
      fail('missing-refusal', path, '上车后应可直接选择安静同行');
    if (!node.name.trim() || !node.beat.trim() || !node.direction.trim())
      fail('missing-stage', path, '场名、节拍和舞台动作');
    if (page === 'exit') fail('reserved', path, 'exit 是播放器保留的离场动作');
    const take = rideLine(page, ride, node.line);
    if (page === 'quiet') {
      if (take !== story.quiet.line) fail('wrong-line', path, '静默分支不得借用其他场次');
      if (!cast[take]?.silent || node.choices.length) fail('quiet', path, '静默分支不得追加台词或要求回答');
    } else {
      resources.add(take);
      const useKey = take + '/' + page;
      if (!uses.has(useKey)) uses.set(useKey, { take, page, path });
      if (!cast[take] || cast[take].silent || !available.has(take))
        fail('missing-audio', path, 'zhou-' + take + '.mp3');
      if (own(story, page) && take !== reply(page, ride)) fail('wrong-line', path, '核对原作场次和录音编号');
    }
    if ((page === 'count' || page === 'choice' || page === 'keep') && !state.hasTicket)
      fail('ticket', path, '先递出半张车票');
    if ((page === 'choice' || page === 'keep') && !ride.counted) fail('no-count', path, '先核对前门乘客');
    if (page === 'blank' && !state.seenForm) fail('no-form', path, '先读原表，再修改表头');
    if (page === 'signed' && !state.corrected) fail('not-edited', path, '先补表头');
    if (page === 'wait' && !state.corrected && !ride.counted)
      fail('no-basis', path, '撤回前需要计数或核实缺项');
    if ((page === 'blank' || page === 'signed') && ride.counted)
      fail('conflict', path, '已数人，不能说两人都没看见');
    if (
      !ride.counted &&
      (/上车(?:数|人数)?\s*(?:0|零)\s*人?/u.test(node.direction) ||
        receipt(page, ride, true).some((s) => s.includes('上车 0')) ||
        ticketNote(page, ride)?.note.includes('前门'))
    )
      fail('invented-count', path, '没有观测时保留未核实');
    if (end.has(page)) {
      if (node.choices.length) fail('after-end', path, '结尾不应强制进入下一场');
      else finished.add(key);
    } else if (!node.choices.length) fail('dead-end', path, '需要可用选择或有效结局');
    const choices = new Set<string>(),
      targets: string[] = [];
    for (const [label, to] of node.choices) {
      if (to === 'exit') {
        fail('reserved', path, 'exit 是播放器保留的离场动作');
        continue;
      }
      if (!label.trim() || choices.has(label.trim())) fail('ambiguous', path, '选择须有不同的可见名称');
      choices.add(label.trim());
      const next: State = {
        page: to,
        path: [...path, to],
        ride: rideNext(ride, to),
        hasTicket: to !== 'seat' && (state.hasTicket || to === 'split'),
        seenForm: to !== 'seat' && (state.seenForm || to === 'sheet'),
        corrected: to !== 'seat' && (state.corrected || to === 'blank'),
      };
      const dest = signature(next);
      if (!own(book, to)) {
        fail('missing-scene', next.path, '修正从 ' + page + ' 指向的场次');
        continue;
      }
      if (targets.includes(dest)) fail('duplicate-target', path, '目标重复 ' + to);
      targets.push(dest);
      if (!discovered.has(dest)) {
        discovered.add(dest);
        queue.push(next);
      }
      const prev = predecessors.get(dest) ?? [];
      prev.push(key);
      predecessors.set(dest, prev);
    }
    edges.set(key, targets);
  }
  // Reverse reachability distinguishes an optional return from an inescapable loop.
  const pending = [...finished];
  for (let i = 0; i < pending.length; i++)
    for (const parent of predecessors.get(pending[i]) ?? []) {
      if (!finished.has(parent)) {
        finished.add(parent);
        pending.push(parent);
      }
    }
  for (const [k, st] of visited) {
    if (!finished.has(k) && (st.path.length === 1 || predecessors.get(k)?.some((p) => finished.has(p))))
      fail('no-ending', st.path, '从此处无法抵达任一结局');
  }
  for (const id of ids) if (!reached.has(id)) fail('unreachable', [id], '从上车处没有路径');
  for (const id of end) if (!reached.has(id)) fail('lost-ending', [id], '应保留四个原作结局');
  if (!available.has(14)) fail('missing-prop', ['seat'], 'zhou-14.mp3');
  return {
    ok: !issues.length,
    scenes: ids.length,
    states: visited.size,
    edges: [...edges.values()].reduce((n, r) => n + r.length, 0),
    endings: [...end].filter((i) => reached.has(i)),
    takes: [...new Set([...resources, 14])].sort((a, b) => a - b),
    uses: [...uses.values()],
    issues,
  };
}

// Edit one scene in a new copy. Keep every prior snapshot usable for undo.
export function repairRide(
  draft: Script,
  change:
    { type: 'restore'; scene: string } | { type: 'edge'; scene: string; index: number; to: string | null },
): Script {
  const { scene } = change;
  if (change.type === 'restore') {
    if (!own(story, scene)) throw Error('no-original');
    return { ...draft, [scene]: structuredClone(story[scene]) };
  }
  const { index, to } = change;
  if (!own(draft, scene) || !Number.isInteger(index) || index < 0 || index >= draft[scene].choices.length)
    throw Error('source');
  if (to !== null && (to === 'exit' || !own(draft, to))) throw Error('destination');
  const node = structuredClone(draft[scene]);
  if (to === null) node.choices.splice(index, 1);
  else node.choices[index][1] = to;
  return { ...draft, [scene]: node };
}
