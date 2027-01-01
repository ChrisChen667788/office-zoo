import { vi, it, expect } from 'vitest';
import { talkshowRoutes } from '../talkshow';
import { runWithAi } from '../../utils/aiClient';
import { ttsRoutes } from '../tts';
vi.mock('../../services/tts', () => ({ generateTTSAudio: vi.fn(async () => Buffer.from([1, 2, 3])) }));
vi.mock('../../services/scriptStore', () => ({
  findUserScript: async (id: string) =>
    id === 'demo-script' ? { text: '排练用的台词', persona: 'shaonv' } : null,
  incrementScriptPlay: vi.fn(),
}));
it.each(['GET', 'POST'])('%s never makes a user script public', async (method) => {
  const r = await talkshowRoutes.request(
    method === 'GET' ? '/tts?scriptId=demo-script' : '/tts',
    method === 'GET'
      ? {}
      : {
          method,
          body: JSON.stringify({ scriptId: 'demo-script' }),
          headers: { 'content-type': 'application/json' },
        },
  );
  expect(r.status).toBe(200);
  expect(r.headers.get('Cache-Control')).toBe('private, no-store');
});
it('keeps ad hoc speech out of HTTP caches', async () => {
  const r = await ttsRoutes.request('/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: '同事发言' }),
  });
  expect(r.status).toBe(200);
  expect(r.headers.get('Cache-Control')).toBe('private, no-store');
});

it('keeps caller-specific seed voices private, even when the same path is public for a default voice', async () => {
  const r = await runWithAi(
    { byok: { v: 1, provider: 'deepseek', model: 'demo', apiKey: 'demo-fixture' } },
    () => talkshowRoutes.request('/tts?scriptId=bit-001'),
  );
  expect(r.status).toBe(200);
  expect(r.headers.get('Cache-Control')).toBe('private, no-store');
});
