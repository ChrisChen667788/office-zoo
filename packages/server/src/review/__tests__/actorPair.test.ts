import { describe, expect, it } from 'vitest';
import { actorForms, compareActors } from '../actorPair';
import { stageActor } from '@furball/shared';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { review } from '../files';
function fixture(actor = 'zhou-yu') {
  const name = stageActor(actor)!.name;
  const line = {
    scope: 'performance',
    field: 'line',
    value: 'PRIVATE_CUE',
    owner: actor,
    assertion: 'affirm',
    status: 'active',
  };
  const draft = {
    version: 1,
    actor,
    episode: 'open-mic',
    lines: [line, { ...line, scope: 'bio', field: 'name', value: name }],
  };
  const { owner, forms } = actorForms(draft);
  const [a, b] = forms.map((form, i) => ({
    ...form,
    reviewer: 'private_editor_' + i,
    marks: form.marks.map((m) => ({ ...m, decision: 'ok' })),
  }));
  const sign = {
    decision: 'approved',
    digest: owner.digest,
    reviewer: 'hidden_chief',
    at: '2026-10-10T00:00:00Z',
  };
  return { draft, owner, a, b, sign };
}
describe.each(['zhou-yu', 'liang-ce', 'xu-che'])('%s double review', (actor) => {
  it('requires editor even on agreement, tolerates order, emits no script, seat or reviewer', () => {
    const { draft, owner, a, b, sign } = fixture(actor);
    b.marks.reverse();
    expect(compareActors(draft, owner, b, a).review).toBe('needs-editor');
    const out = compareActors(draft, owner, a, b, sign);
    expect(out.review).toBe('verify-editor');
    expect(JSON.stringify(out)).not.toMatch(/PRIVATE|hidden|private_editor/);
    expect(JSON.stringify(out)).not.toContain(a.seat);
    expect(JSON.stringify(actorForms(draft))).not.toContain('PRIVATE');
    expect(compareActors(draft, owner, a, b, { ...sign, decision: 'rejected' }).review).toBe('needs-editor');
    expect(compareActors(draft, owner, a, b, { ...sign, digest: 'a'.repeat(64) }).signature).toBe('changed');
  });
  it('flags exact disagreements and privacy even if the editor approved', () => {
    const { draft, owner, a, b, sign } = fixture(actor);
    a.marks[1].decision = 'wrong-actor';
    expect(compareActors(draft, owner, a, b, sign)).toMatchObject({ review: 'resolve', disputes: [2] });
    b.marks[1].decision = 'wrong-actor';
    expect(compareActors(draft, owner, a, b, sign)).toMatchObject({ review: 'correct', correct: [2] });
    b.marks[0].decision = 'privacy';
    expect(compareActors(draft, owner, a, b, sign)).toMatchObject({
      review: 'stop',
      privacy: [1],
      disputes: [1],
    });
    a.marks[0].decision = b.marks[0].decision = 'uncertain';
    a.marks[1].decision = b.marks[1].decision = 'ok';
    expect(compareActors(draft, owner, a, b, sign)).toMatchObject({ review: 'resolve', uncertain: [1] });
  });
  it('blocks a retracted, recast or private line and invalidates every earlier form', () => {
    const { draft, owner, a, b, sign } = fixture(actor);
    for (const v of [
      { status: 'withdrawn' },
      { scope: 'private' },
      { scope: 'rehearsal' },
      { owner: actor === 'zhou-yu' ? 'xu-che' : 'zhou-yu' },
    ]) {
      const changed = { ...draft, lines: [{ ...draft.lines[0], ...v }, draft.lines[1]] };
      expect(() => actorForms(changed)).toThrow();
      expect(() => compareActors(changed, owner, a, b, sign)).toThrow();
    }
    draft.lines[0].value += '。';
    expect(() => compareActors(draft, owner, a, b, sign)).toThrow();
  });
});
it('rejects graded blanks, mixed batches, duplicate reviewers and partial marks', () => {
  const { draft, owner, a, b } = fixture();
  const other = actorForms(draft);
  for (const patch of [
    { seat: a.seat },
    { reviewer: a.reviewer.toUpperCase() },
    { seat: other.forms[1].seat },
    { marks: [b.marks[1]] },
    { marks: [b.marks[0], b.marks[0]] },
    { marks: [b.marks[0], { line: 3, decision: 'ok' }] },
    { extra: 'PRIVATE' },
    { marks: other.forms[1].marks },
    { digest: 'a'.repeat(64) },
  ]) {
    expect(() => compareActors(draft, owner, a, { ...b, ...patch })).toThrow();
  }
});
it('writes separate forms once, then reports only line numbers and codes', () => {
  const { draft } = fixture();
  const root = mkdtempSync(join(process.env.FURBALL_TEST_DATA_DIR!, 'actor-'));
  const source = join(root, 'draft.json'),
    dest = join(root, 'forms'),
    owner = join(dest, 'owner.json');
  writeFileSync(source, JSON.stringify(draft));
  review(['actor-prepare', source, dest]);
  expect(() => review(['actor-prepare', source, dest])).toThrow();
  const forms = ['A', 'B'].map((name) => join(dest, name + '.json'));
  const input = forms.map((path) => JSON.parse(readFileSync(path, 'utf8')));
  expect(JSON.stringify(input[0])).not.toContain(input[1].seat);
  expect(() => review(['actor-pair', source, owner, ...forms])).toThrow();
  input.forEach((value, i) => {
    value.reviewer = 'person_' + i;
    value.marks.forEach((m: { decision: string }) => (m.decision = 'ok'));
    writeFileSync(forms[i], JSON.stringify(value));
  });
  expect(JSON.parse(review(['actor-pair', source, owner, ...forms])).review).toBe('needs-editor');
});
