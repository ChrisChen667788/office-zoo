// Three seats, three simultaneous locations, one false statement.
// The engine never asks a model to decide a fact. No private state enters history.
export const people = ['简宁', '小明', '阿强'];
export const places = ['打印间', '茶水间', '前台'];
export type Claim = { who: number; place: number; yes: boolean };
export type World = readonly number[];
export type Mystery = { statements: Claim[]; actual: World; traces: Claim[] };
export type File = { id: number; clues: number[]; vote?: number };
export const worlds: World[] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 2, 0],
  [1, 0, 2],
  [2, 0, 1],
  [2, 1, 0],
];
export const agrees = (w: World, c: Claim) => (w[c.who] === c.place) === c.yes;
export function possible(statements: Claim[], evidence: Claim[]) {
  return worlds.filter(
    (w) =>
      statements.every((c, i) => agrees(w, c) === (w[i] !== 0)) &&
      evidence.every((c) => agrees(w, c)),
  );
}
export const suspects = (ww: World[]) => Array.from(new Set(ww.map((w) => w.indexOf(0))));
export const quote = (c: Claim, speaker?: number) =>
  `${c.who === speaker ? '我' : people[c.who]}${c.yes ? '在' : '没在'}${places[c.place]}。`;
// Every camera covers exactly one room at 21:12. It can answer a single
// yes/no question. The print room itself has no camera.
export const logs = ['茶水间', '前台'];
export const queries = logs.flatMap((_, j) => people.map((_, who) => ({ who, place: j + 1 })));
export const clue = (c: Claim) => `${people[c.who]}${c.yes ? '在' : '不在'}${places[c.place]}。`;
export const queryName = (id: number) => `${places[queries[id].place]}的${people[queries[id].who]}`;
export function evidence(m: Mystery, read: number[]) {
  return read.map((i) => m.traces[i]);
}
function buildDeck() {
  const all: Claim[] = [];
  for (let who = 0; who < 3; who++)
    for (let place = 0; place < 3; place++)
      for (const yes of [true, false]) all.push({ who, place, yes });
  const result: Mystery[] = [];
  for (const a of all)
    for (const b of all)
      for (const c of all) {
        const statements = [a, b, c];
        if (
          new Set(statements).size !== 3 ||
          statements.some((s, i) => s.who === i && s.place === 0)
        )
          continue;
        const ww = possible(statements, []);
        const breadth = suspects(ww).length;
        if (breadth < 2 || ww.length !== breadth) continue;
        for (const actual of ww) {
          const traces = queries.map(({ who, place }) => ({
            who,
            place,
            yes: actual[who] === place,
          }));
          result.push({ statements, actual, traces });
        }
      }
  return result;
}
export const deck = buildDeck();
export const complex = (m: Mystery) => possible(m.statements, []).length === 3;
const signature = (m: Mystery) =>
  m.statements.map((c) => c.who * 10 + c.place * 2 + Number(c.yes)).join('-');
// The trial groups are functions of public claims alone. Every hidden layout
// consistent with the same claims must have exactly the same selection weight.
export function pattern(m: Mystery) {
  return possible(m.statements, [])
    .map((w) => w.join(''))
    .join('/');
}
const opening = deck.map((m, id) => {
  const layouts = possible(m.statements, []);
  const fork =
    layouts.length === 2 &&
    queries.filter(({ who, place }) => (layouts[0][who] === place) !== (layouts[1][who] === place))
      .length === 2;
  return {
    id,
    shape: pattern(m),
    script: signature(m),
    triple: layouts.length === 3,
    fork,
  };
});
export function secondPool(after: number, triple: boolean) {
  const previous = opening[after];
  if (!previous || previous.triple) return [];
  return opening
    .filter(
      (row) =>
        (triple ? row.triple : row.fork) &&
        row.shape !== previous.shape &&
        row.script !== previous.script,
    )
    .map((row) => row.id);
}

// Optional trial only. A hard exclusion of one fork makes the previous shape a
// clue to a deterministic strategy. Allow the shape, but never an identical line
// in that case. Sample SHAPES before scripts so small sets get fair weight.
export function forkGroups(after: number) {
  const prev = opening[after];
  if (!prev || prev.triple) return [];
  const groups = new Map<string, number[]>();
  for (const row of opening) {
    if (!row.fork || row.script === prev.script) continue;
    if (
      row.shape === prev.shape &&
      deck[row.id].statements.some((s, i) => quote(s, i) === quote(deck[after].statements[i], i))
    )
      continue;
    const group = groups.get(row.shape) ?? [];
    group.push(row.id);
    groups.set(row.shape, group);
  }
  return [...groups.values()];
}
export type Mix = boolean | 'balanced' | 'topics';
// A draw never reads a hidden location or the truth value of the previous
// line. A near duplicate with only a negation changed is still a duplicate.
export function topicGroups(after: number): number[][] {
  if (!opening[after] || opening[after].triple) return [];
  const prior = deck[after].statements;
  const groups = new Map<string, number[]>();
  for (const row of opening) {
    if (!row.triple && !row.fork) continue;
    const group = groups.get(row.shape) ?? [];
    groups.set(row.shape, group);
    if (
      deck[row.id].statements.every((s, i) => s.who !== prior[i].who || s.place !== prior[i].place)
    )
      group.push(row.id);
  }
  return [...groups.values()];
}

export function pickTopic(groups: number[][], random: () => number): number | undefined {
  // Do not renormalize a partial deck or consume RNG state on fallback.
  if (groups.length !== 8 || groups.some((g) => !g.length)) return;
  const group = groups[Math.floor(random() * groups.length)];
  return group[Math.floor(random() * group.length)];
}

// Optional reproducible decks are confined to local rehearsal URLs.
export function seededDraw(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function deal(
  history: number[],
  first = false,
  random = Math.random,
  mixed: Mix = false,
): File {
  if (mixed && !first && history.length === 1) {
    if (mixed === 'topics') {
      const id = pickTopic(topicGroups(history[0]), random);
      if (id !== undefined) return { id, clues: [] };
      mixed = false;
    }
    const two = secondPool(history[0], false),
      three = secondPool(history[0], true);
    if (mixed && two.length && three.length) {
      let pool = random() < 0.75 ? two : three;
      if (mixed === 'balanced' && pool === two) {
        const groups = forkGroups(history[0]);
        if (groups.length === 6) pool = groups[Math.floor(random() * groups.length)];
      }
      return { id: pool[Math.floor(random() * pool.length)], clues: [] };
    }
  }
  const last = new Set(
    history
      .slice(-8)
      .filter((i) => deck[i])
      .map((i) => signature(deck[i])),
  );
  // Keep the original draw unchanged for the control and rounds three onward.
  const hard = !first && (history.length === 1 || random() < 0.42);
  const pool = deck.map((m, id) => ({ m, id })).filter(({ m }) => complex(m) === hard);
  const fresh = pool.filter(({ m }) => !last.has(signature(m)));
  // Where possible also change the inference pattern, avoiding the same
  // puzzle with only a differently worded claim.
  const previous = deck[history.at(-1) ?? -1];
  const lastPattern = previous && pattern(previous);
  const changed = previous ? fresh.filter(({ m }) => pattern(m) !== lastPattern) : fresh;
  const choices = changed.length ? changed : fresh.length ? fresh : pool;
  return { id: choices[Math.floor(random() * choices.length)].id, clues: [] };
}
export function inspect(file: File, id: number): File {
  if (
    file.vote !== undefined ||
    file.clues.length >= 2 ||
    file.clues.includes(id) ||
    !Number.isInteger(id) ||
    id < 0 ||
    id >= queries.length
  )
    return file;
  return { ...file, clues: [...file.clues, id] };
}
export function decide(file: File, vote: number): File {
  if (
    file.vote !== undefined ||
    !file.clues.length ||
    !Number.isInteger(vote) ||
    vote < 0 ||
    vote > 3
  )
    return file;
  return { ...file, vote };
}
export function solve(file: File) {
  const m = deck[file.id];
  const paths = possible(
    m.statements,
    file.clues.map((n) => m.traces[n]),
  );
  const candidates = suspects(paths);
  const justified = candidates.length === 1 ? candidates[0] : 3;
  const answer = m.actual.indexOf(0);
  const ok = file.vote === justified;
  const label =
    justified === 3
      ? ok
        ? '有理由再等等'
        : file.vote === answer
          ? '猜中了，还不能证明'
          : '证据还缺一块'
      : ok
        ? '这张票有证据'
        : '再对一次证词';
  return { paths, candidates, answer, justified, ok, label };
}
export function review(m: Mystery, read: number[], person: number) {
  const picks = worlds.filter((w) => w[person] === 0);
  return picks.map((w) => {
    const event = read.map((i) => m.traces[i]).find((c) => !agrees(w, c));
    const wrong = m.statements.findIndex((c, i) => agrees(w, c) !== (i !== person));
    return {
      who: w.indexOf(1),
      title: `${people[w.indexOf(1)]}在茶水间，${people[w.indexOf(2)]}在前台`,
      reason: event
        ? `与记录冲突，${clue(event)}`
        : wrong >= 0
          ? `${people[wrong]}说的“${quote(m.statements[wrong], wrong).slice(0, -1)}”在此时${wrong === person ? '为真，但换页人必须说假话' : '为假，但只有换页人说假话'}。`
          : '符合你拿到的所有记录和证词规则。',
      valid: !event && wrong === -1,
    };
  });
}

// A scratchpad consumes only the public statements and the player's own layout.
export function placeAt(w: World, person: number, target: number): World {
  if (!Number.isInteger(person) || w[person] === undefined || !w.includes(target)) return w;
  const next = [...w];
  next[w.indexOf(target)] = w[person];
  next[person] = target;
  return next;
}
export function reconstruction(m: Mystery, read: number[]) {
  const trace = (ids: number[]) =>
    suspects(
      possible(
        m.statements,
        ids.map((i) => m.traces[i]),
      ),
    );
  const steps = read.map((id, i) => {
    const remaining = trace(read.slice(0, i + 1));
    const out = trace(read.slice(0, i)).filter((p) => !remaining.includes(p));
    return { id, remaining, out };
  });
  // Only available after revealing the answer. Never use the unobserved
  // traces to decide whether the player's actual verdict was justified.
  const swap =
    read.length > 0 &&
    trace(read).length > 1 &&
    queries.findIndex((_, id) => !read.includes(id) && trace([read[0], id]).length === 1);
  const layouts = possible(m.statements, []);
  const proof = layouts.map((layout) => ({
    layout,
    // First conflicting public observation in chronological order.
    conflict: read.find((id) => !agrees(layout, m.traces[id])),
  }));
  return {
    proof,
    steps,
    swap: typeof swap === 'number' && swap >= 0 ? swap : undefined,
  };
}

// A hypothesis is evaluated against visible statements and purchased
// records only. At no point does the scratchpad receive a hidden layout.
export function auditLayout(w: World, statements: Claim[], seen: Claim[]) {
  const conflict = seen.find((c) => !agrees(w, c));
  if (conflict) return '和录像冲突。' + clue(conflict);
  const culprit = w.indexOf(0);
  if (agrees(w, statements[culprit])) return people[culprit] + '在打印间，可这句话是真的。';
  const second = statements.findIndex((c, i) => i !== culprit && !agrees(w, c));
  if (second !== -1) return people[second] + '也说了假话。换页人只能有一个。';
  return '这种站位说得通。还能摆出另一种吗？';
}
