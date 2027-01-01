import { createHash } from 'node:crypto';
import { stageActor, publicReading } from '@furball/shared';
import { z } from 'zod';

const actor = z.enum(['zhou-yu', 'liang-ce', 'xu-che']);
const script = z
  .object({
    version: z.literal(1),
    actor,
    episode: z.enum(['meeting-light', 'last-shuttle', 'open-mic']),
    lines: z
      .array(
        z
          .object({
            scope: z.enum(['bio', 'performance', 'rehearsal', 'private']),
            owner: actor,
            field: z.enum(['age', 'job', 'prop', 'name', 'line']),
            // A denial of a false attribution must not become a positive memory.
            assertion: z.enum(['affirm', 'deny', 'unknown']),
            value: z.string().trim().min(1).max(500),
            status: z.enum(['active', 'withdrawn']),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict();
const signoff = z
  .object({
    digest: z.string().regex(/^[0-9a-f]{64}$/),
    decision: z.enum(['approved', 'rejected']),
    reviewer: z.string().regex(/^[a-zA-Z0-9_-]{3,32}$/),
    at: z.string().datetime(),
  })
  .strict();
type Problem =
  'withdrawn' | 'private' | 'rehearsal' | 'speaker' | 'casting' | 'source' | 'denial' | 'fact' | 'unverified';
export function checkActorDraft(value: unknown, approval?: unknown) {
  const draft = script.parse(value);
  const profile = stageActor(draft.actor)!;
  const cast = publicReading(draft.episode, 'library').actorId;
  const problems: { line: number; reason: Problem }[] = [];
  const expected = cast ?? draft.actor;
  const digest = createHash('sha256')
    .update(JSON.stringify(['oz-actor-1', profile, expected, draft]))
    .digest('hex');
  const mark = signoff.safeParse(approval);
  const signature = !approval
    ? 'absent'
    : !mark.success
      ? 'invalid'
      : mark.data.digest !== digest
        ? 'changed'
        : mark.data.decision;
  for (const [i, row] of draft.lines.entries()) {
    const reason = (): Problem | undefined => {
      if (row.status === 'withdrawn') return 'withdrawn';
      if (row.scope === 'private') return 'private';
      if (row.scope === 'rehearsal') return 'rehearsal';
      if (row.owner !== draft.actor) return 'speaker';
      if (row.scope === 'performance') {
        if (expected !== draft.actor) return 'casting';
        if (row.field !== 'line') return 'source';
        // Free dialogue always needs editorial review, including impersonation.
        return;
      }
      if (row.field === 'line') return 'source';
      if (row.assertion === 'unknown') return 'unverified';
      const agrees = String(profile[row.field]) === row.value;
      if (row.assertion === 'deny') return agrees ? 'denial' : 'unverified';
      if (!agrees) return 'fact';
    };
    const flag = reason();
    if (flag) problems.push({ line: i + 1, reason: flag });
  }
  // No private input, reviewer id, arbitrary string or dialogue in the report.
  // A matching external review record is not proof of the editor's identity.
  return {
    digest,
    actor: draft.actor,
    episode: draft.episode,
    lines: draft.lines.length,
    dialogue: draft.lines.filter((x) => x.scope === 'performance').length,
    problems,
    signature,
    review: problems.length ? 'correct' : signature === 'approved' ? 'verify-editor' : 'needs-editor',
  };
}
