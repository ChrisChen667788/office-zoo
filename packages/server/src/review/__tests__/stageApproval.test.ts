import { describe, expect, it } from 'vitest';
import {
  inspectStage,
  stageManifest,
  pendingReview,
  type StageReview,
  type Asset,
} from '../stageApproval';
import { english } from '../../../../client/src/first-show/translation';

const at = Date.parse('2026-01-01T00:00:00.000Z');
const sample = (change?: Asset) =>
  stageManifest((name) => Buffer.from(name === change ? 'replacement' : name));
const original = sample();
function fixture() {
  const form = pendingReview(original);
  for (const item of form.items)
    for (const mark of item.reviews)
      Object.assign(mark, {
        reviewer: 'fixture-' + mark.role,
        decision: 'approved',
        at: new Date(at).toISOString(),
        expires: new Date(at + 60000).toISOString(),
      });
  return form;
}
describe('stage sign-off', () => {
  it('does not infer consent from a template, an absent item or an older record', () => {
    const raw = pendingReview(original);
    expect(inspectStage(original, raw, at).complete).toBe(false);
    expect(inspectStage(original, fixture(), at).complete).toBe(true);
    expect(inspectStage(original, fixture(), at - 1).voice).toBe(false);
    expect(inspectStage(original, fixture(), at + 60000).voice).toBe(false);
    expect(inspectStage(original, fixture(), at).hasText.filter(Boolean)).toHaveLength(69);
  });
  it.each([
    ['stage.png', 'cover'],
    ['show.mp3', 'voice'],
    ['poses.png', 'picture'],
    ['hand.mp4', 'picture'],
  ] as const)(
    'invalidates just the affected assets and derivative export after a change to %s',
    (name, item) => {
      const raw = fixture(),
        check = inspectStage(sample(name), raw, at);
      expect(new Set(check.reasons.map((s) => s.split('/')[0]))).toEqual(new Set([item, 'export']));
      expect(check.voice).toBe(item !== 'voice');
      expect(inspectStage(original, raw, at).complete).toBe(true);
    },
  );
  it('isolates missing permission on one translated beat without muting the original', () => {
    const raw = fixture();
    const missing = raw.items.find((x) => x.item === 'en-16')!;
    missing.reviews[0].decision = 'revoked';
    const check = inspectStage(original, raw, at);
    expect(check.hasText.slice(14, 17)).toEqual([true, false, true]);
    expect(check.voice).toBe(true);
    expect(check.complete).toBe(false);
    const alt = english.map((s, i) => (i === 20 ? 'changed' : s));
    const other = inspectStage(
      stageManifest((x) => Buffer.from(x), alt),
      fixture(),
      at,
    );
    expect(other.hasText.filter(Boolean)).toHaveLength(68);
    expect(other.reasons.some((r) => r.startsWith('export/'))).toBe(true);
  });
  it.each(['duplicate', 'absent', 'role', 'date', 'extra', 'revoke', 'blank', 'invalid'] as const)(
    'rejects %s and suppresses details',
    (which) => {
      const raw: StageReview = fixture(),
        voice = raw.items.find((r) => r.item === 'voice')!;
      if (which === 'duplicate') raw.items.push(voice);
      if (which === 'absent') voice.reviews.pop();
      if (which === 'role') voice.reviews[0].role = 'rights';
      if (which === 'date') voice.reviews[1].expires = new Date(at).toISOString();
      if (which === 'extra') Object.assign(voice, { note: 'private' });
      if (which === 'revoke') voice.reviews[2].decision = 'revoked';
      if (which === 'blank') voice.reviews[0].reviewer = 'unassigned';
      if (which === 'invalid') voice.reviews[0].expires = 'never';
      const result = inspectStage(original, raw, at);
      expect(result.voice || result.complete).toBe(false);
      expect(JSON.stringify(result)).not.toMatch(/private|fixture-|approved/);
    },
  );
});
