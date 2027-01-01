import { expect, it, vi, beforeEach } from 'vitest';
import { relationRoutes } from '../relations';
import { getRelationEdges } from '../../services/relationStore';
import { listRecentReplays } from '../../services/replayStore';
import { GamePhase, WinCondition, type ReplayRecord, type RelationEdge } from '@furball/shared';
vi.mock('../../services/relationStore', () => ({ getRelationEdges: vi.fn(), getEdgesFor: vi.fn() }));
vi.mock('../../services/replayStore', () => ({ listRecentReplays: vi.fn() }));
const edge: RelationEdge = {
  holderId: 'introvert',
  aboutId: 'workaholic',
  lastGameId: 'game_x',
  lastRound: 2,
  lastTs: 9,
  score: -32,
  count: 1,
  lastKind: 'voted_out',
};
const replay: ReplayRecord = {
  gameId: 'game_x',
  endedAt: 10,
  rounds: 3,
  winner: WinCondition.DOG_WIN,
  players: [
    { id: 'a', name: 'PRIVATE', personality: 'introvert', team: 'cat', isAlive: false },
    { id: 'b', name: 'PRIVATE', personality: 'workaholic', team: 'dog', isAlive: true },
  ],
  timeline: [
    {
      round: 2,
      phase: GamePhase.VOTE_RESULT,
      type: 'vote_out',
      eliminatedSeatId: 'a',
      description: 'PRIVATE',
      timestamp: 9,
    },
  ],
  speeches: [{ round: 2, playerId: 'a', playerName: 'PRIVATE', byHuman: true, text: 'PRIVATE' }],
};
const read = () => relationRoutes.request('/introvert/workaholic/source?game=game_x&at=9');
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.mocked(getRelationEdges).mockResolvedValue([edge]);
  vi.mocked(listRecentReplays).mockResolvedValue([replay]);
});
it('checks only a published group outcome and withholds every free field', async () => {
  const r = await read();
  expect(r.headers.get('cache-control')).toBe('no-store');
  expect(await r.json()).toEqual({ source: { kind: 'out', day: 2, rounds: 3 } });
});
it('never opens hosted replay or relation stores', async () => {
  vi.stubEnv('DEPLOY_PROFILE', 'hosted');
  expect((await read()).status).toBe(404);
  expect(listRecentReplays).not.toHaveBeenCalled();
  expect(getRelationEdges).not.toHaveBeenCalled();
});
it('checks the game and revision again after archive rotation', async () => {
  for (const newer of [
    { ...edge, lastTs: 10 },
    { ...edge, lastGameId: 'game_y' },
    { ...edge, holderId: edge.aboutId },
  ]) {
    vi.mocked(getRelationEdges).mockResolvedValue([newer]);
    expect((await read()).status).toBe(404);
  }
  expect(listRecentReplays).not.toHaveBeenCalled();
});
it.each(
  [
    [],
    [replay, replay],
    [{ ...replay, endedAt: 0 }],
    [{ ...replay, lastRound: 99, rounds: 1 }],
    [{ ...replay, players: [...replay.players, { ...replay.players[0], id: 'c' }] }],
    [{ ...replay, timeline: [{ ...replay.timeline[0], phase: GamePhase.VOTING }] }],
    [{ ...replay, mode: 'dual' }],
    [{ ...replay, winner: WinCondition.NONE }],
    [{ ...replay, gameId: 'game_y' }],
  ].map((records) => ({ records })),
)('rejects incomplete, stale or ambiguous histories %#', async ({ records }) => {
  vi.mocked(listRecentReplays).mockResolvedValue(records as ReplayRecord[]);
  expect((await read()).status).toBe(404);
});
it('rejects invented allies and permits matching team and conclusion', async () => {
  vi.mocked(getRelationEdges).mockResolvedValue([{ ...edge, lastKind: 'allied_win', lastRound: 0 }]);
  expect((await read()).status).toBe(404);
  vi.mocked(listRecentReplays).mockResolvedValue([
    { ...replay, players: replay.players.map((p) => ({ ...p, team: 'dog' })) },
  ]);
  expect(await (await read()).json()).toEqual({ source: { kind: 'win', day: 0, rounds: 3 } });
});
it('recovers after a read failure without leaking the error', async () => {
  vi.mocked(listRecentReplays).mockRejectedValueOnce(Error('PRIVATE'));
  const r = await read();
  expect(r.status).toBe(503);
  expect(await r.text()).not.toContain('PRIVATE');
  expect((await read()).status).toBe(200);
});
it('rechecks revisions after the archive read even when local timestamps match', async () => {
  for (const patch of [
    { lastRound: 3 },
    { lastKind: 'backstab' as const },
    { score: -40 },
    { count: 2 },
    { lastGameId: 'game_later' },
  ]) {
    vi.mocked(getRelationEdges)
      .mockResolvedValueOnce([edge])
      .mockResolvedValueOnce([{ ...edge, ...patch }]);
    expect((await read()).status).toBe(404);
  }
  expect((await read()).status).toBe(200);
});
it('checks requested revision and rejects duplicate edges and shared seat identifiers', async () => {
  for (const suffix of ['&round=1', '&kind=backstab', '&round=02']) {
    expect(
      (await relationRoutes.request('/introvert/workaholic/source?game=game_x&at=9' + suffix)).status,
    ).toBe(404);
  }
  vi.mocked(getRelationEdges).mockResolvedValueOnce([edge, edge]);
  expect((await read()).status).toBe(404);
  vi.mocked(listRecentReplays).mockResolvedValueOnce([
    {
      ...replay,
      players: [...replay.players, { id: 'a', name: 'PRIVATE', isAlive: true, personality: 'another' }],
    },
  ]);
  expect((await read()).status).toBe(404);
  expect((await read()).status).toBe(200);
});

it.each(
  [
    [{ ...replay.timeline[0], eliminatedSeatId: undefined }],
    [{ ...replay.timeline[0], eliminatedSeatId: 'b' }],
    [{ ...replay.timeline[0], eliminatedSeatId: 'absent' }],
    [
      { ...replay.timeline[0], eliminatedSeatId: 'a' },
      { ...replay.timeline[0], round: 3, eliminatedSeatId: 'a' },
    ],
  ].map((timeline) => ({ timeline })),
)(
  'never guesses an eliminated holder from the text, another seat or two different rounds %#',
  async ({ timeline }) => {
    vi.mocked(listRecentReplays).mockResolvedValue([{ ...replay, timeline }]);
    expect((await read()).status).toBe(404);
  },
);

it('confirms a resolved seat without exposing a voter and rejects a changed round', async () => {
  const { GameEngine } = await import('../../engine/GameEngine');
  const e = new GameEngine(8);
  try {
    e.createPlayers();
    const [target, voter] = e.state.players;
    e.state.phase = GamePhase.VOTE_RESULT;
    e.state.round = 2;
    e.state.votes = { [voter.id]: target.id };
    const resolver = e as unknown as {
      resolveVotes(): Promise<void>;
      recordRoundRelations(): Promise<void>;
      recordRoundMemory(): Promise<void>;
    };
    vi.spyOn(resolver, 'recordRoundRelations').mockResolvedValue();
    vi.spyOn(resolver, 'recordRoundMemory').mockResolvedValue();
    expect(e.getTimeline().some((evt) => evt.eliminatedSeatId)).toBe(false);
    await resolver.resolveVotes();
    const timeline = e.getTimeline();
    expect(timeline.filter((x) => x.eliminatedSeatId).map((x) => x.eliminatedSeatId)).toEqual([target.id]);
    const copy = {
      ...replay,
      players: replay.players.map((p, i) => ({ ...p, id: i ? voter.id : target.id })),
      timeline,
    };
    vi.mocked(listRecentReplays).mockResolvedValue([JSON.parse(JSON.stringify(copy))]);
    expect(await (await read()).json()).toEqual({ source: { kind: 'out', day: 2, rounds: 3 } });
    vi.mocked(getRelationEdges).mockResolvedValue([{ ...edge, lastRound: 1 }]);
    expect((await read()).status).toBe(404);
  } finally {
    e.destroy();
  }
});

it.each(['removed', 'replaced', 'reassigned', 'duplicate', 'redacted', 'inPlace'] as const)(
  'withholds a citation if its replay is %s during the edge recheck',
  async (change) => {
    const first = structuredClone(replay),
      latest = structuredClone(replay);
    const recent = vi.mocked(listRecentReplays);
    recent.mockResolvedValueOnce([first]);
    if (change === 'reassigned') latest.players[1].id = 'other';
    if (change === 'replaced') latest.endedAt++;
    if (change === 'redacted') latest.timeline[0].eliminatedSeatId = undefined;
    if (change === 'inPlace') {
      vi.mocked(getRelationEdges)
        .mockResolvedValueOnce([edge])
        .mockImplementationOnce(async () => {
          first.endedAt += 1;
          return [edge];
        });
    }
    recent.mockResolvedValueOnce(
      change === 'removed'
        ? []
        : change === 'duplicate'
          ? [latest, latest]
          : change === 'inPlace'
            ? [first]
            : [latest],
    );
    const r = await read();
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ source: null });
    expect((await read()).status).toBe(200);
  },
);
it('rejects a late archive error without leaking details, recovers and tolerates a private text edit', async () => {
  const recent = vi.mocked(listRecentReplays);
  recent.mockResolvedValueOnce([replay]).mockRejectedValueOnce(Error('PRIVATE'));
  const r = await read();
  expect(r.status).toBe(503);
  expect(await r.text()).not.toContain('PRIVATE');
  const safe = structuredClone(replay);
  delete safe.speeches;
  safe.timeline[0].description = 'edited';
  safe.players.reverse();
  recent.mockResolvedValueOnce([replay]).mockResolvedValueOnce([safe]);
  expect(await (await read()).json()).toEqual({ source: { kind: 'out', day: 2, rounds: 3 } });
});
it('binds a new client to the exact displayed summary, even across timestamp collisions', async () => {
  const url = '/introvert/workaholic/source?game=game_x&at=9&kind=voted_out&round=2';
  for (const suffix of [
    '&score=7&count=1',
    '&score=-32&count=2',
    '&score=-32&count=1&delta=7',
    '&count=1&count=2',
    '&round=3',
    '&game=game_y',
    '&at=0',
    '&kind=saved',
  ]) {
    expect((await relationRoutes.request(url + suffix)).status).toBe(404);
  }
  expect(listRecentReplays).not.toHaveBeenCalled();
  expect((await relationRoutes.request(url + '&score=-32&count=1&delta=none')).status).toBe(200);
  expect((await read()).status).toBe(200);
});
it('does not attach a public result after the last change was replaced during lookup', async () => {
  vi.mocked(getRelationEdges)
    .mockResolvedValueOnce([edge])
    .mockResolvedValueOnce([{ ...edge, lastDelta: -8 }]);
  expect((await read()).status).toBe(404);
  expect((await read()).status).toBe(200);
});
