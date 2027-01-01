import { expect, it } from 'vitest';
import { checkActorDraft } from '../actorCheck';
import { stageActor } from '@furball/shared';
for (const [index, actor] of ['zhou-yu', 'liang-ce', 'xu-che'].entries()) {
  const other = ['liang-ce', 'xu-che', 'zhou-yu'][index],
    a = stageActor(actor)!,
    b = stageActor(other)!;
  const base = {
    scope: 'bio',
    owner: actor,
    field: 'name',
    value: a.name,
    status: 'active',
    assertion: 'affirm',
  };
  const draft = (line: object) => ({ version: 1, actor, episode: 'open-mic', lines: [{ ...base, ...line }] });
  const pairs: [object, object, string][] = [
    [{}, { value: b.name }, 'fact'],
    [{ field: 'job', value: a.job }, { field: 'job', value: b.job }, 'fact'],
    [{ field: 'age', value: String(a.age) }, { field: 'age', value: String(b.age) }, 'fact'],
    [{ field: 'prop', value: a.prop }, { field: 'prop', value: b.prop }, 'fact'],
    [{}, { owner: other }, 'speaker'],
    [{}, { scope: 'private', value: 'PRIVATE' }, 'private'],
    [{}, { scope: 'rehearsal' }, 'rehearsal'],
    [{}, { assertion: 'deny' }, 'denial'],
    [{}, { assertion: 'unknown' }, 'unverified'],
    [{}, { status: 'withdrawn' }, 'withdrawn'],
    [
      { scope: 'performance', field: 'line', value: '台词' },
      { scope: 'bio', field: 'line', value: '台词' },
      'source',
    ],
    [{}, { field: 'prop', value: '从没见过的票根', assertion: 'deny' }, 'unverified'],
  ];
  it.each(pairs)(actor + ' ownership pair %#', (good, bad, reason) => {
    expect(checkActorDraft(draft(good)).problems).toEqual([]);
    const result = checkActorDraft(draft(bad));
    expect(result.problems).toEqual([{ line: 1, reason }]);
    expect(result.review).toBe('correct');
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE|从没见过/);
  });
  it(
    actor + ' invalidates a review on a single edit, and never treats approval as automatic publication',
    () => {
      const input = draft({ scope: 'performance', field: 'line', value: '一句试读' });
      const { digest } = checkActorDraft(input);
      const stamp = { digest, reviewer: 'fixture', decision: 'approved', at: '2026-10-10T00:00:00Z' };
      expect(checkActorDraft(input, stamp).review).toBe('verify-editor');
      expect(
        checkActorDraft(draft({ scope: 'performance', field: 'line', value: '一句试读。' }), stamp).signature,
      ).toBe('changed');
      expect(checkActorDraft(input, { ...stamp, hidden: 'PRIVATE' }).signature).toBe('invalid');
      expect(checkActorDraft(input, { ...stamp, decision: 'rejected' }).review).toBe('needs-editor');
      expect(
        checkActorDraft({ ...input, episode: actor === 'zhou-yu' ? 'last-shuttle' : 'meeting-light' })
          .problems[0].reason,
      ).toBe('casting');
      expect(() => checkActorDraft({ ...input, raw: 'PRIVATE' })).toThrow();
    },
  );
}
