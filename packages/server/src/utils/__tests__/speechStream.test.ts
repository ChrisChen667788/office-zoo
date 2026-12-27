import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { publicPrefix, streamOpening } from '../speechStream';
import { callOpeningSpeech } from '../llm';
import { BaseAgent } from '../../agents/BaseAgent';
import { Role, Team } from '@furball/shared';
import { GameEngine } from '../../engine/GameEngine';
import { GamePhase, providerFromBaseURL, thinkingOffRule, type SpeechDelta } from '@furball/shared';

const model = createOpenAICompatible({ name:'offline', baseURL:'http://127.0.0.1:9/v1' }).chatModel('fixture');
const options = { model, system:'role', prompt:'speak', temperature:1, maxOutputTokens:720 };
function sse(parts: string[]) {
  const frames = [...parts, null].map(content => 'data: ' + JSON.stringify({
    id:'1', created:1, object:'chat.completion.chunk', model:'fixture',
    choices:[{index:0,delta:content === null ? {} : {content},finish_reason:content === null ? 'stop' : null}],
  })+'\n\n').join('');
  return new Response(frames+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
}
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('opening preview', () => {
  it('limits the M3 short-dialogue switch to the supported model and host', () => {
    expect(providerFromBaseURL('https://api.minimax.cn/v1')).toBe('minimax');
    expect(providerFromBaseURL('https://api.minimax.cn.other.example/v1')).toBeUndefined();
    expect(thinkingOffRule('minimax','MiniMax-M3')?.value).toEqual({type:'disabled'});
    expect(thinkingOffRule('minimax','MiniMax-M3.1-Flash')).toBeUndefined();
    expect(thinkingOffRule('minimax','MiniMax-M4')).toBeUndefined();
  });
  it('filters reasoning, partial tags and non-dialogue before the cue', () => {
    expect(publicPrefix('模型思考')).toBe('');
    expect(publicPrefix('模型思考</think>[[SAY]]人呢？')).toBe('人呢？');
    expect(publicPrefix('[[SAY]]有谁<thi')).toBe('有谁');
    expect(publicPrefix('[[SAY]]有谁<think>保密')).toBe('有谁');
    expect(publicPrefix('[[SAY]]有谁<think>保密</think>还在')).toBe('有谁还在');
    expect(publicPrefix('未标记台词',true)).toBe('未标记台词');
  });
  it('streams one Chat request through SDK5 with real SSE parsing', async () => {
    const send = vi.spyOn(globalThis,'fetch').mockImplementation(async () =>
      sse(['<thi','nk>保密</think>','[[S','AY]]我','在','场。']));
    const parts: string[]=[];
    const r=await callOpeningSpeech(options,{publish:t=>parts.push(t),signal:new AbortController().signal});
    expect(send).toHaveBeenCalledTimes(1);
    expect(String(send.mock.calls[0][0])).toContain('/chat/completions');
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toMatchObject({stream:true,max_tokens:720});
    expect(parts).toEqual(['我','我在','我在场。']);
    expect(r).toEqual({ok:true,text:'我在场。'});
  });
  it('does not bill a second request on stream failure', async () => {
    const send = vi.spyOn(globalThis,'fetch').mockImplementation(async()=>new Response('no',{status:429}));
    const publish=vi.fn();
    const r=await callOpeningSpeech(options,{publish,signal:new AbortController().signal});
    expect(r.ok).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();
  });
  it('times out a stalled provider without a second request', async () => {
    const send = vi.spyOn(globalThis,'fetch').mockImplementation(async (_,init) => {
      const signal = init!.signal!;
      signal.throwIfAborted();
      return new Promise<Response>((_,reject) => {
        signal.addEventListener('abort',()=>reject(signal.reason), {once:true});
      });
    });
    const publish=vi.fn();
    await expect(streamOpening(options,{publish,signal:new AbortController().signal},60)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();
  });
  it('stops on cancellation, including before sending', async () => {
    const send = vi.spyOn(globalThis,'fetch').mockImplementation(async()=>sse(['[[SAY]]a','b']));
    const ctl=new AbortController();
    const publish=vi.fn(()=>ctl.abort());
    const hooks={publish,signal:ctl.signal};
    await expect(streamOpening(options,hooks,1000)).rejects.toThrow();
    await expect(streamOpening(options,hooks,1000)).rejects.toThrow();
    expect(publish).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('keeps games separate at the same timestamp', () => {
    vi.spyOn(Date, 'now').mockReturnValue(123456789);
    const a = new GameEngine(6), b = new GameEngine(6);
    try { expect(a.state.id).not.toBe(b.state.id); } finally {a.destroy(); b.destroy();}
  });
  it.each([['0',true],['1',false],['1',true]] as const)('first speaker: flag=%s, classic=%s',async (flag,classic)=>{
    vi.stubEnv('OFFICE_ZOO_SPEECH_STREAM',flag);
    vi.stubEnv('DEPLOY_PROFILE','local');
    vi.stubEnv('OPENAI_API_KEY','offline-fixture');
    const e=new GameEngine(6,undefined,classic); e.createPlayers(); e.state.phase=GamePhase.DISCUSSION;
    type Agent={generateSpeech:(a:string,b:unknown,o:{preview?:{publish:(t:string)=>void}})=>Promise<string>};
    const inside=e as unknown as {agents:Map<string,Agent>;runDiscussion:()=>Promise<void>};
    for(const agent of inside.agents.values()) agent.generateSpeech=async(_a,_b,o)=>{
      o.preview?.publish('在');o.preview?.publish('在开会');return '在开会。';
    };
    const snapshots:SpeechDelta[]=[];
    e.on('speech_delta',d=>snapshots.push(d));
    let first='';
    e.on('discussion_speeches',batch=>{first=batch[0].playerId;e.resolveDiscussion();});
    try {
      await inside.runDiscussion();
      expect(snapshots.map(s=>[s.playerId,s.seq])).toEqual(classic && flag==='1'?[[first,1],[first,2]]:[]);
    } finally {e.destroy();}
  });
});

describe('long first lines', () => {
  it('caps the preview at a character boundary and delivers the entire corrected line once', async () => {
    const lead = '会'.repeat(419);
    const tail = '后续'.repeat(500);
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      sse(['[[SA', 'Y]]', lead, '🙋', tail, '。']),
    );
    const publish = vi.fn();
    const result = await callOpeningSpeech(options, { publish, signal: new AbortController().signal });
    expect(publish.mock.calls).toEqual([[lead]]);
    expect(result).toEqual({ ok: true, text: lead + '🙋' + tail + '。' });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('retracts an over-budget stream once and never asks a second provider', async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      sse(['[[SAY]]等一下', '字'.repeat(16384)]),
    );
    const publish = vi.fn();
    const retract = vi.fn();
    vi.stubEnv('OPENAI_API_KEY', 'local-only');
    vi.stubEnv('OPENAI_BASE_URL', 'https://gateway.example/v1');
    const agent = new BaseAgent('p0', '周屿', Role.VILLAGER_CAT, Team.CAT);
    const result = await agent.generateSpeech('offline', [], {
      preview: { publish, retract, signal: new AbortController().signal },
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result).not.toContain('等一下');
    expect(publish.mock.calls).toEqual([['等一下']]);
    expect(retract).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

it.each([
  ['HR：', '请核对交接时间。', '请核对交接时间。'],
  ['<think>隐私</think>HR:', '时间可以再谈。', '时间可以再谈。'],
  ['是这样', '的……今天我先听您说。', '是这样的……今天我先听您说。'],
  ['那您', '再看下日期？', '那您再看下日期？'],
  ['你好', '，我们谈谈交接。', '你好，我们谈谈交接。'],
  ['好的', '我先去查。', '好的我先去查。'],
  ['是这样', '的，我们先核对。', '是这样的，我们先核对。'],
])('accepts an explicit HR lead only in negotiation mode %#', async (lead, text, expected) => {
  vi.spyOn(globalThis,'fetch').mockImplementation(async () => sse([lead, text]));
  const publish = vi.fn();
  const preview = { publish, signal: new AbortController().signal };
  expect(await streamOpening(options, { ...preview, dialogue:'hr' }, 1000)).toBe(expected);
  expect(publish.mock.calls).toEqual([[expected]]);
  publish.mockClear();
  await streamOpening(options, preview, 1000);
  expect(publish).not.toHaveBeenCalled();
});
