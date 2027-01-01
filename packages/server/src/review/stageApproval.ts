import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { captions, inserts } from '../../../client/src/first-show/performance';
import { english } from '../../../client/src/first-show/translation';
import { read } from './recutRead';

const hash = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');
const bind = (value: unknown) => hash(JSON.stringify(value));
export const stageAssets = [
  'stage.png',
  'poses.png',
  'stub.mp4',
  'hand.mp4',
  'bench.mp4',
  'lift.mp4',
  'show.mp3',
] as const;
export type Asset = (typeof stageAssets)[number];
export const readAsset = (file: Asset) =>
  read(
    fileURLToPath(new URL('../../../client/src/first-show/art/' + file, import.meta.url)),
    8 * 1024 * 1024,
  );
const roles = ['direction', 'performance', 'rights'] as const;
const mark = z
  .object({
    role: z.enum(roles),
    digest: z.string().regex(/^[0-9a-f]{64}$/),
    decision: z.enum(['approved', 'pending', 'revoked']),
    reviewer: z.string().regex(/^[a-zA-Z0-9_-]{3,40}$/),
    at: z.string().datetime(),
    expires: z.string().datetime(),
  })
  .strict();
const grant = z.object({ item: z.string().max(48), reviews: z.array(mark).max(3) }).strict();
const form = z
  .object({
    format: z.literal('oz-stage-review-1'),
    episode: z.literal('meeting-light'),
    items: z.array(grant).max(100),
  })
  .strict();
type Role = (typeof roles)[number];
type Item = { item: string; roles: readonly Role[]; digest: string };
export type StageReview = z.infer<typeof form>;
export function stageManifest(load = readAsset, translations: readonly string[] = english) {
  const timing = captions.map(({ index, at, end, text }) => [index, at, end, text]);
  const source = bind(timing);
  const episode = ['meeting-light', 'zhou-yu', source];
  const audio = load('show.mp3');
  const items: Item[] = [];
  const add = (item: string, parts: unknown[], required: readonly Role[] = roles) => {
    items.push({ item, roles: required, digest: bind(['oz-stage-1', item, ...parts]) });
  };
  add('script', [...episode, captions.map((c) => c.prop)], ['direction', 'rights']);
  add('cover', ['meeting-light', hash(load('stage.png'))], ['direction', 'rights']);
  add('picture', [...episode, inserts, stageAssets.slice(1, 6).map((file) => hash(load(file)))]);
  add('voice', [...episode, 'zh-CN', hash(audio)]);
  for (const [i, cue] of timing.entries())
    add('en-' + (i + 1), [...episode, cue, translations[i] ?? ''], ['direction', 'rights']);
  add('export', [items.map(({ item, digest }) => [item, digest]), 'video'], ['direction', 'rights']);
  return { items, source, audio };
}
export function pendingReview(manifest: ReturnType<typeof stageManifest>): StageReview {
  return {
    format: 'oz-stage-review-1',
    episode: 'meeting-light',
    items: manifest.items.map(({ item, digest, roles }) => ({
      item,
      reviews: roles.map((role) => ({
        role,
        digest,
        decision: 'pending',
        reviewer: 'unassigned',
        at: '1970-01-01T00:00:00.000Z',
        expires: '1970-01-01T00:00:00.000Z',
      })),
    })),
  };
}
// Read-only check of local review records. It does not authenticate people or sign on their behalf.
export function inspectStage(
  manifest: ReturnType<typeof stageManifest>,
  raw: unknown,
  now = Date.now(),
) {
  const input = form.safeParse(raw);
  const known = new Set(manifest.items.map((x) => x.item));
  const invalid =
    !input.success ||
    !Number.isSafeInteger(now) ||
    input.data.items.some((x) => !known.has(x.item)) ||
    new Set(input.data.items.map((x) => x.item)).size !== input.data.items.length;
  const records = invalid ? [] : input.data!.items;
  const reasons: string[] = [];
  const valid = new Map<string, number>();
  for (const item of manifest.items) {
    const found = records.find((x) => x.item === item.item);
    const reviews = found?.reviews ?? [];
    if (
      reviews.length !== item.roles.length ||
      new Set(reviews.map((r) => r.role)).size !== reviews.length ||
      reviews.some((r) => !item.roles.includes(r.role))
    ) {
      reasons.push(item.item + '/incomplete');
      continue;
    }
    let end = Infinity;
    for (const r of reviews) {
      const reason =
        r.digest !== item.digest
          ? 'changed'
          : r.decision !== 'approved'
            ? r.decision
            : r.reviewer === 'unassigned' || Date.parse(r.at) > now
              ? 'unconfirmed'
              : Date.parse(r.expires) <= now
                ? 'expired'
                : '';
      if (reason) reasons.push(item.item + '/' + r.role + '/' + reason);
      end = Math.min(end, Date.parse(r.expires));
    }
    if (!reasons.some((v) => v.startsWith(item.item + '/'))) valid.set(item.item, end);
  }
  const script = valid.has('script');
  const voice = script && valid.has('voice');
  const hasText = captions.map((_, i) => script && valid.has('en-' + (i + 1)));
  return {
    invalid,
    reasons,
    voice,
    hasText,
    complete: !invalid && !reasons.length,
    expires: valid.size ? Math.min(...valid.values()) : 0,
  };
}
