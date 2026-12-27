import { QUIZ_QUESTIONS as questions } from '@furball/shared';
// An index only means the same thing while both the prompts and option order match.
const revision = JSON.stringify(questions.map((q) => [q.id, q.prompt, q.answers.map((a) => a.text)]));
export function encodeDraft(answers: number[]) {
  return JSON.stringify({ revision, answers });
}
export function readDraft(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const { revision: version, answers } = JSON.parse(raw);
    if (
      version === revision &&
      Array.isArray(answers) &&
      answers.length <= questions.length &&
      answers.every((n, i) => Number.isInteger(n) && n >= 0 && n < questions[i].answers.length)
    )
      return answers;
  } catch {
    /* A corrupt draft must not block starting over. */
  }
  return [];
}
