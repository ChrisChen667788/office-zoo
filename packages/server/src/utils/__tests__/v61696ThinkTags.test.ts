/**
 * v6.169.6 — 正文里的 <think> 思考段要去掉,去掉的字数算进思考字数。
 * MiniMax-M2 等模型把思考写在 message.content 里;不去掉的话,角色会把自己的思考过程当台词念出来。
 */
import { describe, it, expect } from 'vitest';
import { providerFromBaseURL } from '@furball/shared';
import { stripThinkTags } from '../thinkingOff';

describe('stripThinkTags', () => {
  it('没有思考段:原样返回,思考字数 0', () => {
    expect(stripThinkTags('我投 player_2')).toEqual({ text: '我投 player_2', thinkChars: 0 });
  });

  it('开头一段完整的思考:去掉,只留台词', () => {
    const r = stripThinkTags('<think>他刚才在甩锅</think>\n\n我投 player_2');
    expect(r.text.trim()).toBe('我投 player_2');
    expect(r.thinkChars).toBe('他刚才在甩锅'.length);
  });

  it('多段思考夹在正文里:都去掉', () => {
    const r = stripThinkTags('<think>a</think>第一句<think>bb</think>第二句');
    expect(r.text).toBe('第一句第二句');
    expect(r.thinkChars).toBe(3);
  });

  it('被 max_tokens 截断、只有开头没有结尾:从 <think> 起全部算思考,正文为空', () => {
    const r = stripThinkTags('<think>我得先想想谁最可疑,player_1 刚才');
    expect(r.text).toBe('');
    expect(r.thinkChars).toBe('我得先想想谁最可疑,player_1 刚才'.length);
  });

  it('正文后面才开始一段没结束的思考:保留前面的正文', () => {
    const r = stripThinkTags('我投 player_2<think>再想想');
    expect(r.text).toBe('我投 player_2');
    expect(r.thinkChars).toBe(3);
  });

  it('只有结尾没有开头(开头的 <think> 被模型商吃掉):最后一个 </think> 之前都算思考', () => {
    const r = stripThinkTags('他在甩锅</think>我投 player_2');
    expect(r.text).toBe('我投 player_2');
    expect(r.thinkChars).toBe('他在甩锅'.length);
  });
});

describe('providerFromBaseURL — 按接口域名认模型商', () => {
  it('预设里的官方地址都认得出,路径、末尾斜杠、大小写不影响', () => {
    expect(providerFromBaseURL('https://api.deepseek.com')).toBe('deepseek');
    expect(providerFromBaseURL('https://api.deepseek.com/v1/')).toBe('deepseek');
    expect(providerFromBaseURL('https://API.SiliconFlow.cn/v1')).toBe('siliconflow');
    expect(providerFromBaseURL('https://dashscope.aliyuncs.com/compatible-mode/v1')).toBe('dashscope');
    expect(providerFromBaseURL('https://open.bigmodel.cn/api/paas/v4')).toBe('zhipu');
  });

  it('聚合平台、自建网关、相似域名、写错的地址:认不出', () => {
    expect(providerFromBaseURL('https://api.qingyuntop.top/v1')).toBeUndefined();
    expect(providerFromBaseURL('http://127.0.0.1:4010/v1')).toBeUndefined();
    expect(providerFromBaseURL('https://api.deepseek.com.evil.example/v1')).toBeUndefined();
    expect(providerFromBaseURL('https://evil-api.deepseek.com/v1')).toBeUndefined();
    expect(providerFromBaseURL('not a url')).toBeUndefined();
    expect(providerFromBaseURL('')).toBeUndefined();
  });
});
