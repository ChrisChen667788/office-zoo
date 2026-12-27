import { expect, it, vi, afterEach } from 'vitest';
import { canStreamTurn, turnStream } from '../turnStream';
import { firedRouter } from '../../routes/fired';
import * as provider from '../llm';
import * as ai from '../aiClient';
const setup = () => {
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.stubEnv('OFFICE_ZOO_HR_STREAM', '1');
  vi.spyOn(ai, 'keyMode').mockReturnValue('server');
  vi.spyOn(ai, 'serverKeyConfigured').mockReturnValue(true);
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
const accept = 'text/event-stream, application/json';
const request = (turnId: string, count = 1) =>
  firedRouter.request('/chat', {
    method: 'POST',
    headers: { accept, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      turnId,
      scenarioId: 'probation-fire',
      personalityId: 'rookie',
      messages: Array.from({ length: count }, () => ({ role: 'user', content: '请给我书面说明。' })),
    }),
  });
it('requires positive consent from both sides, local deployment, server credentials and no BYOK', () => {
  setup();
  expect(canStreamTurn(accept, 'id')).toBe(true);
  expect(canStreamTurn(accept, undefined)).toBe(false);
  expect(canStreamTurn('*/*', 'id')).toBe(false);
  vi.stubEnv('DEPLOY_PROFILE', 'hosted');
  expect(canStreamTurn(accept, 'id')).toBe(false);
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.mocked(ai.serverKeyConfigured).mockReturnValue(false);
  expect(canStreamTurn(accept, 'id')).toBe(false);
  vi.mocked(ai.serverKeyConfigured).mockReturnValue(true);
  vi.mocked(ai.keyMode).mockReturnValue('byok');
  expect(canStreamTurn(accept, 'id')).toBe(false);
  vi.mocked(ai.keyMode).mockReturnValue('server');
  vi.stubEnv('OFFICE_ZOO_HR_STREAM', '0');
  expect(canStreamTurn(accept, 'id')).toBe(false);
});
it('reaches real route with one request, one score and immutable terminal receipt', async () => {
  setup();
  const model = vi.spyOn(provider, 'callPreview').mockImplementation(async (_kind, _request, preview) => {
    preview.publish('核对');
    return { ok: true, text: '核对后回复。' };
  });
  const score = vi.spyOn(provider, 'callLLMWithTimeout').mockResolvedValue({ ok: true, text: '{}' });
  const response = await request('single-receipt');
  expect(response.headers.get('content-type')).toContain('text/event-stream');
  const frames = (await response.text())
    .trim()
    .split('\n\n')
    .map((line) => JSON.parse(line.split('data: ')[1]));
  expect(frames).toMatchObject([
    { seq: 1, turnId: 'single-receipt', data: { text: '核对' } },
    {
      seq: 2,
      turnId: 'single-receipt',
      data: {
        hrMessage: '核对后回复。',
        scoreSource: 'default',
        cue: { currentTactic: 'record', defensiveness: 32 },
      },
    },
  ]);
  expect((await request('single-receipt')).status).toBe(409);
  expect(model).toHaveBeenCalledOnce();
  expect(score).toHaveBeenCalledOnce();
});
it('never scores truncated speech', async () => {
  setup();
  vi.spyOn(provider, 'callPreview').mockResolvedValue({ ok: true, text: '不完整', finishReason: 'length' });
  const score = vi.spyOn(provider, 'callLLMWithTimeout');
  const response = await request('incomplete-turn');
  const text = await response.text();
  expect(text).toContain('event: error');
  expect(text).not.toContain('不完整');
  expect(score).not.toHaveBeenCalled();
});
it('marks missing final score separately and validates turnId before any calls', async () => {
  setup();
  const model = vi.spyOn(provider, 'callPreview').mockResolvedValue({ ok: true, text: '已到末轮。' });
  vi.spyOn(provider, 'callLLMWithTimeout').mockResolvedValue({ ok: true, text: '{}' });
  expect((await request('broken')).ok).toBe(false);
  expect(await (await request('last-round-10', 10)).text()).toContain('"outcomeSource":"unrated-limit"');
  expect(model).toHaveBeenCalledOnce();
});
it('client abort discards late content and closes only once', async () => {
  const client = new AbortController();
  const response = turnStream('cancel-client', client.signal, async (p) => {
    p.publish('初稿');
    await new Promise<void>((done) => p.signal.addEventListener('abort', () => done(), { once: true }));
    p.publish('过期');
    return Response.json({ text: '过期' });
  });
  client.abort();
  const text = await response.text();
  expect(text.match(/event: cancelled/g)).toHaveLength(1);
  expect(text).not.toMatch(/过期|event: final/);
});
it('reader disposal cancels model before late network abort', async () => {
  const client = new AbortController();
  const stop = vi.fn();
  const response = turnStream('cancel-reader', client.signal, async (p) => {
    await new Promise<void>((done) =>
      p.signal.addEventListener(
        'abort',
        () => {
          stop();
          done();
        },
        { once: true },
      ),
    );
    return Response.json({});
  });
  await response.body!.cancel();
  client.abort();
  expect(stop).toHaveBeenCalledOnce();
});
