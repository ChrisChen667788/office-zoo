import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { talkshowRoutes } from '../../routes/talkshow';
import { wrappedRoutes } from '../../routes/wrapped';
import { sendEmail } from '../../services/emailSender';
import { listPending, reviewSubmission } from '../../services/talkshowUgcStore';

vi.mock('../../services/emailSender', () => ({ sendEmail: vi.fn(), emailConfigured: () => false }));
vi.mock('../../services/talkshowUgcStore', () => ({
  listPending: vi.fn(async () => []),
  reviewSubmission: vi.fn(async () => null),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function run(token: string) {
  const headers = { 'X-Maker-Token': token, 'Content-Type': 'application/json' };
  const pending = await talkshowRoutes.request('/maker/pending', { headers });
  const review = await talkshowRoutes.request('/maker/review/fiction', {
    headers,
    method: 'POST',
    body: JSON.stringify({ decision: 'approved' }),
  });
  const mail = await wrappedRoutes.request('/send-test', {
    headers,
    method: 'POST',
    body: JSON.stringify({ email: 'fiction@example.com', score: 12 }),
  });
  return [pending, review, mail];
}

describe('Maker administration', () => {
  it.each([
    '',
    'short',
    'please_set_a_random_string_here_at_least_16_chars',
    'dev_fixture_for_local_testing',
    'DEV-fixture-for-local-testing',
  ])('fails closed on disabled or reserved configuration %#', async (token) => {
    vi.stubEnv('MAKER_TOKEN', token);
    const replies = await run(token);
    expect(replies.map((r) => r.status)).toEqual([503, 503, 403]);
    expect(listPending).not.toHaveBeenCalled();
    expect(reviewSubmission).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it('revokes the old value immediately and accepts the new one without caching responses', async () => {
    const former = randomUUID(),
      fresh = randomUUID();
    vi.stubEnv('MAKER_TOKEN', former);
    expect(
      (await talkshowRoutes.request('/maker/pending', { headers: { 'X-Maker-Token': former } })).status,
    ).toBe(200);
    vi.stubEnv('MAKER_TOKEN', fresh);
    const denied = await run(former);
    expect(denied.map((r) => r.status)).toEqual([401, 401, 403]);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(reviewSubmission).not.toHaveBeenCalled();
    const allowed = await run(fresh);
    expect(allowed.map((r) => r.status)).toEqual([200, 404, 200]);
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(reviewSubmission).toHaveBeenCalledOnce();
    for (const res of [...allowed, ...denied]) {
      expect(res.headers.get('Cache-Control')).toContain('no-store');
      expect(await res.text()).not.toContain(fresh);
    }
  });
});
