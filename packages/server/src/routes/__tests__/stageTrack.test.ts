import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createHash } from 'node:crypto';
import { stageTrack } from '../stageTrack';
import { stageManifest, pendingReview } from '../../review/stageApproval';

beforeEach(() => {
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.stubEnv('OZ_STAGE_REVIEW', '1');
});
afterEach(() => vi.unstubAllEnvs());
function setup() {
  const now = Date.parse('2026-12-01T12:00:00Z');
  let time = now;
  const data = stageManifest((k) => Buffer.from('fixture:' + k));
  const form = pendingReview(data);
  for (const item of form.items)
    for (const mark of item.reviews)
      Object.assign(mark, {
        reviewer: 'fixture-' + mark.role,
        decision: 'approved',
        at: new Date(now).toISOString(),
        expires: new Date(now + 60000).toISOString(),
      });
  const app = stageTrack(
    () => form,
    () => data,
    () => time,
  );
  const id = createHash('sha256').update(data.audio).digest('hex');
  return {
    form,
    app,
    data,
    get: () => app.request('/voice?revision=' + id),
    expire: () => {
      time += 60000;
    },
  };
}
it('rechecks before every media read, including replay and a cached client asking again', async () => {
  const { form, app, get, data } = setup();
  const first = await app.request('/availability');
  const meta = await first.json();
  expect(meta.en).toHaveLength(69);
  expect(meta.duration).toBe(5000);
  expect(JSON.stringify(meta)).not.toContain('fixture');
  expect(await (await get()).text()).toEqual(data.audio.toString());
  expect((await app.request('/voice?revision=other')).status).toBe(403);
  form.items.find((v) => v.item === 'voice')!.reviews[0].decision = 'revoked';
  const denied = await get();
  expect(denied.status).toBe(403);
  expect(denied.headers.get('cache-control')).toContain('no-store');
  expect(await denied.text()).toBe('');
  const next = await (await app.request('/availability')).json();
  expect(next.voice).toBeNull();
  expect(next.en[2]).toBeTruthy();
});
it('denies one missing entry without shifting other beats and withholds expired tracks', async () => {
  const { form, app, expire, get } = setup();
  form.items.find((v) => v.item === 'en-16')!.reviews = [];
  const { en } = await (await app.request('/availability')).json();
  expect(en[14]).toBeTruthy();
  expect(en[15]).toBeNull();
  expect(en[16]).toBeTruthy();
  expire();
  expect((await get()).status).toBe(403);
  expect(
    (await (await app.request('/availability')).json()).en.every((x: unknown) => x === null),
  ).toBe(true);
});
it('preserves local-only opt-in and refuses broken, private or unknown inputs', async () => {
  const { form, app, get } = setup();
  expect((await app.request('/notes')).status).toBe(404);
  const corrupt = stageTrack(
    () => {
      throw Error('PRIVATE');
    },
    () => stageManifest((k) => Buffer.from(k)),
  );
  const response = await corrupt.request('/availability');
  expect(response.status).toBe(503);
  expect(await response.text()).toBe('');
  Object.assign(form, { note: 'PRIVATE' });
  expect((await app.request('/availability')).status).toBe(403);
  vi.stubEnv('OZ_STAGE_REVIEW', '0');
  expect((await get()).status).toBe(404);
  vi.stubEnv('OZ_STAGE_REVIEW', '1');
  vi.stubEnv('DEPLOY_PROFILE', 'hosted');
  expect((await get()).status).toBe(404);
});
