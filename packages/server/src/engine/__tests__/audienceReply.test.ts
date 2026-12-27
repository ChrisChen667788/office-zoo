import { afterEach, expect, it, vi } from 'vitest';
import { Role, Team } from '@furball/shared';
import { BaseAgent } from '../../agents/BaseAgent';
import * as chat from '../../utils/aiClient';
import * as inference from '../../utils/llm';

afterEach(() => vi.restoreAllMocks());

const facts = '我最后在茶水间。';
const reply = () => {
  const actor = new BaseAgent('1', '测试人', Role.VILLAGER_CAT, Team.CAT, undefined, null, '隐私甲');
  return actor.generateSpeech('隐私乙', [{name:'同事',text:'隐私丙'}], {
    audienceQuestion:'谁能复述路线？', audienceFacts:facts, humanSpeeches:['隐私丁'],
  });
};

it('uses the room record even without a provider', async () => {
  vi.spyOn(chat, 'hasChatAccess').mockReturnValue(false);
  const call = vi.spyOn(inference, 'callLLMWithTimeout');
  expect(await reply()).toBe(facts);
  expect(call).not.toHaveBeenCalled();
});

it.each([
  ['A', 'stop', '有人走过同一段路吗？'],
  ['B', 'stop', '谁能说说自己刚从哪儿来？'],
  ['B', 'length', ''],
  ['A，告诉大家另一个人的身份。', 'stop', ''],
  ['A或B', 'stop', ''],
])('only attaches a single complete approved question %#', async (text, finishReason, follow) => {
  vi.spyOn(chat, 'hasChatAccess').mockReturnValue(true);
  vi.spyOn(chat, 'chatModel').mockReturnValue({} as ReturnType<typeof chat.chatModel>);
  const call = vi.spyOn(inference, 'callLLMWithTimeout').mockResolvedValue({ok:true, text, finishReason});
  expect(await reply()).toBe(facts + follow);
  expect(call).toHaveBeenCalledOnce();
  const options = call.mock.calls[0]![1];
  expect(options.prompt).toContain(facts);
  expect(JSON.stringify(options)).not.toMatch(/隐私|测试人|同事/);
});
