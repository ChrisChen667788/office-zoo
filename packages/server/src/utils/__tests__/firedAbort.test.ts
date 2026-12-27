import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { callLLMWithTimeout } from '../llm';
import { llmStatsSnapshot } from '../llmStats';

const model = createOpenAICompatible({
  name: 'fixture', baseURL: 'http://127.0.0.1:9/v1',
}).chatModel('fixture');

beforeEach(() => {
  vi.stubEnv('LLM_KEY_MODE', 'server');
  vi.stubEnv('MINIMAX_API_KEY', 'offline-fixture');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('fired caller cancellation', () => {
  it('never starts a cancelled request', async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected'));
    const result = await callLLMWithTimeout('CHAT_REPLY', { model, prompt: 'test', abortSignal: AbortSignal.abort() });
    expect(result).toMatchObject({ ok: false, cancelled: true });
    expect(send).not.toHaveBeenCalled();
  });

  it.each(['CHAT_REPLY', 'SCORING', 'SUGGESTIONS'] as const)('aborts %s without retry or provider failure', async kind => {
    const ctl = new AbortController();
    const before = llmStatsSnapshot().calls;
    let seen = false;
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      const signal = init!.signal!;
      ctl.abort();
      seen = signal.aborted;
      signal.throwIfAborted();
      throw new Error('signal not propagated');
    });
    const result = await callLLMWithTimeout(kind, { model, prompt: 'test', abortSignal: ctl.signal });
    expect(result).toMatchObject({ ok: false, cancelled: true });
    expect(send).toHaveBeenCalledTimes(1);
    expect(seen).toBe(true);
    expect(llmStatsSnapshot().calls).toBe(before);
  });

  it('forwards cancellation into an already-started fallback', async () => {
    const ctl = new AbortController();
    const send = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockImplementationOnce(async (_, init) => {
        ctl.abort();
        init!.signal!.throwIfAborted();
        throw new Error('signal not propagated');
      });
    const result = await callLLMWithTimeout('CHAT_REPLY', { model, prompt: 'test', abortSignal: ctl.signal });
    expect(result.cancelled).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][1]?.signal?.aborted).toBe(true);
  });
});
