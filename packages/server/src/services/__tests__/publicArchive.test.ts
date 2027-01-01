import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WinCondition, type ReplayRecord } from '@furball/shared';
import { GameArchive, migrateGames, inspectGames } from '../publicArchive';
import { readSnapshot, audit } from '../publicSnapshot';

let root: string;
const replay = (gameId: string): ReplayRecord => ({
  gameId,
  endedAt: 6,
  winner: WinCondition.CAT_WIN,
  rounds: 2,
  players: [],
  timeline: [],
});
const bet = { chips: 17, hits: 1, settled: 2, lifetimeWon: 12, bestWin: 12 };
const edge = {
  holderId: 'introvert',
  aboutId: 'contrarian',
  score: -32,
  count: 1,
  lastKind: 'voted_out',
  lastGameId: 'game_old',
  lastTs: 6,
};
const ids = 'introvert->contrarian';
const write = (file: string, data: unknown) =>
  writeFileSync(join(root, file + '.json'), JSON.stringify(data));
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'zoo-games-'));
  write('replays', { byId: { game_old: replay('game_old') }, order: ['game_old'] });
  write('betting_runs', { byUser: { alice: { ...bet, userId: 'alice', ts: 3 } } });
  write('relations', { edges: { [ids]: edge } });
  write('stories', { secret: 'private-story-sentinel' });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(root, { recursive: true, force: true });
});

it('imports once, checks each digest and excludes unrelated files from both outputs', () => {
  const expected = audit(readSnapshot(root)),
    result = migrateGames(root);
  expect(result.inserted).toBe(3);
  expect(result.report).toEqual(expected);
  expect(migrateGames(root).inserted).toBe(0);
  const check = inspectGames(root, true);
  expect(check.report).toEqual(expected);
  for (const dir of [join(root, result.backup), check.directory!]) {
    expect(readdirSync(dir).sort()).toEqual(['betting_runs.json', 'relations.json', 'replays.json']);
    expect(readSnapshot(dir)).toEqual(readSnapshot(root));
  }
  expect(readFileSync(join(root, 'zoo-games-v1.sqlite')).includes('private-story-sentinel')).toBe(
    false,
  );
});
it('round trips writes using all three real stores including new records, peak scores and repeated replay IDs', async () => {
  const start = migrateGames(root);
  vi.stubEnv('FURBALL_DATA_DIR', root);
  vi.stubEnv('OFFICE_ZOO_PUBLIC_STORE', 'sqlite');
  vi.resetModules();
  const { gameArchive } = await import('../publicArchive');
  expect(gameArchive).toBeTruthy();
  try {
    const replayStore = await import('../replayStore'),
      bets = await import('../bettingStore'),
      relations = await import('../relationStore');
    await Promise.all(
      Array.from({ length: 80 }, (_, i) =>
        bets.submitBetRun('bob' + (i % 4), { ...bet, chips: i }, i + 10),
      ),
    );
    expect(await bets.totalBetRuns()).toBe(5);
    expect((await bets.topBetRuns()).map((x) => x.chips)).toEqual([79, 78, 77, 76, 17]);
    await replayStore.saveReplay(replay('game_new'));
    await replayStore.saveReplay({ ...replay('game_old'), rounds: 5 });
    expect((await replayStore.listRecentReplays()).map((x) => x.gameId)).toEqual([
      'game_new',
      'game_old',
    ]);
    expect((await replayStore.getReplay('game_old'))?.rounds).toBe(5);
    await relations.ingestRelationEvents([
      {
        actorId: edge.aboutId,
        subjectId: edge.holderId,
        kind: 'saved',
        round: 2,
        ts: 15,
        gameId: 'game_new',
      },
    ]);
    expect((await relations.getRelationGraph()).edges[ids]).toMatchObject({
      count: 2,
      lastRound: 2,
      lastGameId: 'game_new',
    });
    expect(migrateGames(root).inserted).toBe(0);
  } finally {
    gameArchive?.close();
  }
  const restored = inspectGames(root, true);
  expect(restored.report.bets.chips).toBe(327);
  expect(audit(readSnapshot(restored.directory!))).toEqual(restored.report);
  expect(audit(readSnapshot(root))).toEqual(start.report);
  vi.stubEnv('OFFICE_ZOO_PUBLIC_STORE', 'json');
  vi.stubEnv('FURBALL_PUBLIC_JSON_DIR', restored.directory!);
  vi.resetModules();
  expect((await (await import('../replayStore')).getReplay('game_old'))?.rounds).toBe(5);
  expect(await (await import('../bettingStore')).totalBetRuns()).toBe(5);
  expect((await (await import('../relationStore')).getRelationGraph()).edges[ids].count).toBe(2);
});
it('serializes writers in separate processes with the same user and overlapping IDs', async () => {
  migrateGames(root);
  const run = promisify(execFile);
  const program =
    "const {gameArchive}=require(process.argv[1]);for(let i=0;i<20;i++){gameArchive.submit({userId:'p'+(i%5),ts:100+i,settled:2,hits:1,lifetimeWon:1,bestWin:1,chips:i+Number(process.argv[2])},2000)}gameArchive.close()";
  await Promise.all(
    [100, 200, 300].map((n) =>
      run(
        process.execPath,
        ['--import', 'tsx', '-e', program, join(__dirname, '../publicArchive.ts'), String(n)],
        { env: { ...process.env, FURBALL_DATA_DIR: root, OFFICE_ZOO_PUBLIC_STORE: 'sqlite' } },
      ),
    ),
  );
  expect(inspectGames(root).report.bets).toMatchObject({
    count: 6,
    chips: 17 + 315 + 316 + 317 + 318 + 319,
  });
}, 20000);
it('recovers uncommitted changes after a process dies during a write', () => {
  const original = migrateGames(root);
  const crash = spawnSync(process.execPath, [
    '-e',
    "const db=new (require('node:sqlite').DatabaseSync)(process.argv[1]); db.exec('PRAGMA cache_size=1; BEGIN IMMEDIATE; DELETE FROM replays; DELETE FROM bets; DELETE FROM relations;'); process.kill(process.pid,'SIGKILL')",
    join(root, 'zoo-games-v1.sqlite'),
  ]);
  expect(crash.signal).toBe('SIGKILL');
  expect(inspectGames(root).report).toEqual(original.report);
});
it('keeps the latest replay queue and evicts only the oldest user when over capacity', () => {
  migrateGames(root);
  const a = new GameArchive(root);
  try {
    for (const id of ['game_a', 'game_b', 'game_c']) a.save(replay(id), 2);
    expect(a.recent(4).map((x) => x.gameId)).toEqual(['game_c', 'game_b']);
    for (const userId of ['b', 'c']) a.submit({ ...bet, ts: 6, userId }, 2);
    expect(a.runs().map((x) => x.userId)).toEqual(['b', 'c']);
  } finally {
    a.close();
  }
});
it('blocks a changed source without wiping current SQL rows', () => {
  const initial = migrateGames(root);
  write('relations', { edges: {} });
  expect(() => migrateGames(root)).toThrow('changed');
  expect(() => new GameArchive(root)).toThrow('changed');
  expect(inspectGames(root, true).report).toEqual(initial.report);
});
it('rejects duplicate queue entries and mismatched IDs before touching SQLite', () => {
  write('replays', { byId: { game_old: replay('game_old') }, order: ['game_old', 'game_old'] });
  expect(() => migrateGames(root)).toThrow('order');
  write('replays', { byId: { game_old: replay('game_other') }, order: ['game_old'] });
  expect(() => migrateGames(root)).toThrow('replay');
  expect(readdirSync(root)).not.toContain('zoo-games-v1.sqlite');
});
it('refuses malformed input, invalid totals and link traversal', () => {
  write('betting_runs', { byUser: { alice: { ...bet, userId: 'alice', chips: -3, ts: 4 } } });
  expect(() => migrateGames(root)).toThrow('bet');
  writeFileSync(join(root, 'betting_runs.json'), '{');
  expect(() => migrateGames(root)).toThrow('Invalid JSON');
  rmSync(join(root, 'betting_runs.json'));
  symlinkSync(join(root, 'stories.json'), join(root, 'betting_runs.json'));
  expect(() => migrateGames(root)).toThrow('regular file');
});
it('does not initialize SQL at runtime or silently replace a missing backup', () => {
  expect(() => new GameArchive(root)).toThrow();
  const m = migrateGames(root);
  rmSync(join(root, m.backup), { recursive: true });
  expect(() => new GameArchive(root)).toThrow();
  expect(() => migrateGames(root)).toThrow();
});

it.each(['json', 'sqlite'])(
  'preserves source boundaries through migration and eviction (%s)',
  async (mode) => {
    const id = 'game_old';
    const fixture = {
      ...replay(id),
      players: [
        { id: 'seat1', name: 'PRIVATE', team: 'dog', personality: edge.holderId, isAlive: false },
        { id: 'seat2', name: 'PRIVATE', team: 'cat', personality: edge.aboutId, isAlive: true },
      ],
      timeline: [
        { type: 'vote_out', phase: 'vote_result', round: 1, description: 'PRIVATE', timestamp: 3 },
      ],
    };
    write('relations', { edges: { [ids]: { ...edge, lastRound: 1 } } });
    write('replays', { order: [id], byId: { [id]: fixture } });
    if (mode === 'sqlite') {
      const first = migrateGames(root);
      expect(migrateGames(root).inserted).toBe(0);
      expect(inspectGames(root).report).toEqual(first.report);
    }
    vi.stubEnv('FURBALL_DATA_DIR', root);
    vi.stubEnv('FURBALL_PUBLIC_JSON_DIR', '');
    vi.stubEnv('OFFICE_ZOO_PUBLIC_STORE', mode);
    vi.stubEnv('DEPLOY_PROFILE', 'local');
    vi.resetModules();
    const { gameArchive } = await import('../publicArchive');
    try {
      const { relationRoutes } = await import('../../routes/relations');
      const store = await import('../replayStore');
      const check = () =>
        relationRoutes.request(
          '/introvert/contrarian/source?game=game_old&at=6&kind=voted_out&round=1',
        );
      expect((await check()).status).toBe(404);
      const identified = {
        ...fixture,
        timeline: [{ ...fixture.timeline[0], eliminatedSeatId: 'seat1' }],
      } as ReplayRecord;
      await store.saveReplay(identified);
      expect(await (await check()).json()).toEqual({ source: { kind: 'out', day: 1, rounds: 2 } });
      await store.saveReplay({ ...identified, timeline: [] });
      expect((await check()).status).toBe(404);
      await store.saveReplay(identified);
      await store.saveReplay(replay('game_new'));
      expect(await store.listRecentReplays(1, id)).toEqual([]);
      expect(await store.listRecentReplays(2, id)).toEqual([identified]);
      for (let i = 0; i < 49; i++) await store.saveReplay(replay('game_new_' + i));
      expect((await check()).status).toBe(404);
      expect((await store.listRecentReplays(50)).length).toBe(50);
    } finally {
      gameArchive?.close();
    }
  },
);
