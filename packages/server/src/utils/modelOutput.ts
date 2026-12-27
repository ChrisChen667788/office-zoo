import { z } from 'zod';
import { SQUAD_ACT_COUNT } from '@furball/shared';

// Accept one JSON value (possibly in a markdown fence), never concatenate
// fragments or extract a plausible-looking vote out of a contradiction.
function decode(raw: string): unknown {
  const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(s); } catch { return undefined; }
}

const sentence = z.string().trim().min(1).max(1200);

// A gateway may omit finish_reason on an otherwise complete legacy response.
// An explicit non-stop reason disqualifies even a syntactically valid prefix.
export function completeOutput(result: {ok: boolean; finishReason?: string; cancelled?: boolean}) {
  return result.ok && !result.cancelled && (result.finishReason === undefined || result.finishReason === 'stop');
}
export function readVote(raw: string, voter: string, candidates: { id: string }[], abstain: 'skip'|'pass' = 'skip') {
  const value = raw.trim();
  const target = z.string().refine(id => id === abstain ||
    (id !== voter && candidates.some(c => c.id === id)));
  const parsed = z.object({ vote: target }).strict().safeParse(
    value.startsWith('{') || value.startsWith('```') ? decode(value) : { vote: value },
  );
  return parsed.success ? parsed.data.vote : null;
}

export function readPlay(raw: string, userIds: string[]) {
  const roster = new Set(userIds);
  const member = z.string().refine(id => roster.has(id));
  const script = z.object({
    acts: z.array(z.object({
      index: z.number().int(),
      title: sentence,
      beats: z.array(z.object({
        speakerUserId: z.union([member, z.literal('narrator')]),
        speakerLabel: sentence, line: sentence,
      })).min(1).max(24),
      realLifePrompt: z.object({ targetUserId: member, prompt: sentence })
        .nullish().transform(v => v ?? undefined),
    })).length(SQUAD_ACT_COUNT).refine(acts => acts.every((a, i) => a.index === i + 1)),
    recap: z.object({
      headline: sentence, closer: sentence,
      awards: z.array(z.object({ userId: member, label: sentence, line: sentence }))
        .max(roster.size).refine(xs => new Set(xs.map(x => x.userId)).size === xs.length),
    }),
  });
  const parsed = script.safeParse(decode(raw));
  return parsed.success ? parsed.data : null;
}

const points = z.number().finite().min(0).max(100);
const scorecard = z.object({
  scores: z.object({
    legalKnowledge: points, negotiationSkill: points,
    emotionalControl: points, evidenceAwareness: points,
  }),
  lawyerTip: sentence.nullish(),
  keyMoment: sentence.nullish(),
  isOver: z.boolean(),
  outcome: z.object({
    compensationMonths: z.number().finite().nonnegative(),
    maxPossible: z.number().finite().nonnegative(),
    summary: sentence,
  }).nullish(),
}).refine(v => v.isOver === Boolean(v.outcome));

export function readScore(raw: string) {
  const parsed = scorecard.safeParse(decode(raw));
  return parsed.success ? parsed.data : null;
}
