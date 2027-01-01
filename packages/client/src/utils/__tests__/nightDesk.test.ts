import { describe, expect, it } from 'vitest';
import { FORTUNE_DECK, QUIZ_QUESTIONS } from '@furball/shared';
import { encodeDraft, readDraft } from '../quizDraft';
import { readDeck, grade } from '../fortuneShareCard';
import { seals } from '../../components/FortuneSeal';
describe('night desk', () => {
  it('keeps partial and complete answers', () => {
    const all = QUIZ_QUESTIONS.map((q) => q.answers.length - 1);
    for (let i = 0; i <= all.length; i++)
      expect(readDraft(encodeDraft(all.slice(0, i)))).toEqual(all.slice(0, i));
  });
  it('drops stale, oversized or invalid drafts', () => {
    for (const raw of [
      null,
      '{',
      '{}',
      encodeDraft([-1]),
      encodeDraft([0.5]),
      encodeDraft([99]),
      encodeDraft([...QUIZ_QUESTIONS.map(() => 0), 0]),
      JSON.stringify({ revision: 'old', answers: [0] }),
    ])
      expect(readDraft(raw)).toEqual([]);
  });
  it('every known seal has an independent motif', () => {
    const art = readDeck({ deck: FORTUNE_DECK }).map((c) => seals[c.id]);
    expect(art.every(Boolean)).toBe(true);
    expect(new Set(art).size).toBe(FORTUNE_DECK.length);
  });
  it('rejects bad data before drawing', () => {
    expect(() => readDeck({ deck: [] })).toThrow();
    expect(() => readDeck({ deck: [{ ...FORTUNE_DECK[0], gradient: ['red', '#ff7aa5'] }] })).toThrow();
  });
  it('uses consistent grade thresholds', () => {
    expect([19, 20, 39, 40, 59, 60, 79, 80].map(grade)).toEqual([
      '大凶',
      '小凶',
      '小凶',
      '中平',
      '中平',
      '小吉',
      '小吉',
      '大吉',
    ]);
  });
});
