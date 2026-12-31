import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { installMemorySchema } from '../pgvectorClient';
import { writeMemoryBatch } from '../memoryWrite';
import { maybeReflect } from '../reflectionLoop';
import { memoryRoutes } from '../../routes/memory';

const db = new PGlite({ extensions: { vector } });
async function query(sql: string, params: unknown[] = []) {
  const r = await db.query(sql, params);
  return { ...r, rowCount: r.affectedRows };
}
vi.mock('../pgvectorClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../pgvectorClient')>()),
  ensureSchema: async () => {},
  getPool: () => ({ query, connect: async () => ({ query, release() {} }) }),
}));
const { model, embed } = vi.hoisted(() => ({ model: vi.fn(), embed: vi.fn() }));
vi.mock('../../utils/llm', () => ({ callLLMWithTimeout: model }));
vi.mock('../../utils/aiClient', () => ({ chatModel: () => 'inert' }));
vi.mock('../memoryEmbedder', () => ({ embedMany: embed, clearEmbeddingCache: vi.fn() }));
const answer = { ok: true, text: '- 第一条\n- 第二条\n- 第三条' };
const viewer = 'test-user-A';
const add = (texts: string[], user: string | null = viewer) =>
  writeMemoryBatch(
    texts.map((content, i) => ({
      agentArchetype: 'editor',
      targetUserId: user,
      content,
      sourceGameId: 'game-' + i,
      kind: 'event',
    })),
  );
const reflect = (currentRound = 5, targetUserId: string | null = viewer) =>
  maybeReflect({ agentArchetype: 'editor', targetUserId, currentRound, sourceGameId: 'next' });
async function forget(body: object = {}) {
  const r = await memoryRoutes.request('/forget', {
    method: 'POST',
    headers: { 'X-User-Id': viewer },
    body: JSON.stringify(body),
  });
  expect(r.status).toBe(200);
}
async function counts() {
  const result =
    await db.query(`SELECT count(*) FILTER (WHERE kind='event' AND reflection_done IS FALSE)::int AS waiting,
    count(*) FILTER (WHERE kind='belief')::int AS beliefs FROM memory_entries`);
  return result.rows[0];
}
beforeAll(async () => {
  await db.exec('CREATE EXTENSION vector');
  await installMemorySchema(db);
}, 30000);
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.close();
});
beforeEach(async () => {
  vi.stubEnv('MEMORY_ADAPTIVE_REFLECTION', '0');
  await db.exec('TRUNCATE memory_entries');
  model.mockReset().mockResolvedValue(answer);
  embed.mockReset().mockImplementation(async (texts: string[]) => texts.map(() => null));
});
it('does not recreate forgotten memories after model completion', async () => {
  await add(['old']);
  model.mockImplementationOnce(async () => {
    await forget();
    return answer;
  });
  expect(await reflect()).toMatchObject({ beliefsWritten: 0 });
  expect(await counts()).toEqual({ waiting: 0, beliefs: 0 });
});
it('cancels a changed batch, then reprocesses only remaining rows', async () => {
  await add(['keep-me', 'delete-me']);
  embed.mockImplementationOnce(async () => {
    await forget({ gameId: 'game-1' });
    return [null, null, null];
  });
  expect(await reflect()).toMatchObject({ beliefsWritten: 0 });
  expect(await counts()).toEqual({ waiting: 1, beliefs: 0 });
  await reflect();
  expect(model.mock.calls[1][1].prompt).not.toContain('delete-me');
  expect(await counts()).toEqual({ waiting: 0, beliefs: 3 });
});
it('does not skip events arriving during inference, even after a restart', async () => {
  await add(['old-item']);
  model.mockImplementationOnce(async () => {
    await add(['new-item']);
    return answer;
  });
  await reflect();
  await installMemorySchema(db);
  expect(await counts()).toEqual({ waiting: 1, beliefs: 3 });
  await reflect();
  expect(model.mock.calls[1][1].prompt).toContain('new-item');
  expect(model.mock.calls[1][1].prompt).not.toContain('old-item');
  expect((await reflect()).triggered).toBe(false);
});
it('coalesces simultaneous triggers and commits one complete batch', async () => {
  await add(['first']);
  await Promise.all([reflect(), reflect()]);
  expect(model).toHaveBeenCalledTimes(1);
  expect(await counts()).toEqual({ waiting: 0, beliefs: 3 });
});
it('persists the processed flag and never regenerates removed beliefs from consumed rows', async () => {
  await add(['event']);
  await reflect();
  await forget({ kind: 'belief' });
  await installMemorySchema(db);
  expect((await reflect()).triggered).toBe(false);
  expect(await counts()).toEqual({ waiting: 0, beliefs: 0 });
});
it('retries model failures and rolls back all claims on a failed vector write', async () => {
  await add(['retry']);
  model.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
  expect((await reflect()).reason).toBe('llm failed');
  embed.mockResolvedValueOnce([null, [1], null]);
  await expect(reflect()).rejects.toThrow();
  expect(await counts()).toEqual({ waiting: 1, beliefs: 0 });
  embed.mockResolvedValueOnce([Array(1536).fill(0.25), null, null]);
  expect((await reflect()).beliefsWritten).toBe(3);
  expect(await counts()).toEqual({ waiting: 0, beliefs: 3 });
});
it('keeps separate viewers and guests isolated through migration and reruns', async () => {
  await db.exec('ALTER TABLE memory_entries DROP COLUMN reflection_done');
  await add(['mine']);
  await add(['other'], 'test-user-B');
  await add(['guest'], null);
  await db.exec(
    `INSERT INTO memory_entries(agent_archetype,target_user_id,kind,content) VALUES('editor','test-user-A','belief','legacy')`,
  );
  await add(['newest']);
  // Old engines can stamp consecutive events and beliefs at identical resolution.
  await db.exec('UPDATE memory_entries SET ts = now()');
  await installMemorySchema(db);
  await installMemorySchema(db);
  expect(await counts()).toEqual({ waiting: 3, beliefs: 1 });
  await reflect();
  await reflect(5, null);
  await reflect(5, 'test-user-B');
  const prompts = model.mock.calls.map((c) =>
    ['mine', 'other', 'guest', 'newest'].filter((v) => c[1].prompt.includes(v)),
  );
  expect(prompts).toEqual([['newest'], ['guest'], ['other']]);
});
it('keeps five rounds by default even for active players', async () => {
  await add(['1', '2', '3', '4', '5']);
  expect((await reflect(4)).triggered).toBe(false);
  expect((await reflect()).beliefsWritten).toBe(3);
});
it('opt-in high activity waits for ten rounds or ten events, without affecting guests', async () => {
  vi.stubEnv('MEMORY_ADAPTIVE_REFLECTION', '1');
  await add(['1', '2', '3', '4', '5']);
  expect((await reflect()).triggered).toBe(false);
  expect((await reflect(10)).beliefsWritten).toBe(3);
  await add(Array(10).fill('many'));
  expect((await reflect(1)).beliefsWritten).toBe(3);
  await add(['1', '2', '3', '4', '5'], null);
  expect((await reflect(5, null)).beliefsWritten).toBe(3);
  await add(['1'], 'test-user-B');
  expect((await reflect(5, 'test-user-B')).beliefsWritten).toBe(3);
});
it('bounded backlog processes distinct batches in source order', async () => {
  await add(Array.from({ length: 41 }, (_, i) => 'event-' + i));
  await reflect(1);
  expect(await counts()).toEqual({ waiting: 1, beliefs: 3 });
  await reflect();
  expect(model.mock.calls[1][1].prompt).toContain('event-40');
  expect(await counts()).toEqual({ waiting: 0, beliefs: 6 });
});
it('rejects stale work when another worker claimed even one source', async () => {
  await add(['one', 'two']);
  model.mockImplementationOnce(async () => {
    await db.exec("UPDATE memory_entries SET reflection_done = TRUE WHERE content = 'two'");
    return answer;
  });
  expect((await reflect()).beliefsWritten).toBe(0);
  expect(await counts()).toEqual({ waiting: 1, beliefs: 0 });
  expect((await reflect()).beliefsWritten).toBe(3);
});
it('rolls back a refused delete and releases the connection for retry', async () => {
  await add(['one']);
  await db.exec(
    'CREATE TABLE pins (entry bigint REFERENCES memory_entries(id)); INSERT INTO pins SELECT id FROM memory_entries',
  );
  const r = await memoryRoutes.request('/forget', {
    method: 'POST',
    headers: { 'X-User-Id': viewer },
    body: '{}',
  });
  expect(r.status).toBe(500);
  expect(await counts()).toEqual({ waiting: 1, beliefs: 0 });
  await db.exec('DROP TABLE pins');
  await forget();
  expect(await counts()).toEqual({ waiting: 0, beliefs: 0 });
});
it('isolates personal counts from the historical aggregate and confirms deletion', async () => {
  await add(['mine']);
  await add(['other', 'other-2'], 'test-user-B');
  await add(['anonymous'], null);
  const stats = (id: string) => memoryRoutes.request('/stats', { headers: { 'X-User-Id': id } });
  expect((await stats('bad')).status).toBe(400);
  expect(await (await stats(viewer)).json()).toEqual({
    userId: viewer,
    total: 1,
    byArchetype: [{ archetype: 'editor', count: 1 }],
  });
  expect(await (await memoryRoutes.request('/stats')).json()).toMatchObject({ total: 4 });
  await forget();
  expect(await (await stats(viewer)).json()).toEqual({ userId: viewer, total: 0, byArchetype: [] });
  expect(await (await stats('test-user-B')).json()).toMatchObject({ total: 2 });
});
