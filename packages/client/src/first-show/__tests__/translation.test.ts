import { expect, it } from 'vitest';
import { english, translationAt } from '../translation';
import { captions, turns } from '../performance';
import show from '../show';
it('includes every single beat of every line, without moving timings', () => {
  expect(english).toHaveLength(captions.length);
  expect(captions).toHaveLength(show.length + Object.keys(turns).length);
  for (const [i, beat] of captions.entries()) {
    expect(translationAt(beat.at)).toBe(english[i]);
    expect(translationAt(beat.at - 0.00001)).toBe(english[i - 1] ?? '');
    expect(translationAt(beat.end - 0.00001)).toBe(english[i]);
  }
});
it('repeated seeks and a language switch never reveal the turn early', () => {
  for (let i = 0; i < 20; i++) {
    expect(translationAt(36.018)).not.toContain('respect');
    expect(translationAt(36.019)).toContain('respect');
    expect(translationAt(35)).not.toContain('respect');
  }
  expect(translationAt(180, true)).toContain('inside seat');
  expect(translationAt(0)).toBe('');
});
