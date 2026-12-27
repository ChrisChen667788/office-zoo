import { afterEach, expect, it, vi } from 'vitest';
import { Role, Team } from '@furball/shared';
import { BaseAgent } from '../../agents/BaseAgent';
import { directSquadStory } from '../../services/squadDirector';
import { firedRouter } from '../../routes/fired';
import * as provider from '../llm';
import { completeOutput } from '../modelOutput';

const cast = ['player_0', 'player_1', 'player_2'].map((id, i) => ({
  id,
  name: 'Actor ' + i,
  userId: id,
  displayName: '演员 ' + i,
  joinedAt: i,
  isHost: i === 0,
}));
const agent = () => new BaseAgent('player_0', 'Tony', Role.VILLAGER_CAT, Team.CAT, undefined, null);
afterEach(() => {
  vi.restoreAllMocks();
});
it.each(['length', 'tool-calls', 'content-filter', 'error', 'unknown'])(
  'rejects %s even when it looks complete',
  (finishReason) => {
    expect(completeOutput({ ok: true, finishReason })).toBe(false);
  },
);
it('keeps legacy unmarked responses but rejects late completions', () => {
  expect(completeOutput({ ok: true })).toBe(true);
  expect(completeOutput({ ok: true, cancelled: true, finishReason: 'stop' })).toBe(false);
});
it('rejects a truncated vote before target validation, without a second provider request', async () => {
  const call = vi
    .spyOn(provider, 'callLLMWithTimeout')
    .mockResolvedValue({ ok: true, text: 'player_1', finishReason: 'length' });
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  expect(await agent().generateVote('周会', cast)).toBe('player_2');
  expect(call).toHaveBeenCalledTimes(1);
});
it.each([
  'player_1 or player_2',
  'player_1不是我的选择',
  'player_0',
  '{"vote":"player_1","also":"player_2"}',
])('saves the one-shot ghost vote on ambiguity %s', async (text) => {
  vi.spyOn(provider, 'callLLMWithTimeout').mockResolvedValue({ ok: true, text });
  expect(await agent().generateGhostVote('周会', cast)).toBe('pass');
});
it('accepts an explicit single ghost target', async () => {
  vi.spyOn(provider, 'callLLMWithTimeout').mockResolvedValue({
    ok: true,
    text: '{"vote":"player_2"}',
    finishReason: 'stop',
  });
  expect(await agent().generateGhostVote('周会', cast)).toBe('player_2');
});
it('plays all five acts with the original seats after an interrupted director or overlong line', async () => {
  const story = {
    acts: Array.from({ length: 5 }, (_, i) => ({
      index: i + 1,
      title: '分组讨论',
      beats: cast.map((m) => ({ speakerUserId: m.id, speakerLabel: m.name, line: '我来补纪要。' })),
    })),
    recap: {
      headline: '五天的纪要',
      closer: '周末见。',
      awards: cast.map((m) => ({ userId: m.id, label: '记录员', line: m.name })),
    },
  };
  const fn = vi
    .spyOn(provider, 'callLLMWithTimeout')
    .mockResolvedValue({ ok: true, text: JSON.stringify(story), finishReason: 'length' });
  const first = await directSquadStory({ members: cast });
  expect(first.recap.headline).not.toBe(story.recap.headline);
  expect(first.acts.length).toBe(5);
  fn.mockResolvedValue({ ok: true, text: JSON.stringify(story), finishReason: 'stop' });
  expect((await directSquadStory({ members: cast })).acts).toEqual(story.acts);
  story.acts[0].beats[0].line = 'a'.repeat(1201);
  fn.mockResolvedValue({ ok: true, text: JSON.stringify(story) });
  expect((await directSquadStory({ members: cast })).acts).toEqual(first.acts);
  expect(fn).toHaveBeenCalledTimes(3);
});
const turn = () =>
  firedRouter.request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenarioId: 'probation-fire',
      personalityId: 'rookie',
      messages: [{ role: 'user', content: '请给我书面说明。' }],
    }),
  });
it('does not run a score on truncated dialogue', async () => {
  const fn = vi
    .spyOn(provider, 'callLLMWithTimeout')
    .mockResolvedValue({ ok: true, text: '话还没讲完', finishReason: 'length' });
  expect((await turn()).status).toBe(503);
  expect(fn).toHaveBeenCalledTimes(1);
});
it('does not use truncated scoring JSON for a provisional win', async () => {
  const scores = { legalKnowledge: 80, negotiationSkill: 81, emotionalControl: 82, evidenceAwareness: 83 };
  vi.spyOn(provider, 'callLLMWithTimeout')
    .mockResolvedValueOnce({ ok: true, text: '我去核对一下。' })
    .mockResolvedValueOnce({
      ok: true,
      text: JSON.stringify({
        scores,
        isOver: true,
        outcome: { compensationMonths: 1, maxPossible: 1, summary: '完成' },
      }),
      finishReason: 'length',
    });
  expect(await (await turn()).json()).toMatchObject({ isOver: false, scoreSource: 'default', outcome: null });
});
