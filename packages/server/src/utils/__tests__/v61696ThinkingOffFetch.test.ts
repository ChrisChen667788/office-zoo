/**
 * v6.169.6 — thinkingOffFetch 的机制(和具体哪家用什么参数无关,用一条假规则测)。
 *
 * 承重的两点:
 *   1. 发往 /chat/completions 的请求体里加上关闭思考的字段,其它请求原样透传;
 *   2. 加了字段后回 400 / 422,去掉字段重发,并且只有重发成功才记住 —— 最坏情况是思考没关掉,
 *      不能让游戏请求全部失败。只处理明确拒绝新增字段的错误。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@furball/shared', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@furball/shared')>();
  return {
    ...orig,
    thinkingOffRule: (provider: string, model: string) =>
      provider === 'deepseek' && !model.startsWith('no-rule')
        ? { field: 'thinking', value: { type: 'disabled' }, source: 'test' }
        : undefined,
  };
});

const { thinkingOffFetch, resetThinkingOffMemory } = await import('../thinkingOff');

type Sent = { url: string; method?: string; body?: Record<string, unknown> | string };
let sent: Sent[] = [];
/** 每次调用按顺序取一个响应;不够就回 200。 */
let replies: Array<() => Response> = [];

const ok = () => new Response(JSON.stringify({ choices: [{ message: { content: '收到' } }] }), { status: 200 });
const rejectThinking = () => new Response(JSON.stringify({ error: { message: 'Unrecognized request argument supplied: thinking' } }), { status: 400 });
const otherBadRequest = () => new Response(JSON.stringify({ error: { message: 'max_tokens must be positive' } }), { status: 400 });
const vagueReject = () => new Response(JSON.stringify({ error: { message: 'Invalid request parameters' } }), { status: 422 });

const base: typeof fetch = async (input, init) => {
  let body: Sent['body'] = init?.body as string | undefined;
  try { if (typeof init?.body === 'string') body = JSON.parse(init.body); } catch { /* 原样记 */ }
  sent.push({ url: String(input), method: init?.method, body });
  return (replies.shift() ?? ok)();
};

const CHAT = 'https://api.deepseek.com/chat/completions';
const post = (body: unknown, url = CHAT) => ({ url, init: { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json' } } });

beforeEach(() => {
  sent = [];
  replies = [];
  resetThinkingOffMemory();
});

describe('thinkingOffFetch', () => {
  it('对话请求:请求体加上关闭思考的字段,其它字段不变', async () => {
    const f = thinkingOffFetch('deepseek', base);
    const { url, init } = post({ model: 'deepseek-flash', messages: [{ role: 'user', content: 'hi' }], max_tokens: 20 });
    const res = await f(url, init);
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual({ model: 'deepseek-flash', messages: [{ role: 'user', content: 'hi' }], max_tokens: 20, thinking: { type: 'disabled' } });
  });

  it('调用方自己传了同名字段:不覆盖', async () => {
    const f = thinkingOffFetch('deepseek', base);
    const { url, init } = post({ model: 'deepseek-flash', thinking: { type: 'enabled' } });
    await f(url, init);
    expect((sent[0].body as Record<string, unknown>).thinking).toEqual({ type: 'enabled' });
  });

  it('不认识的模型商、规则不覆盖的模型:原样透传', async () => {
    const { url, init } = post({ model: 'deepseek-flash' });
    await thinkingOffFetch(undefined, base)(url, init);
    await thinkingOffFetch('deepseek', base)(url, { ...init, body: JSON.stringify({ model: 'no-rule-model' }) });
    expect(sent.map((s) => s.body)).toEqual([{ model: 'deepseek-flash' }, { model: 'no-rule-model' }]);
  });

  it('不是对话请求(/models、GET、非 JSON 体):原样透传', async () => {
    const f = thinkingOffFetch('deepseek', base);
    await f('https://api.deepseek.com/models', { method: 'GET' });
    await f('https://api.deepseek.com/audio/speech', { method: 'POST', body: JSON.stringify({ model: 'deepseek-flash' }) });
    await f(CHAT, { method: 'POST', body: 'not json' });
    await f(CHAT, { method: 'POST', body: '[1,2]' });
    expect(sent.map((s) => s.body)).toEqual([undefined, { model: 'deepseek-flash' }, 'not json', [1, 2]]);
  });

  it('URL 对象和带末尾斜杠的地址也算对话请求', async () => {
    const f = thinkingOffFetch('deepseek', base);
    await f(new URL('https://api.deepseek.com/v1/chat/completions/'), { method: 'POST', body: JSON.stringify({ model: 'm' }) });
    expect((sent[0].body as Record<string, unknown>).thinking).toEqual({ type: 'disabled' });
  });

  it('模型商回 400:去掉字段重发一次,返回重发的结果', async () => {
    replies = [rejectThinking, ok];
    const f = thinkingOffFetch('deepseek', base);
    const { url, init } = post({ model: 'deepseek-flash', max_tokens: 20 });
    const res = await f(url, init);
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(sent[0].body).toMatchObject({ thinking: { type: 'disabled' } });
    expect(sent[1].body).toEqual({ model: 'deepseek-flash', max_tokens: 20 });
  });

  it('重发成功后记住:同一模型之后不再加字段,也不再多发一次;别的模型照旧加', async () => {
    replies = [rejectThinking, ok];
    const f = thinkingOffFetch('deepseek', base);
    await f(...Object.values(post({ model: 'old-model' })) as [string, RequestInit]);
    sent = [];
    await f(...Object.values(post({ model: 'old-model' })) as [string, RequestInit]);
    await f(...Object.values(post({ model: 'deepseek-flash' })) as [string, RequestInit]);
    expect(sent).toHaveLength(2);
    expect(sent[0].body).toEqual({ model: 'old-model' });
    expect(sent[1].body).toMatchObject({ thinking: { type: 'disabled' } });
  });

  it('重发也失败:不记住(偶发错误不能让这个模型永久不关思考),下次照旧先带字段', async () => {
    replies = [rejectThinking, () => new Response('upstream down', { status: 503 })];
    const f = thinkingOffFetch('deepseek', base);
    const first = await f(...Object.values(post({ model: 'm' })) as [string, RequestInit]);
    expect(first.status).toBe(503);
    sent = [];
    await f(...Object.values(post({ model: 'm' })) as [string, RequestInit]);
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toMatchObject({ thinking: { type: 'disabled' } });
  });

  it.each([vagueReject, otherBadRequest])('字段无关或诊断模糊时原样返回，不再请求', async reply => {
    replies = [reply];
    const f = thinkingOffFetch('deepseek', base);
    const {url, init} = post({model:'m'});
    const res = await f(url, init);
    expect(res.status).toBe(reply().status);
    expect(await res.text()).toBe(await reply().text());
    expect(sent).toHaveLength(1);
  });

  it('其它错误(401 / 429 / 500):不重发', async () => {
    for (const status of [401, 429, 500]) {
      sent = [];
      replies = [() => new Response('x', { status })];
      const res = await thinkingOffFetch('deepseek', base)(...Object.values(post({ model: 'm' })) as [string, RequestInit]);
      expect(res.status).toBe(status);
      expect(sent).toHaveLength(1);
    }
  });

  it('同一个模型名在不同地址(不同模型商实例)分开记', async () => {
    replies = [rejectThinking, ok];
    const f = thinkingOffFetch('deepseek', base);
    await f(...Object.values(post({ model: 'm' }, 'https://a.example/v1/chat/completions')) as [string, RequestInit]);
    sent = [];
    await f(...Object.values(post({ model: 'm' }, 'https://b.example/v1/chat/completions')) as [string, RequestInit]);
    expect(sent[0].body).toMatchObject({ thinking: { type: 'disabled' } });
  });

  it('请求的中止信号原样传给重发', async () => {
    replies = [rejectThinking, ok];
    const signals: Array<AbortSignal | null | undefined> = [];
    const spy: typeof fetch = async (input, init) => { signals.push(init?.signal); return base(input, init); };
    const ctl = new AbortController();
    await thinkingOffFetch('deepseek', spy)(CHAT, { method: 'POST', body: JSON.stringify({ model: 'm' }), signal: ctl.signal });
    expect(signals).toEqual([ctl.signal, ctl.signal]);
  });
});
