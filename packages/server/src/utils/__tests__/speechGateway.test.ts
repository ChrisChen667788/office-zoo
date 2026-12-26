import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BaseAgent } from '../../agents/BaseAgent';
import { GameEngine } from '../../engine/GameEngine';
import {
  BYOK_PROVIDERS,
  GamePhase,
  Role,
  Team,
  type SpeechDelta,
  type SpeechRetraction,
  type ByokConfig,
} from '@furball/shared';
import { chatModel, runWithAi } from '../aiClient';
import { callOpeningSpeech, callLLMWithTimeout } from '../llm';
import { publicPrefix, streamOpening } from '../speechStream';
import { resetThinkingOffMemory, stripThinkTags } from '../thinkingOff';

const modelId = 'test-chat';
const terminal = {
  index: 0,
  finish_reason: 'stop',
  message: { role: 'assistant', content: '[[SAY]]我到站了。' },
};
function json(choices: unknown[] = [terminal], extra = {}) {
  return Response.json({
    id: 'test',
    object: 'chat.completion',
    created: 1,
    model: modelId,
    choices,
    ...extra,
  });
}
function stream() {
  const chunks = [
    { role: 'assistant' },
    { reasoning_content: '不能显示' },
    { content: '[[SA' },
    { content: 'Y]]这' },
    { content: '里。' },
    {},
  ];
  const rows = chunks.map(
    (delta, i) =>
      'data: ' +
      JSON.stringify({
        id: 'test',
        created: 1,
        model: modelId,
        object: 'chat.completion.chunk',
        choices: [{ index: 0, delta, finish_reason: i === chunks.length - 1 ? 'stop' : null }],
      }) +
      '\r\n\r\n',
  );
  const bytes = new TextEncoder().encode(rows.join('') + 'data: [DONE]\r\n\r\n');
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
      controller.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
}
const options = () => ({
  model: chatModel('main', modelId),
  system: 'system',
  prompt: 'prompt',
  temperature: 1,
  maxOutputTokens: 720,
});
const hooks = (publish = vi.fn()) => ({ publish, signal: new AbortController().signal });
beforeEach(() => {
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.stubEnv('LLM_KEY_MODE', 'server');
  vi.stubEnv('OPENAI_API_KEY', 'offline-only');
  vi.stubEnv('OPENAI_BASE_URL', 'https://gateway.example/v1');
  vi.stubEnv('MINIMAX_API_KEY', 'offline-fallback');
  resetThinkingOffMemory();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetThinkingOffMemory();
});

describe('SDK Chat transport across preset profiles (offline)', () => {
  it.each(BYOK_PROVIDERS)(
    '$id accepts split UTF-8 SSE and preserves the request boundary',
    async (preset) => {
      const cfg: ByokConfig = {
        v: 1,
        provider: preset.id,
        apiKey: 'user-fixture-' + preset.id,
        model: preset.suggestedModels[0] ?? modelId,
        ...(preset.id === 'custom' ? { baseURL: 'https://gateway.example/v1' } : {}),
      };
      const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => stream());
      const preview = hooks();
      const result = await runWithAi({ byok: cfg }, () => callOpeningSpeech(options(), preview));
      expect(send).toHaveBeenCalledTimes(1);
      const [url, init] = send.mock.calls[0];
      expect(String(url)).toBe((cfg.baseURL ?? preset.baseURL) + '/chat/completions');
      expect(init?.redirect).toBe('error');
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer ' + cfg.apiKey);
      const request = JSON.parse(String(init?.body));
      expect(request).toMatchObject({ stream: true, model: cfg.model });
      expect(request.thinking).toEqual(preset.id === 'deepseek' ? { type: 'disabled' } : undefined);
      expect(preview.publish.mock.calls.flat()).toEqual(['这', '这里。']);
      expect(result).toEqual({ ok: true, text: '这里。' });
    },
  );
  it.each(BYOK_PROVIDERS)('$id keeps a complete JSON response without a second request', async (preset) => {
    const cfg: ByokConfig = {
      v: 1,
      provider: preset.id,
      apiKey: 'user-fixture-' + preset.id,
      model: preset.suggestedModels[0] ?? modelId,
      ...(preset.id === 'custom' ? { baseURL: 'https://gateway.example/v1' } : {}),
    };
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json());
    const preview = hooks();
    const result = await runWithAi({ byok: cfg }, () => callOpeningSpeech(options(), preview));
    expect(result).toEqual({ ok: true, text: '我到站了。' });
    expect(preview.publish.mock.calls).toEqual([['我到站了。']]);
    expect(send).toHaveBeenCalledOnce();
  });
  it('keeps two accounts separate when requests overlap', async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      const id = new Headers(init?.headers).get('authorization')?.split(' ').pop();
      if (id === 'visitor-one') await new Promise((resolve) => setTimeout(resolve, 5));
      return json([{ ...terminal, message: { role: 'assistant', content: '[[SAY]]' + id } }]);
    });
    const ids = ['visitor-one', 'visitor-two'];
    const results = await Promise.all(
      ids.map((apiKey) =>
        runWithAi(
          {
            byok: { v: 1, provider: 'siliconflow', model: modelId, apiKey },
          },
          () => callOpeningSpeech(options(), hooks()),
        ),
      ),
    );
    expect(send).toHaveBeenCalledTimes(2);
    expect(results.map((x) => x.text)).toEqual(ids);
  });
});

describe('gateway returned plain JSON despite stream=true', () => {
  it('keeps the paid line from the same response, no second generation', async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json());
    const preview = hooks();
    expect(await callOpeningSpeech(options(), preview)).toEqual({ ok: true, text: '我到站了。' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(preview.publish).toHaveBeenCalledTimes(1);
  });
  it('unmarked content only reaches final playback', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      json([
        {
          ...terminal,
          message: { role: 'assistant', reasoning_content: '保密', content: '<Think>保密</Think>到了。' },
        },
      ]),
    );
    const preview = hooks();
    expect(await streamOpening(options(), preview, 1000)).toBe('到了。');
    expect(preview.publish).not.toHaveBeenCalled();
  });
  it.each([
    ['ambiguous', () => json([terminal, terminal])],
    ['filtered', () => json([{ ...terminal, finish_reason: 'content_filter' }])],
    ['incomplete', () => json([{ ...terminal, finish_reason: null }])],
    ['truncated', () => json([{ ...terminal, finish_reason: 'length' }])],
    ['not assistant', () => json([{ ...terminal, message: { ...terminal.message, role: 'user' } }])],
    ['refusal', () => json([{ ...terminal, message: { ...terminal.message, refusal: 'declined' } }])],
    ['tool call', () => json([{ ...terminal, message: { ...terminal.message, tool_calls: [{}] } }])],
    ['error envelope', () => json([terminal], { error: { message: 'not valid' } })],
    ['provider error', () => json([terminal], { base_resp: { status_code: 1001 } })],
    ['malformed', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
    ['oversize', () => json([terminal], { extra: 'x'.repeat(70_000) })],
  ] as const)('drops %s and does not retry', async (_label, response) => {
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => response());
    const preview = hooks();
    expect((await callOpeningSpeech(options(), preview)).ok).toBe(false);
    expect(preview.publish).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('partial reasoning and cue boundaries', () => {
  it('does not announce nested or mixed-case thinking across any chunk boundary', () => {
    const full = '[[SAY]]好<THINK >隐一<think>隐二</think>隐三</THINK>的。';
    const seen = Array.from({ length: full.length }, (_, i) => publicPrefix(full.slice(0, i + 1)));
    expect(new Set(seen)).toEqual(new Set(['', '好', '好的', '好的。']));
    expect(stripThinkTags(full)).toEqual({ text: '[[SAY]]好的。', thinkChars: 6 });
  });
  it('drops incomplete cues and unclosed thoughts from the final speech', () => {
    expect(publicPrefix('[[SA', true)).toBe('');
    expect(publicPrefix('[[SAY]]了解。<Think>保密', true)).toBe('了解。');
    expect(publicPrefix('最后一句<thi', true)).toBe('最后一句');
    expect(publicPrefix('当前值 < 5', true)).toBe('当前值 < 5');
  });
});

describe('end of stream and withdrawal', () => {
  it.each(['length', 'content_filter', null])(
    'withdraws a partial transcript on finish=%s',
    async (finish) => {
      const first = { choices: [{ index: 0, delta: { content: '[[SAY]]不完整' }, finish_reason: null }] };
      const end = { choices: [{ index: 0, delta: {}, finish_reason: finish }] };
      const send = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementation(
          async () =>
            new Response(
              [first, end].map((x) => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n',
              { headers: { 'content-type': 'text/event-stream' } },
            ),
        );
      const preview = { ...hooks(), retract: vi.fn() };
      const agent = new BaseAgent('p0', '周屿', Role.VILLAGER_CAT, Team.CAT);
      const result = await agent.generateSpeech('offline', [], { preview });
      expect(preview.publish).toHaveBeenCalledWith('不完整');
      expect(preview.retract).toHaveBeenCalledOnce();
      expect(result.length).toBeGreaterThan(0);
      expect(result).not.toContain('不完整');
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it('cancels a stalled JSON body when the room closes', async () => {
    const ctl = new AbortController();
    const cancel = vi.fn();
    let signalStart!: () => void;
    const start = new Promise<void>((resolve) => {
      signalStart = resolve;
    });
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          new ReadableStream({
            pull() {
              signalStart();
            },
            cancel,
          }),
          { headers: { 'content-type': 'application/json' } },
        ),
    );
    const preview = { ...hooks(), signal: ctl.signal };
    const result = callOpeningSpeech(options(), preview);
    await start;
    await new Promise((resolve) => setTimeout(resolve, 5));
    ctl.abort();
    expect((await result).ok).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledOnce();
    expect(preview.publish).not.toHaveBeenCalled();
  });

  it('does not reinterpret a normal JSON request or leak provider reasoning', async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      json([
        {
          ...terminal,
          message: {
            role: 'assistant',
            content: '<THINK>隐去</THINK>只留台词',
            reasoning_content: '不显示',
          },
        },
      ]),
    );
    const result = await callLLMWithTimeout('CHECK', options());
    expect(result.text).toBe('只留台词');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each(['local', 'hosted', 'byok', 'visitor'] as const)(
    'retracts once in opted-in local server mode only (%s)',
    async (mode) => {
      vi.stubEnv('OFFICE_ZOO_SPEECH_STREAM', '1');
      if (mode === 'hosted') vi.stubEnv('DEPLOY_PROFILE', 'hosted');
      if (mode === 'byok') vi.stubEnv('LLM_KEY_MODE', 'byok');
      const e = new GameEngine(6, undefined, true);
      e.createPlayers();
      e.state.phase = GamePhase.DISCUSSION;
      const deltas: SpeechDelta[] = [],
        retractions: SpeechRetraction[] = [];
      e.on('speech_delta', (d) => deltas.push(d));
      e.on('speech_retract', (d) => retractions.push(d));
      e.on('discussion_speeches', () => e.resolveDiscussion());
      const inside = e as unknown as { agents: Map<string, BaseAgent>; runDiscussion: () => Promise<void> };
      for (const agent of inside.agents.values()) {
        agent.generateSpeech = async (_, __, opts) => {
          opts?.preview?.publish('半句');
          opts?.preview?.retract?.();
          opts?.preview?.publish('迟到的半句');
          opts?.preview?.retract?.();
          return '终稿';
        };
      }
      try {
        const byok: ByokConfig | null =
          mode === 'visitor' ? { v: 1, provider: 'deepseek', model: modelId, apiKey: 'user-fixture' } : null;
        await runWithAi({ byok }, () => inside.runDiscussion());
        if (mode === 'local') {
          expect(deltas.map((d) => d.text)).toEqual(['半句']);
          expect(retractions).toEqual([
            { gameId: e.state.id, round: e.state.round, playerId: deltas[0].playerId, seq: 2 },
          ]);
        } else {
          expect(deltas).toHaveLength(0);
          expect(retractions).toHaveLength(0);
        }
      } finally {
        e.destroy();
      }
    },
  );
});
