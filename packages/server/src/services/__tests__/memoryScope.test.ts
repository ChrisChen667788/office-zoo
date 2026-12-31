import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recallMemories } from '../memoryRecall';
import { memoryRoutes } from '../../routes/memory';

const { query, embed, ensure } = vi.hoisted(() => ({
  query: vi.fn(), embed: vi.fn(), ensure: vi.fn(),
}));
vi.mock('../pgvectorClient', () => ({ ensureSchema: ensure, getPool: () => ({ query }) }));
vi.mock('../memoryEmbedder', () => ({ embedOne: embed, clearEmbeddingCache: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  query.mockResolvedValue({ rows: [] });
});
describe('cross-game recall', () => {
  for (const vec of [null, [1, 0]]) {
    it('limits guests to unowned rows in every branch, embedding=' + !!vec, async () => {
      embed.mockResolvedValue(vec);
      for (const user of [undefined, null, '']) {
        await recallMemories({ agentArchetype: 'editor', targetUserId: user, query: 'hello' });
        const [sql] = query.mock.calls.at(-1)!;
        expect(sql.match(/target_user_id IS NULL/g)).toHaveLength(vec ? 2 : 1);
      }
    });
    it('keeps every personal and player filter, embedding=' + !!vec, async () => {
      embed.mockResolvedValue(vec);
      await recallMemories({ agentArchetype: 'editor', targetUserId: 'alice-123', targetPlayerId: 'npc', kind: 'event', query: 'hello' });
      const [sql, params] = query.mock.calls[0];
      expect(sql.match(/target_user_id = \$2 AND target_player_id = \$3 AND kind = \$4/g)).toHaveLength(vec ? 2 : 1);
      expect(params.slice(0,4)).toEqual(['editor', 'alice-123', 'npc', 'event']);
    });
  }
  it('recovers after an unavailable store and keeps personal responses out of caches', async () => {
    ensure.mockRejectedValueOnce(new Error('offline'));
    const read = () => memoryRoutes.request('/beliefs?userId=spectator-a');
    expect((await read()).status).toBe(503);
    expect(query).not.toHaveBeenCalled();
    const response = await read();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ userId: 'spectator-a', archetypes: [] });
  });
});
