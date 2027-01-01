import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { mkdtempSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  anonymousId,
  cost,
  finish,
  ledgerName,
  policy,
  reconcile,
  reserve,
  snapshot,
  startWindow,
  type Ticket,
} from '../ledger';

const banner = 'OFFLINE_PRIVATE_J4K9';
const root = process.env.FURBALL_TEST_DATA_DIR!;
let dir: string;
const printed: unknown[][] = [];
const day = 3600000 * 24;
const expires = (ms = day) => new Date(Date.now() + ms).toISOString();
const voice = () =>
  Response.json({
    base_resp: { status_code: 0 },
    data: { audio: 'ab'.repeat(128) },
    extra_info: { usage_characters: 12, audio_length: 3810 },
  });
function chat(content = '收到') {
  return Response.json({
    id: 'x',
    object: 'chat.completion',
    created: 1,
    model: 'm',
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 },
  });
}
function ticket(): Ticket {
  return {
    session: anonymousId(),
    job: anonymousId(),
    attempt: 1,
    task: 'SPEECH',
    mode: 'game',
    model: 'gpt-4o-mini',
    chars: null,
  };
}
vi.mock('../../utils/logger', () => {
  const log = (...args: unknown[]) => printed.push(args);
  const logger = { child: () => logger, warn: log, info: log, error: log, debug: log };
  return { logger };
});
beforeEach(() => {
  vi.resetModules();
  dir = mkdtempSync(join(root, 'calls-'));
  printed.length = 0;
  for (const level of ['warn', 'error', 'log'] as const)
    vi.spyOn(console, level).mockImplementation((...args) => {
      printed.push(args);
    });
  for (const [key, value] of Object.entries({
    FURBALL_DATA_DIR: dir,
    OFFICE_ZOO_USAGE: '1',
    LLM_KEY_MODE: 'server',
    OPENAI_MODEL: 'gpt-4o-mini',
    OPENAI_API_KEY: 'operator' + banner,
    OPENAI_BASE_URL: 'https://offline.invalid/v1',
    MINIMAX_API_KEY: banner,
    MINIMAX_TTS_MODEL: 'speech-2.8-hd',
    QINGYUN_API_KEY: banner,
    MINIMAX_BASE_URL: 'https://voice.invalid/v1',
    OFFICE_ZOO_FAST_MODEL: '',
  }))
    vi.stubEnv(key, value);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it('two independent processes compete for the last call', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const file = fileURLToPath(new URL('../ledger.ts', import.meta.url));
  const script =
    "const {reserve}=require(process.argv[1]);try{reserve(process.argv[2],JSON.parse(process.argv[3]));console.log('granted')}catch(e){console.log(e.message)}";
  const outcomes = await Promise.all(
    [0, 1].map(async () =>
      (
        await promisify(execFile)(process.execPath, [
          '--import',
          'tsx',
          '-e',
          script,
          file,
          dir,
          JSON.stringify(ticket()),
        ])
      ).stdout.trim(),
    ),
  );
  expect(outcomes.sort()).toEqual(['Call budget exhausted', 'granted']);
  expect(snapshot(dir).entries).toHaveLength(1);
}, 15000);
it('holds unfinished calls across restart and rollover until explicit verification with the correct job', () => {
  const now = Date.now();
  startWindow(dir, { limit: 2, until: expires(100000) }, true, now);
  const t = reserve(dir, ticket(), () => now);
  expect(() => startWindow(dir, { limit: 2, until: expires() })).toThrow(/active/);
  expect(() => reconcile(dir, t.id, t.job, 'released')).toThrow();
  expect(() => startWindow(dir, { limit: 1, until: expires() }, false, now + 120000)).toThrow(/flight/);
  expect(() => startWindow(dir, { limit: 1, until: expires() }, false, now + 180001)).toThrow(/unresolved/);
  expect(() => reconcile(dir, t.id, anonymousId(), 'released', undefined, now + 180001)).toThrow();
  reconcile(dir, t.id, t.job, 'released', undefined, now + 180001);
  expect(() => reconcile(dir, t.id, t.job, 'charged', 1)).toThrow();
  expect(() => finish(dir, t, { outcome: 'ok', elapsed: 100 })).toThrow();
  startWindow(dir, { limit: 1, until: expires() }, false, now + 180002);
  expect(snapshot(dir).windows).toHaveLength(2);
});
it('prevents duplicate attempts, failed charges are unknown until confirmed, no blind resubmission', () => {
  startWindow(dir, { limit: 4, until: expires() }, true);
  const req = ticket(),
    id = reserve(dir, req);
  expect(() => reserve(dir, req)).toThrow();
  finish(dir, id, { outcome: 'timeout', elapsed: 56 });
  expect(() => reserve(dir, ticket())).toThrow(/unresolved/);
  expect(() => reserve(dir, { ...req, attempt: 2 })).toThrow();
  reconcile(dir, id.id, id.job, 'charged', 125);
  expect(snapshot(dir).entries[0].actual).toBe(125);
  expect(() => reserve(dir, { ...req, attempt: 2 })).toThrow();
  expect(reserve(dir, ticket()).id).toBe(2);
});
it('validates a dated model sheet and rejects extra fields before storage', () => {
  const p = { source: 'subscription', model: 'speech-2.8-hd', date: '2026-01-03' };
  for (const prices of [
    [p, p],
    [{ ...p, model: banner }],
    [{ ...p, date: '2025-02-29' }],
    [{ ...p, body: banner }],
    [{ source: 'speech', date: p.date, model: 'gpt-4o-mini', character: 1 }],
  ]) {
    expect(policy.safeParse({ prices, limit: 1, until: expires() }).success).toBe(false);
  }
  startWindow(dir, { limit: 1, until: expires() }, true);
  expect(() => reserve(dir, { ...ticket(), body: banner } as Ticket)).toThrow();
  expect(() => reserve(dir, { ...ticket(), session: banner })).toThrow();
  expect(snapshot(dir).entries).toEqual([]);
});
it('serializes host voice + chat budget, releases only after reconciliation', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const { generateTTSAudio } = await import('../../services/tts');
  const { chatModel } = await import('../../utils/aiClient');
  const { callLLMWithTimeout } = await import('../../utils/llm');
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => voice());
  await Promise.all([
    generateTTSAudio(banner),
    callLLMWithTimeout('VOTE', { model: chatModel('main', 'gpt-4o-mini'), prompt: banner }),
  ]);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [e] = snapshot(dir).entries;
  expect(e.result).toMatchObject({ outcome: 'ok', audioMs: 3810, billed: 12 });
  expect(cost(e, snapshot(dir).windows[0])).toEqual({ estimate: null, source: 'unknown', date: null });
  reconcile(dir, e.id, e.request.job, 'released');
  expect(await generateTTSAudio('临时测试')).toHaveLength(128);
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('2056 suspends every host provider through restart and release, expires only with a new approved window', async () => {
  const now = Date.now();
  startWindow(dir, { limit: 4, until: expires(100000) }, true);
  const failed = Response.json({ base_resp: { status_code: 2056, status_msg: banner } });
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(failed)
    .mockImplementation(async () => voice());
  const speak = async () => (await import('../../services/tts')).generateTTSAudio(banner);
  expect(await speak()).toBeNull();
  const [e] = snapshot(dir).entries;
  expect(e.result?.outcome).toBe('quota2056');
  reconcile(dir, e.id, e.request.job, 'released');
  vi.resetModules();
  expect(await speak()).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.spyOn(Date, 'now').mockReturnValue(now + 300000);
  expect(await speak()).toBeNull();
  startWindow(dir, { limit: 1, until: expires() }, false);
  expect(await speak()).toHaveLength(128);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(printed)).not.toContain(banner);
});
it('empty, misconfigured, zero-budget and missing ledger fail closed without re-creation', async () => {
  const { generateTTSAudio } = await import('../../services/tts');
  const { chatModel } = await import('../../utils/aiClient');
  const { callLLMWithTimeout } = await import('../../utils/llm');
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => voice());
  const attempt = async () => {
    expect(await generateTTSAudio(banner)).toBeNull();
    expect(
      (await callLLMWithTimeout('SPEECH', { model: chatModel('main', banner), prompt: banner })).ok,
    ).toBe(false);
  };
  await attempt();
  startWindow(dir, { limit: 1, until: expires() }, true);
  vi.stubEnv('OFFICE_ZOO_USAGE', 'enabled');
  await attempt();
  vi.stubEnv('OFFICE_ZOO_USAGE', '1');
  renameSync(join(dir, ledgerName), join(dir, 'backup'));
  await attempt();
  startWindow(dir, { limit: 0, until: expires() }, true);
  await attempt();
  expect(fetch).not.toHaveBeenCalled();
  expect(JSON.stringify(printed)).not.toContain(banner);
});
it('does not charge guests, try host keys after visitor failure or mix browser/hosted speech with host usage', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const { generateTTSAudio } = await import('../../services/tts');
  const { runWithAi } = await import('../../utils/aiClient');
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ base_resp: { status_code: 2056, status_msg: banner } }))
    .mockImplementation(async () => voice());
  const guest = { v: 1 as const, provider: 'deepseek' as const, model: 'deepseek-flash', apiKey: banner };
  await runWithAi({ byok: guest }, () => generateTTSAudio(banner));
  vi.stubEnv('LLM_KEY_MODE', 'byok');
  await generateTTSAudio(banner);
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv('LLM_KEY_MODE', 'server');
  await runWithAi({ byok: { ...guest, tts: { mode: 'minimax', minimaxKey: 'guest' + banner } } }, () =>
    generateTTSAudio(banner),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(snapshot(dir).entries).toEqual([]);
  expect(await generateTTSAudio(banner)).toHaveLength(128);
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('keeps only allowlisted diagnostics, persists no raw conversation, credential, model or provider errors', async () => {
  startWindow(dir, { limit: 2, until: expires() }, true);
  const { chatModel, runWithAi } = await import('../../utils/aiClient');
  const { callLLMWithTimeout } = await import('../../utils/llm');
  const { generateTTSAudio } = await import('../../services/tts');
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ error: { message: banner } }, { status: 401 }))
    .mockRejectedValueOnce(new Error(banner));
  await runWithAi({ byok: null, usageMode: 'fired' }, async () => {
    const reply = await callLLMWithTimeout('CHAT_REPLY', {
      model: chatModel('main', banner),
      prompt: banner,
    });
    expect(reply.errorMessage).not.toContain(banner);
    await generateTTSAudio(banner);
    await generateTTSAudio(banner);
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  const entries = snapshot(dir).entries;
  expect(entries.map((e) => e.result?.outcome)).toEqual(['uncertain', 'rejected']);
  expect(entries[1].request.model).toBe('other');
  expect(entries[0].request.session).toBe(entries[1].request.session);
  expect(readFileSync(join(dir, ledgerName)).includes(banner)).toBe(false);
  expect(JSON.stringify(printed)).not.toContain(banner);
});
it.each([1, 2])(
  'meters the field compatibility retry as a separate attempt within %i calls',
  async (limit) => {
    startWindow(dir, { limit, until: expires() }, true);
    vi.stubEnv('OPENAI_BASE_URL', 'https://api.deepseek.com/v1');
    const { chatModel, runWithAi } = await import('../../utils/aiClient');
    const { callLLMWithTimeout } = await import('../../utils/llm');
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        Response.json({ error: { param: 'thinking', message: 'unsupported parameter' } }, { status: 422 }),
      )
      .mockImplementation(async () => chat());
    const reply = await runWithAi({ byok: null, usageMode: 'game' }, () =>
      callLLMWithTimeout('VOTE', { model: chatModel('main', 'deepseek-flash'), prompt: banner }),
    );
    expect(reply.ok).toBe(limit === 2);
    expect(fetch).toHaveBeenCalledTimes(limit);
    const items = snapshot(dir).entries;
    expect(items).toHaveLength(limit);
    expect(items.at(-1)?.result?.outcome).toBe('rejected');
    expect(items[0].request.job).toBe(items.at(-1)?.request.job);
    expect(items[0].request.attempt).toBe(limit);
  },
);
it('one script uses main and fast text models under one anonymous request; token estimate is separate from actual cost', async () => {
  startWindow(
    dir,
    {
      limit: 3,
      until: expires(),
      prices: [{ model: 'gpt-4o-mini', date: '2026-01-01', source: 'metered', input: 2, output: 4 }],
    },
    true,
  );
  vi.stubEnv('OFFICE_ZOO_FAST_MODEL', 'gpt-4o');
  const { runWithAi } = await import('../../utils/aiClient');
  const { generateTalkshowScript } = await import('../../services/talkshowGenerator');
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(chat('开会上班回家都得打个卡。'.repeat(6)))
    .mockResolvedValueOnce(chat('打卡'));
  await runWithAi({ byok: null, usageMode: 'talkshow' }, () =>
    generateTalkshowScript({ topic: banner, persona: 'yujie', tag: 'kpi' }),
  );
  const { entries, windows } = snapshot(dir);
  expect(entries.map((e) => e.request.model)).toEqual(['gpt-4o', 'gpt-4o-mini']);
  expect(entries[1].request.session).toBe(entries[0].request.session);
  expect(entries[1].result).toMatchObject({ input: 5, output: 3, first: null });
  expect(cost(entries[1], windows[0]).estimate).toBe(22);
  expect(entries[1].actual).toBeNull();
  expect(cost(entries[0], windows[0]).estimate).toBeNull();
});
it('first visible prefix timing is recorded on an actual SDK stream, never reasoning', async () => {
  startWindow(dir, { limit: 2, until: expires() }, true);
  const { callOpeningSpeech } = await import('../../utils/llm');
  const { chatModel } = await import('../../utils/aiClient');
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(
        ['<think>' + banner + '</think>', '[[SAY]]到', '了', null]
          .map(
            (content) =>
              'data: ' +
              JSON.stringify({
                model: 'm',
                id: 'a',
                created: 1,
                object: 'chat.completion.chunk',
                choices: [
                  { index: 0, delta: content ? { content } : {}, finish_reason: content ? null : 'stop' },
                ],
              }) +
              '\n\n',
          )
          .join('') + 'data: [DONE]\n\n',
        { headers: { 'Content-Type': 'text/event-stream' } },
      ),
  );
  const publish = vi.fn();
  await callOpeningSpeech(
    {
      model: chatModel('main', 'gpt-4o-mini'),
      prompt: banner,
      system: '',
      temperature: 1,
      maxOutputTokens: 40,
    },
    { publish, signal: new AbortController().signal },
  );
  expect(publish).toHaveBeenCalledWith('到了');
  const r = snapshot(dir).entries[0].result;
  expect(r?.first).toEqual(expect.any(Number));
  expect(r?.first).toBeLessThanOrEqual(r!.elapsed);
  expect(readFileSync(join(dir, ledgerName)).includes(banner)).toBe(false);
});

it('captures the distinct HR voice route and never sends its request to a fallback even when exhausted', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const { Hono } = await import('hono');
  const { byokMiddleware } = await import('../../utils/byokTransport');
  const { firedRouter } = await import('../../routes/fired');
  const app = new Hono();
  app.use('/api/*', byokMiddleware);
  app.route('/api/fired', firedRouter);
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ error: banner }, { status: 500 }));
  const speech = () =>
    app.request('/api/fired/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personalityId: 'rookie', text: banner }),
    });
  expect((await speech()).status).toBe(500);
  expect((await speech()).status).toBe(404);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(snapshot(dir).entries[0].request).toMatchObject({
    model: 'gpt-4o-mini-tts',
    mode: 'fired',
    task: 'TTS',
  });
  expect(JSON.stringify(printed)).not.toContain(banner);
});
it('holds unmetered generation, keeps guest requests separate and caches only static public persona hints', async () => {
  const { imageGenerationAllowed } = await import('../../utils/assetDirs');
  const { embeddingsAllowed, runWithAi } = await import('../../utils/aiClient');
  expect(imageGenerationAllowed()).toBe(false);
  expect(embeddingsAllowed()).toBe(false);
  vi.stubEnv('OFFICE_ZOO_PUBLIC_PREFIX', '1');
  const { generateTalkshowScript } = await import('../../services/talkshowGenerator');
  startWindow(dir, { limit: 6, until: expires() }, true);
  const requests: string[][] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_i, init) => {
    requests.push(JSON.parse(String(init?.body)).messages.map((m: { content: string }) => m.content));
    return chat('值日这件事一向公平。'.repeat(7));
  });
  const make = (topic: string) => generateTalkshowScript({ topic, persona: 'yujie', tag: 'kpi' });
  await make('A' + banner);
  await make('B' + banner);
  expect(requests[0][0]).toBe(requests[2][0]);
  expect(requests[0][0]).toContain('话题分类');
  expect(requests[0][0]).not.toContain(banner);
  expect(requests[0][1]).not.toBe(requests[2][1]);
  await runWithAi({ byok: { v: 1, provider: 'deepseek', apiKey: banner, model: 'deepseek-chat' } }, () =>
    make(banner),
  );
  expect(requests[4][0]).not.toContain('话题分类');
  expect(snapshot(dir).entries).toHaveLength(4);
});
it('handles 2056 in an HTTP error, missing usage and invalid audio without fabricating zero charges', async () => {
  startWindow(dir, { limit: 5, until: expires() }, true);
  const { generateTTSAudio } = await import('../../services/tts');
  const send = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ data: { audio: 'x'.repeat(500) } }))
    .mockResolvedValueOnce(
      Response.json({ base_resp: { status_code: 2056, status_msg: banner } }, { status: 429 }),
    );
  await generateTTSAudio(banner);
  await generateTTSAudio(banner);
  await generateTTSAudio(banner);
  expect(send).toHaveBeenCalledTimes(2);
  expect(snapshot(dir).entries.map((e) => e.result?.outcome)).toEqual(['quota2056', 'empty']);
});
it('a failed final write never resends and leaves a recoverable reservation in the original file', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const { generateTTSAudio } = await import('../../services/tts');
  const db = join(dir, ledgerName);
  const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    renameSync(db, db + '.held');
    return voice();
  });
  expect(await generateTTSAudio(banner)).toHaveLength(128);
  expect(await generateTTSAudio(banner)).toBeNull();
  renameSync(db + '.held', db);
  expect(snapshot(dir).entries[0].result).toBeNull();
  expect(send).toHaveBeenCalledTimes(1);
});
it('invalid guest credentials are never silently billed to the host while guarded', async () => {
  startWindow(dir, { limit: 1, until: expires() }, true);
  const { Hono } = await import('hono');
  const { byokMiddleware } = await import('../../utils/byokTransport');
  const { firedRouter } = await import('../../routes/fired');
  const { chatModel, runWithAi } = await import('../../utils/aiClient');
  const { callLLMWithTimeout } = await import('../../utils/llm');
  const app = new Hono();
  app.use('/api/*', byokMiddleware);
  app.route('/api/fired', firedRouter);
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => voice());
  const reply = await app.request('/api/fired/tts', {
    method: 'POST',
    headers: { 'X-Byok': 'broken!!', 'Content-Type': 'application/json' },
    body: JSON.stringify({ personalityId: 'rookie', text: banner }),
  });
  expect(reply.status).toBe(404);
  expect(reply.headers.get('X-Byok-Error')).toBe('invalid_byok');
  const result = await runWithAi({ byok: null, byokError: 'invalid_byok' }, () =>
    callLLMWithTimeout('VOTE', { model: chatModel('fast', 'gpt-4o-mini'), prompt: banner }),
  );
  expect(result.reason).toBe('need_key');
  expect(fetch).not.toHaveBeenCalled();
  expect(snapshot(dir).entries).toHaveLength(0);
});
it.each([200, 400])(
  'stops chat quota errors with HTTP %i before the field-retry or any voice fallback',
  async (status) => {
    startWindow(dir, { limit: 3, until: expires() }, true);
    vi.stubEnv('OPENAI_BASE_URL', 'https://api.deepseek.com/v1');
    const { callLLMWithTimeout } = await import('../../utils/llm');
    const { chatModel } = await import('../../utils/aiClient');
    const { generateTTSAudio } = await import('../../services/tts');
    const send = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        Response.json(
          { error: { param: 'thinking', message: 'unsupported parameter ' + banner, code: '2056' } },
          { status },
        ),
      );
    await callLLMWithTimeout('SPEECH', { model: chatModel('main', 'deepseek-flash'), prompt: banner });
    await generateTTSAudio(banner);
    expect(send).toHaveBeenCalledTimes(1);
    expect(snapshot(dir).entries[0].result?.outcome).toBe('quota2056');
    expect(JSON.stringify(printed)).not.toContain(banner);
  },
);

it('matches a provider receipt without persisting or sharing its raw value, refuses duplicates', async () => {
  const { lookupReceipt } = await import('../ledger');
  const { renderReport } = await import('../report');
  const { traceLines } = await import('../traces');
  startWindow(dir, { limit: 4, until: expires() }, true);
  expect(lookupReceipt(dir, banner)).toBeNull();
  const { generateTTSAudio } = await import('../../services/tts');
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    const res = voice();
    res.headers.set('x-request-id', banner);
    return res;
  });
  await generateTTSAudio('公开样例');
  expect(lookupReceipt(dir, banner)).toEqual({ id: 1, windowId: 1, attempt: 1 });
  expect(lookupReceipt(dir, banner + 'X')).toBeNull();
  const first = snapshot(dir);
  expect(first.linked).toEqual([1]);
  expect(JSON.stringify([first, printed, renderReport(first), traceLines(first)])).not.toContain(banner);
  expect(readFileSync(join(dir, ledgerName)).includes(banner)).toBe(false);
  await generateTTSAudio('第二句');
  expect(lookupReceipt(dir, banner)).toBeNull();
  expect(snapshot(dir).linked).toEqual([]);
});
it('captures headers before interruption without duplicating usage, also on a chat error', async () => {
  const { lookupReceipt, captureReceipt } = await import('../ledger');
  const { chatModel } = await import('../../utils/aiClient');
  const { callLLMWithTimeout } = await import('../../utils/llm');
  startWindow(dir, { limit: 4, until: expires() }, true);
  const ref = reserve(dir, ticket());
  const headers = new Headers({ 'x-trace-id': banner });
  captureReceipt(dir, { id: ref.id, job: anonymousId() }, headers);
  expect(lookupReceipt(dir, banner)).toBeNull();
  captureReceipt(dir, ref, headers);
  expect(lookupReceipt(dir, banner)?.id).toBe(ref.id);
  expect(snapshot(dir).entries[0].result).toBeNull();
  const err = Response.json(
    { error: { message: 'denied' } },
    { status: 401, headers: { 'request-id': banner + '-2' } },
  );
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(err);
  await callLLMWithTimeout('CHECK', { model: chatModel('main', 'gpt-4o-mini'), prompt: '测试' });
  expect(lookupReceipt(dir, banner + '-2')?.id).toBe(2);
  expect(snapshot(dir).entries).toHaveLength(2);
  expect(JSON.stringify(printed)).not.toContain(banner);
});

it('shares one outstanding synthesis across ten taps and releases it after settlement', async () => {
  startWindow(dir, { limit: 2, until: expires() }, true);
  const { generateTTSAudio } = await import('../../services/tts');
  const { runWithAi } = await import('../../utils/aiClient');
  let answer!: (res:Response)=>void;
  const delayed=new Promise<Response>(r=>answer=r);
  const send=vi.spyOn(globalThis,'fetch').mockImplementationOnce(()=>delayed).mockImplementation(async()=>voice());
  const room={byok:null};
  const speak=()=>runWithAi(room,()=>generateTTSAudio(banner,'engineer_cat'));
  const wait=Array.from({length:10},speak);
  expect(send).toHaveBeenCalledTimes(1);
  const open=snapshot(dir).entries;
  expect(open).toHaveLength(1);
  expect(open[0].result).toBeNull();
  answer(voice());
  const data=await Promise.all(wait);
  expect(new Set(data).size).toBe(10);
  data[0]![0]=0;
  expect(data.slice(1).every(x=>x?.[0]===0xab)).toBe(true);
  const closed=snapshot(dir).entries;
  expect(closed).toHaveLength(1);
  expect(closed[0].id).toBe(open[0].id);
  expect(closed[0].result?.outcome).toBe('ok');
  expect(await speak()).toHaveLength(128);
  expect(send).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(snapshot(dir))).not.toContain(banner);
});
it('isolates simultaneous dialogue by room, voice and text', async()=>{
  startWindow(dir,{limit:4,until:expires()},true);
  const {generateTTSAudio}=await import('../../services/tts');
  const {runWithAi}=await import('../../utils/aiClient');
  const send=vi.spyOn(globalThis,'fetch').mockImplementation(async()=>voice());
  const room={byok:null};
  const speak=(where=room,line=banner,role='engineer_cat')=>runWithAi(where,()=>generateTTSAudio(line,role));
  const calls=await Promise.all([speak(),speak({byok:null}),speak(room,'另一句'),speak(room,banner,'killer_dog')]);
  expect(calls.every(Boolean)).toBe(true);
  expect(send).toHaveBeenCalledTimes(4);
  expect(snapshot(dir).entries).toHaveLength(4);
});
it('holds one failed synthesis until review, then permits one new attempt',async()=>{
  startWindow(dir,{limit:1,until:expires()},true);
  const {generateTTSAudio}=await import('../../services/tts');
  const {runWithAi}=await import('../../utils/aiClient');
  const send=vi.spyOn(globalThis,'fetch').mockRejectedValueOnce(new DOMException('offline','TimeoutError')).mockImplementation(async()=>voice());
  const room={byok:null};
  const speak=()=>runWithAi(room,()=>generateTTSAudio(banner));
  expect(await Promise.all(Array.from({length:10},speak))).toEqual(Array(10).fill(null));
  expect(await speak()).toBeNull();
  expect(send).toHaveBeenCalledTimes(1);
  const [e]=snapshot(dir).entries;
  expect(e.result?.outcome).toBe('timeout');
  reconcile(dir,e.id,e.request.job,'released');
  expect(await speak()).toHaveLength(128);
  expect(send).toHaveBeenCalledTimes(2);
});
