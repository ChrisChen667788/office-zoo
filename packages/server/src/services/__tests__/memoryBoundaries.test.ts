import { it, expect, vi, beforeEach } from 'vitest';
import {
  Team,
  Role,
  Personality,
  WinCondition,
  type GameLocale,
  type RelationEdge,
  type RelationEvent,
} from '@furball/shared';
import { memoryKey, roundNote } from '../memoryScope';
import { writeMemory, writeMemoryBatch } from '../memoryWrite';
import { recallMemories } from '../memoryRecall';
import { publicEdges } from '../../routes/relations';
import { GameEngine } from '../../engine/GameEngine';
import { BaseAgent } from '../../agents/BaseAgent';

const mock = vi.hoisted(() => ({
  query: vi.fn(),
  embed: vi.fn(),
  listing: vi.fn(),
  ingest: vi.fn(),
  say: vi.fn(),
}));
vi.mock('../pgvectorClient', () => ({
  ensureSchema: async () => {},
  getPool: () => ({ query: mock.query }),
}));
vi.mock('../memoryEmbedder', () => ({
  embedOne: mock.embed,
  embedMany: async (v: string[]) => v.map(() => null),
}));
vi.mock('../replayStore', () => ({ listRecentReplays: mock.listing }));
vi.mock('../relationStore', () => ({ getEdgesFor: async () => [], ingestRelationEvents: mock.ingest }));
vi.mock('../../utils/llm', () => ({ callLLMWithTimeout: mock.say }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  mock.query.mockResolvedValue({ rows: [] });
  mock.embed.mockResolvedValue(null);
  mock.listing.mockResolvedValue([{ gameId: 'game_demo' }]);
  mock.say.mockResolvedValue({ ok: true, text: 'Noted.' });
});
const locales: GameLocale[] = ['zh', 'en', 'ja', 'ko'];
it.each(locales)('uses one key for single, batch and recall in %s', async (locale) => {
  const key = locale === 'zh' ? 'introvert' : 'introvert@' + locale;
  const note = roundNote(locale, 3, 'Alice');
  const row = {
    agentArchetype: 'introvert',
    locale,
    kind: 'event' as const,
    content: note,
    targetUserId: 'a-person',
  };
  await writeMemory(row);
  await writeMemoryBatch([row, row]);
  await recallMemories({ ...row, query: 'Alice' });
  const calls = mock.query.mock.calls;
  expect(calls.length).toBe(3);
  for (const [, args] of calls) expect(args.slice(0, 2)).toEqual([key, 'a-person']);
  expect(calls[1][1][9]).toBe(key);
  expect(calls[2][0]).toContain('target_user_id = $2');
  expect(new Set([roundNote(locale, 3), note, roundNote(locale, 3, undefined, true)]).size).toBe(3);
});
it.each([true, false])('limits both search paths for anonymous audiences, vector=%s', async (vector) => {
  mock.embed.mockResolvedValue(vector ? [0.5, 0.7] : null);
  await recallMemories({ agentArchetype: 'introvert', query: 'Alice' });
  const [sql, bindings] = mock.query.mock.calls[0];
  expect(sql.match(/target_user_id IS NULL/g)).toHaveLength(vector ? 2 : 1);
  expect(bindings[0]).toBe('introvert');
});
it('does not let a bar identity opt into a different locale', () => {
  expect(() => memoryKey('introvert@ja')).toThrow();
  expect(() => memoryKey('introvert', 'unknown' as GameLocale)).toThrow();
});
it.each(locales)('reads only corresponding dialogue memory in a live agent %s', async (locale) => {
  const agent = new BaseAgent(
    'p0',
    'Alice',
    Role.VILLAGER_CAT,
    Team.CAT,
    Personality.INTROVERT,
    'a-person',
    undefined,
    locale,
  );
  const note = roundNote(locale, 3, 'Bob');
  mock.query.mockResolvedValue({
    rows: [
      {
        id: 8,
        kind: 'event',
        content: note,
        importance: 1,
        source_game_id: 'old',
        source_round: 3,
        ts: new Date(),
        distance: 0,
      },
    ],
  });
  await agent.generateSpeech('New meeting', [], { gameId: 'new', round: 1 });
  expect(mock.query.mock.calls[0][1].slice(0, 2)).toEqual([memoryKey('introvert', locale), 'a-person']);
  expect(mock.say.mock.calls[0][1].prompt).toContain(note);
});
const edge: RelationEdge = {
  holderId: 'introvert',
  aboutId: 'workaholic',
  score: -45,
  count: 1,
  lastGameId: 'game_demo',
  lastKind: 'backstab',
  lastRound: 3,
  lastTs: 123,
};
it('never exposes hosted room IDs or private fields in a relationship', async () => {
  vi.stubEnv('DEPLOY_PROFILE', 'hosted');
  const data = await publicEdges([Object.assign({}, edge, { privateNote: 'secret' })]);
  expect(mock.listing).not.toHaveBeenCalled();
  expect(JSON.stringify(data)).not.toMatch(/game_demo|secret/);
  expect(data[0].replayAvailable).toBe(false);
});
it('distinguishes an archived replay from an expired replay', async () => {
  const result = await publicEdges([
    edge,
    { ...edge, lastGameId: 'game_expired' },
    { ...edge, lastGameId: '../../path' },
  ]);
  expect(result.map((x) => x.replayAvailable)).toEqual([true, false, false]);
  expect(result[2].lastGameId).toBe('');
});
it('does not publish team information mid-game and preserves duplicated personalities', async () => {
  const e = new GameEngine(10);
  e.createPlayers();
  const inner = e as unknown as { recordRoundRelations(a: object): Promise<void> };
  const players = [
    { id: 'out', team: 'cat', personality: 'introvert' },
    { id: 'a', team: 'cat', personality: 'workaholic' },
    { id: 'b', team: 'dog', personality: 'workaholic' },
  ];
  await inner.recordRoundRelations({
    gameId: e.state.id,
    round: 2,
    eliminatedId: 'out',
    players,
    votes: { a: 'out', b: 'out' },
  });
  expect(mock.ingest).not.toHaveBeenCalled();
  e.emit('game_over', { winner: WinCondition.CAT_WIN, reason: 'done' });
  await vi.waitFor(() => expect(mock.ingest).toHaveBeenCalledOnce());
  const batch = mock.ingest.mock.calls[0][0] as RelationEvent[];
  expect(batch.slice(0, 2).map((x) => x.kind)).toEqual(['backstab', 'voted_out']);
  e.destroy();
});
