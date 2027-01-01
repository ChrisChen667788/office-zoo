import { it, expect } from 'vitest';
import { captions } from '../performance';
import {
  edit,
  addPeer,
  previewPeer,
  pack,
  unpack,
  summary,
  impact,
  original,
  cueId,
  result,
  type Drafts,
} from '../rehearsal';

const a = edit({}, 14, 'a', '九分钟，灯灭了。');
const b = edit({}, 14, 'a', '九分钟也算加班吗？');
const conflict = addPeer(a, b);
it('keeps both copies, refuses premature export and invalidates a stale decision', () => {
  const snapshot = JSON.stringify(captions);
  expect(summary(conflict)).toEqual({ changed: [14], todo: [14] });
  expect(() => pack(conflict, true)).toThrow();
  const saved = unpack(pack(conflict));
  expect(saved[14]).toEqual({ a: a[14].a, b: b[14].a });
  saved[14].pick = 'b';
  const proposal = pack(unpack(pack(saved)), true);
  expect(JSON.parse(proposal).rows).toEqual([{ id: 'stage-12-1', proposed: b[14].a }]);
  expect(proposal).not.toContain(a[14].a);
  expect(() => unpack(proposal)).toThrow();
  const updated = edit(saved, 14, 'b', '再晚一点。');
  expect(result(14, updated[14]).text).toBeUndefined();
  expect(saved[14].pick).toBe('b');
  expect(JSON.stringify(captions)).toBe(snapshot);
});
it('merges matching edits, retains empty drafts, supports undo to original', () => {
  const d = addPeer(a, a);
  expect(summary(d).todo).toEqual([]);
  expect(result(14, d[14]).text).toEqual(a[14].a);
  expect(edit(a, 14, 'a', original(14).a)).toEqual({});
  const blank = edit(a, 14, 'a', '  ');
  expect(summary(unpack(pack(blank))).todo).toEqual([14]);
  expect(() => pack(blank, true)).toThrow();
  expect(() => addPeer(a, blank)).toThrow();
  expect(() => addPeer(a, conflict)).toThrow();
});
it('rejects a collision transactionally even when an earlier row is safe', () => {
  const snapshot = pack(conflict);
  expect(() => addPeer(conflict, edit(a, 0, 'a', '先这样。'))).toThrow();
  expect(pack(conflict)).toBe(snapshot);
  expect(addPeer(conflict, b)).toBe(conflict);
});
it('binds each beat to the original line, shot and duration', () => {
  expect(captions).toHaveLength(69);
  expect(new Set(captions.map((_, i) => cueId(i))).size).toBe(69);
  let d: Drafts = {};
  for (let i = 0; i < 69; i++) {
    d = edit(d, i, 'a', '改'.repeat(240));
    const m = impact(i);
    expect(+m.seconds).toBeGreaterThan(0);
    for (const j of m.pair) expect(captions[j].index).toBe(captions[i].index);
    for (const l of m.links) expect(l.index).toBeGreaterThan(i);
    for (const clip of m.clips) expect(clip).toBeTruthy();
  }
  expect(impact(14).pair).toContain(15);
  expect(unpack(pack(d))).toEqual(d);
  expect(JSON.parse(pack(d, true)).rows).toHaveLength(69);
});
it.each([
  'foreign',
  'revision',
  'id',
  'dub',
  'duplicate',
  'badPick',
  'stale',
  'invalid',
  'bidi',
  'long',
  'zero',
  'null',
])('rejects %s input without modifying the open draft', (what) => {
  const f = JSON.parse(pack(a)),
    row = f.rows[0];
  switch (what) {
    case 'foreign':
      f.episode = 'wrong';
      break;
    case 'revision':
      f.ref[20][2]++;
      break;
    case 'id':
      row.id = 'stage-0';
      break;
    case 'dub':
      row.voice = 'file';
      break;
    case 'duplicate':
      f.rows.push(row);
      break;
    case 'badPick':
      row.pick = 'c';
      break;
    case 'stale':
      row.pick = 'a';
      break;
    case 'invalid':
      row.a = '\x00';
      break;
    case 'bidi':
      row.a = '\u202e';
      break;
    case 'long':
      row.a = 'X'.repeat(241);
      break;
    case 'zero':
      row.a = row.b;
      break;
    case 'null':
      row.b = null;
      break;
  }
  expect(() => unpack(JSON.stringify(f))).toThrow();
  expect(a[14].a).toBe('九分钟，灯灭了。');
});

it('separates blocked imports from independent edits and retains the original decision', () => {
  const local = unpack(pack(conflict));
  local[14].pick = 'a';
  const before = pack(local);
  const peer = edit(edit(edit({}, 0, 'a', '开灯。'), 14, 'b', '九分钟到了。'), 19, 'a', '');
  const inc = previewPeer(local, peer);
  expect(inc.accepted).toEqual([0]);
  expect(inc.held).toEqual([
    { n: 14, reason: 'occupied' },
    { n: 19, reason: 'pending' },
  ]);
  expect(inc.drafts[14]).toBe(local[14]);
  expect(pack(local)).toEqual(before);
  expect(previewPeer(inc.drafts, peer).same).toEqual([0]);
  expect(previewPeer(inc.drafts, peer).drafts).toBe(inc.drafts);
});
it('leaves a simultaneous revision unresolved and blocks premature export', () => {
  const inc = previewPeer(a, b);
  expect(inc.review).toEqual([14]);
  expect(() => pack(inc.drafts, true)).toThrow();
  expect(unpack(pack(inc.drafts))).toEqual(conflict);
  expect(previewPeer({}, conflict).held).toEqual([{ n: 14, reason: 'pending' }]);
});
