/**
 * v6.169.6 — 真实调用链(chatModel → @ai-sdk/openai → fetch)上的「关闭思考」与「去掉正文思考段」。
 * 只替换全局 fetch 记录出站请求,不 mock SDK —— 要验证的正是 SDK 真的把字段发出去了。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ByokConfig } from '@furball/shared';

const KEYS = ['DEPLOY_PROFILE', 'LLM_KEY_MODE', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'QINGYUN_API_KEY', 'QINGYUN_BASE_URL', 'MINIMAX_API_KEY'];
const saved: Record<string, string | undefined> = {};

type Sent = { url: string; body: Record<string, unknown> | undefined };
let sent: Sent[] = [];
let respond: (url: string, body: Record<string, unknown> | undefined) => Response;

function chat(content: string, message: Record<string, unknown> = {}, finish = 'stop') {
  return new Response(JSON.stringify({
    id: 'x', object: 'chat.completion', created: 1, model: 'm',
    choices: [{ index: 0, message: { role: 'assistant', content, ...message }, finish_reason: finish }],
    usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(async () => {
  for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
  sent = [];
  respond = () => chat('收到');
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    let body: Record<string, unknown> | undefined;
    try { body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined; } catch { body = undefined; }
    sent.push({ url, body });
    return respond(url, body);
  });
  (await import('../thinkingOff')).resetThinkingOffMemory();
});
afterEach(() => {
  for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  vi.restoreAllMocks();
});

const { chatModel, runWithAi } = await import('../aiClient');
const { callLLMWithTimeout } = await import('../llm');

const byok = (over: Partial<ByokConfig>): ByokConfig => ({ v: 1, provider: 'deepseek', apiKey: 'sk-visitor-test-0123456789', model: 'deepseek-flash', ...over });

describe('正文里的 <think> 思考段', () => {
  it('访客配置:台词里不带思考段,思考字数计入 reasoningChars', async () => {
    respond = () => chat('<think>先看看谁在甩锅</think>\n我投 player_2');
    const r = await runWithAi({ byok: byok({ provider: 'custom', baseURL: 'http://127.0.0.1:9/v1', model: 'MiniMax-M3' }) }, () =>
      callLLMWithTimeout('VOTE', { model: chatModel('fast', 'x'), prompt: '投谁', maxOutputTokens: 20, maxRetries: 0 }));
    expect(r.ok).toBe(true);
    expect(r.text).toBe('我投 player_2');
    expect(r.reasoningChars).toBeGreaterThan(0);
  });

  it('思考段被 max_tokens 截断、正文为空:当作空回复(和其它推理模型一样),不把思考当台词', async () => {
    respond = () => chat('<think>我得先想想谁最可疑', {}, 'length');
    const r = await runWithAi({ byok: byok({ provider: 'custom', baseURL: 'http://127.0.0.1:9/v1', model: 'MiniMax-M3' }) }, () =>
      callLLMWithTimeout('CHECK', { model: chatModel('main', 'x'), prompt: '收到', maxOutputTokens: 16, maxRetries: 0 }));
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('empty');
    expect(r.finishReason).toBe('length');
    expect(r.reasoningChars).toBeGreaterThan(0);
  });

  it('本机 MiniMax 备路回的正文带思考段:去掉再用', async () => {
    process.env.OPENAI_API_KEY = 'sk-primary-test-key';
    process.env.OPENAI_BASE_URL = 'http://127.0.0.1:9/v1';
    process.env.MINIMAX_API_KEY = 'sk-minimax-fallback-test';
    respond = (url) => url.includes('minimax')
      ? new Response(JSON.stringify({ choices: [{ message: { content: '<think>嗯</think>这锅我不背' } }], base_resp: { status_code: 0 } }), { status: 200 })
      : chat('   ');
    const r = await callLLMWithTimeout('SPEECH', { model: chatModel('main', 'gpt-4o-mini'), prompt: '说点什么', maxOutputTokens: 60, maxRetries: 0 });
    expect(r.ok).toBe(true);
    expect(r.text).toBe('这锅我不背');
  });

  it('本机 MiniMax 备路回的全是思考:当作备路没拿到,不把思考当台词', async () => {
    process.env.OPENAI_API_KEY = 'sk-primary-test-key';
    process.env.OPENAI_BASE_URL = 'http://127.0.0.1:9/v1';
    process.env.MINIMAX_API_KEY = 'sk-minimax-fallback-test';
    respond = (url) => url.includes('minimax')
      ? new Response(JSON.stringify({ choices: [{ message: { content: '<think>我得先想想' } }], base_resp: { status_code: 0 } }), { status: 200 })
      : chat('   ');
    const r = await callLLMWithTimeout('SPEECH', { model: chatModel('main', 'gpt-4o-mini'), prompt: '说点什么', maxOutputTokens: 60, maxRetries: 0 });
    expect(r.ok).toBe(false);
  });
});

describe('实际规则表 + 真实 SDK 序列化，网络使用夹具', () => {
  it.each(['deepseek-flash','deepseek-v4-pro','unknown-model'])('短投票 %s',async model=>{
    respond = () => chat('player_2');
    const answer = await runWithAi({byok:byok({model})},()=>callLLMWithTimeout('VOTE',{
      model:chatModel('fast','x'), prompt:'投谁', maxOutputTokens:20, maxRetries:0
    }));
    expect(answer.text).toBe('player_2');
    expect(sent).toHaveLength(1);
    expect(sent[0].body?.thinking).toEqual(model==='unknown-model'?undefined:{type:'disabled'});
  });
  it('明确拒绝后仅重发一次，第二次失败不写入缓存',async()=>{
    const {thinkingOffFetch}=await import('../thinkingOff');
    const f=thinkingOffFetch('deepseek',fetch);
    const init={method:'POST',body:JSON.stringify({model:'deepseek-flash'})};
    respond=()=>new Response(JSON.stringify({error:{param:'thinking',message:'unsupported parameter'}}),{status:422});
    expect((await f('https://api.deepseek.com/chat/completions',init)).status).toBe(422);
    expect(sent.map(s=>s.body?.thinking)).toEqual([{type:'disabled'},undefined]);
    respond=()=>chat('ok');
    await f('https://api.deepseek.com/chat/completions',init);
    expect(sent[2].body?.thinking).toBeDefined();
  });
  it('超时直接交给调用方，禁止自动补发',async()=>{
    const {thinkingOffFetch}=await import('../thinkingOff');
    respond=()=>{throw new DOMException('timed out','TimeoutError')};
    await expect(thinkingOffFetch('deepseek',fetch)('https://api.deepseek.com/chat/completions',
      {method:'POST',body:JSON.stringify({model:'deepseek-flash'})})).rejects.toMatchObject({name:'TimeoutError'});
    expect(sent).toHaveLength(1);
  });
});
