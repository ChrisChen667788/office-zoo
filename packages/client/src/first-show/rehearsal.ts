import { captions, inserts } from './performance';

export type Pair = { a: string; b: string; pick?: 'a' | 'b' };
export type Drafts = Record<number, Pair>;
export const original = (n: number) => ({ a: captions[n].text, b: captions[n].text }) as Pair;
export function result(n: number, p: Pair) {
  const base = captions[n].text;
  const a = p.a !== base,
    b = p.b !== base,
    conflict = a && b && p.a !== p.b;
  const selection = conflict ? p.pick : a ? 'a' : 'b';
  return { changed: a || b, conflict, selection, text: selection ? p[selection] : undefined };
}
export function edit(drafts: Drafts, n: number, side: 'a' | 'b', text: string): Drafts {
  const next = { ...(drafts[n] ?? original(n)), [side]: text };
  delete next.pick;
  const out = { ...drafts };
  if (!result(n, next).changed) delete out[n];
  else out[n] = next;
  return out;
}
export function summary(drafts: Drafts) {
  const changed = Object.keys(drafts)
    .map(Number)
    .sort((a, b) => a - b);
  const todo = changed.filter((i) => !result(i, drafts[i]).text?.trim());
  return { changed, todo };
}
export const cueId = (n: number) => {
  const line = captions[n].index;
  return 'stage-' + (line + 1) + '-' + (n - captions.findIndex((c) => c.index === line) + 1);
};
const chains = [
  { tag: '灯光与起身', points: [1, 6, 7, 8, 12, 16, 17, 20, 38, 46, 57, 68] },
  { tag: '举手与挥手', points: [14, 15, 16, 31, 32, 33, 58, 59, 61, 63] },
  { tag: '车票与电梯', points: [21, 22, 26, 36, 53, 54, 55, 56, 64, 65, 66, 67, 68] },
  { tag: '把字放大', points: [41, 42, 43, 44, 45] },
  { tag: '椅子与空位', points: [9, 11, 12, 51, 52, 54, 55, 56, 66, 67] },
];
export function impact(n: number) {
  const c = captions[n];
  const pair = captions.map((b, i) => (b.index === c.index && i !== n ? i : -1)).filter((i) => i >= 0);
  const links = chains.flatMap(({ points, tag }) => {
    const pos = points.indexOf(n);
    return pos < 0 ? [] : points.slice(pos + 1, pos + 2).map((index) => ({ index, tag }));
  });
  const clips = inserts
    .filter((shot) => shot.start < c.end && shot.end > c.at)
    .map(({ name }) => ({ hand: '举手', lift: '电梯', stub: '票根', bench: '长椅' })[name]);
  return { pair, links, clips, seconds: (c.end - c.at).toFixed(2) };
}
// Import by exact source binding. The file never carries a playable URL,
// reviewer identity, voice grant or a command to modify the master.
const ref = captions.map(({ at, end, index, text, prop }, i) => [cueId(i), at, end, index, text, prop]);
const field = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length <= 240 &&
  !/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
function keys(o: unknown, expected: string[]) {
  return (
    !!o &&
    typeof o === 'object' &&
    !Array.isArray(o) &&
    Object.keys(o).length === expected.length &&
    expected.every((k) => Object.hasOwn(o, k))
  );
}
export function pack(drafts: Drafts, merged = false) {
  const { changed, todo } = summary(drafts);
  if (merged && todo.length) throw Error('pending');
  const rows = changed.map((n) => {
    const p = drafts[n];
    if (!field(p.a) || !field(p.b)) throw Error('invalid');
    return merged
      ? { id: cueId(n), proposed: result(n, p).text }
      : { id: cueId(n), a: p.a, b: p.b, pick: p.pick ?? null };
  });
  return JSON.stringify(
    {
      format: merged ? 'oz-stage-proposal-1' : 'oz-stage-pair-1',
      episode: 'meeting-light',
      ref,
      rows,
    },
    null,
    2,
  );
}
export function unpack(text: string) {
  if (text.length > 180000) throw Error('size');
  const v = JSON.parse(text);
  if (
    !keys(v, ['format', 'episode', 'ref', 'rows']) ||
    v.format !== 'oz-stage-pair-1' ||
    v.episode !== 'meeting-light' ||
    JSON.stringify(ref) !== JSON.stringify(v.ref) ||
    !Array.isArray(v.rows) ||
    v.rows.length > captions.length
  )
    throw Error('version');
  const drafts: Drafts = {};
  for (const row of v.rows) {
    if (
      !keys(row, ['id', 'a', 'b', 'pick']) ||
      !field(row.a) ||
      !field(row.b) ||
      ![null, 'a', 'b'].includes(row.pick)
    )
      throw Error('invalid');
    const n = ref.findIndex((r) => r[0] === row.id);
    if (n < 0 || drafts[n]) throw Error('unknown');
    const p: Pair = { a: row.a, b: row.b, ...(row.pick ? { pick: row.pick } : {}) };
    const status = result(n, p);
    if (!status.changed || (p.pick && !status.conflict)) throw Error('stale');
    drafts[n] = p;
  }
  return drafts;
}

// Bring a colleague's copy into the second column, never silently resolve
// their two conflicting variants or discard a local edit in that column.
export function addPeer(local: Drafts, peer: Drafts) {
  const { changed, todo } = summary(peer);
  if (!changed.length || todo.length) throw Error('unresolved');
  let out = local;
  for (const n of changed) {
    const t = result(n, peer[n]).text!;
    const prior = local[n]?.b ?? original(n).b;
    if (prior === t) continue;
    if (prior !== original(n).b) throw Error('occupied');
    out = edit(out, n, 'b', t);
  }
  return out;
}

// Preview against the immutable in-memory copy. A skipped line never takes
// either side, even if a previous decision picked the incoming wording.
export function previewPeer(local: Drafts, peer: Drafts) {
  let drafts = local;
  const accepted: number[] = [],
    review: number[] = [],
    same: number[] = [];
  const held: { n: number; reason: 'pending' | 'occupied' }[] = [];
  for (const n of summary(peer).changed) {
    const line = result(n, peer[n]).text;
    if (!line?.trim()) {
      held.push({ n, reason: 'pending' });
      continue;
    }
    const b = (local[n] ?? original(n)).b;
    if (b === line) {
      same.push(n);
      continue;
    }
    if (b !== original(n).b) {
      held.push({ n, reason: 'occupied' });
      continue;
    }
    drafts = edit(drafts, n, 'b', line);
    accepted.push(n);
    if (result(n, drafts[n]).conflict) review.push(n);
  }
  return { drafts, accepted, review, held, same };
}
