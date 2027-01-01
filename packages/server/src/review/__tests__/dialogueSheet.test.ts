import { it, expect } from 'vitest';
import { newSheet, verifySheet } from '../dialogueSheet';
function get(id: string) {
  const sheet = newSheet();
  return { sheet, row: sheet.rows.find((r) => r.id === id)! };
}
it('covers all spoken beats, original and alternate bus endings and not silent decisions', () => {
  const s = newSheet();
  expect(s.rows.filter((r) => r.id.startsWith('stage-'))).toHaveLength(69);
  expect(
    s.rows
      .filter((r) => r.id.startsWith('bus-'))
      .map((r) => +r.id.slice(4))
      .sort((a, b) => a - b),
  ).toEqual([0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16]);
  expect(s.rows.every((r) => r.availableMs > 0 && !!r.relationship && !!r.action)).toBe(true);
  expect(new Set(s.rows.map((r) => r.id)).size).toBe(s.rows.length);
  expect(verifySheet(s)).toMatchObject({ ready: true, drafts: 84, review: [] });
});
it.each([
  ['stage-41-1', '周屿', '父亲'],
  ['stage-42-2', '父亲', '周屿'],
  ['stage-51-1', '周屿', '经理'],
  ['stage-50-2', '经理', '周屿'],
  ['stage-37-1', '经理', '新同事'],
  ['stage-37-2', '新同事', '经理'],
  ['bus-14', '周屿', '玩家'],
  ['bus-1', '周屿', '玩家'],
  ['stage-13-1', '周屿', '观众'],
  ['stage-13-2', '经理', '周屿'],
])('binds the addressed listener of %s', (id, speaker, listener) =>
  expect(get(id).row).toMatchObject({ speaker, listener }),
);
it.each([
  'listener',
  'speaker',
  'original',
  'action',
  'scene',
  'startMs',
  'availableMs',
  'id',
  'performer',
  'source',
  'reference',
  'relationship',
  'extra',
])('blocks changes to %s before returning any notes', (field) => {
  const { row, sheet } = get('stage-51-1');
  Object.assign(row, { [field]: '父亲', status: 'review', note: 'sentinel' });
  const r = verifySheet(sheet);
  expect(r.ready).toBe(false);
  expect(JSON.stringify(r)).not.toContain('sentinel');
});
it('disallows stale revision, duplicate, dropped or swapped lines and redirection of the final gag', () => {
  for (const mutate of [
    (s: ReturnType<typeof newSheet>) => (s.revision = 'x'),
    (s: ReturnType<typeof newSheet>) => s.rows.reverse(),
    (s: ReturnType<typeof newSheet>) => s.rows.pop(),
    (s: ReturnType<typeof newSheet>) => (s.rows[1] = s.rows[2]),
  ]) {
    const s = newSheet();
    mutate(s);
    expect(verifySheet(s).ready).toBe(false);
  }
  expect(get('stage-51-1').row.original).not.toContain('电梯');
  expect(get('stage-51-2').row.original).toContain('电梯');
});
it('restores original for a returned row, withholding draft text', () => {
  const { row, sheet } = get('bus-16');
  row.status = 'return';
  row.translation = '临时私稿';
  expect(verifySheet(sheet).ready).toBe(false);
  row.note = '请核对数字';
  const r = verifySheet(sheet);
  expect(r).toMatchObject({
    ready: true,
    drafts: 83,
    review: [{ status: 'return', translation: row.original }],
  });
  expect(JSON.stringify(r)).not.toContain('临时私稿');
});
it('only exports explicitly queued, nonempty translations', () => {
  const { row, sheet } = get('bus-11');
  row.status = 'review';
  expect(verifySheet(sheet).ready).toBe(false);
  row.translation = '  ';
  expect(verifySheet(sheet).ready).toBe(false);
  row.translation = 'I’ll withdraw it.';
  expect(verifySheet(sheet)).toMatchObject({
    ready: true,
    drafts: 83,
    review: [{ translation: row.translation }],
  });
  row.translation += '\u202e';
  expect(verifySheet(sheet).ready).toBe(false);
});
