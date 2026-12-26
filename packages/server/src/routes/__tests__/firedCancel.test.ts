import { describe, expect, it, vi } from 'vitest';
import { firedRouter } from '../fired';
import { callLLMWithTimeout } from '../../utils/llm';

vi.mock('../../utils/llm', async importOriginal => ({
  ...(await importOriginal<typeof import('../../utils/llm')>()),
  callLLMWithTimeout: vi.fn(),
}));

describe('interrupted HR turns', () => {
  it.each(['CHAT_REPLY', 'SCORING', 'SUGGESTIONS'] as const)('drops late provider success during %s', async target => {
    const ctl = new AbortController();
    const call = vi.mocked(callLLMWithTimeout).mockReset();
    let propagated = false;
    call.mockImplementation(async (kind, options) => {
      if (kind === target) {
        ctl.abort();
        propagated = !!options.abortSignal?.aborted;
      }
      return { ok: true, text: 'late' };
    });
    const res = await firedRouter.request(target === 'SUGGESTIONS' ? '/suggest' : '/chat', {
      method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'probation-fire', personalityId: 'rookie',
        messages: [{ role: 'user', content: '请等一下' }],
      }),
    });
    expect(res.status).toBe(499);
    expect(propagated).toBe(true);
    expect(await res.text()).toBe('');
    expect(call.mock.calls.map(([kind]) => kind)).toEqual(target === 'SCORING' ? ['CHAT_REPLY', 'SCORING'] : [target]);
  });
});
