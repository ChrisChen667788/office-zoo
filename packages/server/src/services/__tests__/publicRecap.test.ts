import { describe, it, expect, vi } from 'vitest';
import {
  GamePhase,
  WinCondition,
  publicRecap,
  parseRecap,
  type ReplayRecord,
  type GameEvent,
} from '@furball/shared';
import { replayRoutes } from '../../routes/replay';
import { getReplay } from '../replayStore';
import { getSampleReplay } from '../sampleReplays';

vi.mock('../replayStore', () => ({ getReplay: vi.fn(), listRecentReplays: vi.fn() }));
vi.mock('../sampleReplays', () => ({ getSampleReplay: vi.fn(), listSampleReplays: vi.fn() }));
const marker = 'DO_NOT_PUBLISH';
const event = (round: number, type: string, phase = GamePhase.VOTE_RESULT): GameEvent => ({
  type,
  phase,
  round,
  timestamp: Date.now(),
  description: marker,
  descriptionEn: marker,
});
const game: ReplayRecord = {
  gameId: 'game_recap',
  winner: WinCondition.DOG_WIN,
  rounds: 4,
  endedAt: 100,
  players: [{ id: 'internal', name: marker, isAlive: false, role: marker }],
  timeline: [
    event(1, 'kill'),
    event(2, 'vote_out'),
    event(3, 'vote_skip'),
    event(1, 'vote_out'),
    event(4, 'vote_out'),
    event(4, 'game_over'),
  ],
};
const expected = {
  rounds: 4,
  removed: 3,
  held: 1,
  latest: [
    { day: 2, result: 'out' },
    { day: 3, result: 'stay' },
    { day: 4, result: 'out' },
  ],
};
describe('published group results', () => {
  it('keeps the latest three decisions without mutating the replay', () => {
    const before = structuredClone(game);
    expect(publicRecap(game)).toEqual(expected);
    expect(game).toEqual(before);
  });
  it('never ships player facts, free text, individual votes, inferred eliminations or unresolved rounds', () => {
    const unused = [
      event(3, 'human_speech'),
      event(2, 'vote_out', GamePhase.VOTING),
      event(3, 'vote_skip', GamePhase.MEETING),
      event(2, 'ghost_vote'),
      event(2, 'grudge_vote'),
      event(1, 'kill'),
      event(4, 'game_over'),
    ];
    expect(publicRecap({ ...game, timeline: unused })).toBeNull();
    expect(publicRecap({ ...game, timeline: [...game.timeline, ...unused] })).toEqual(expected);
  });
  it('allows two public results on a dual day only, without inferring company from event text', () => {
    const timeline = [event(2, 'vote_skip'), event(2, 'vote_out')];
    expect(publicRecap({ ...game, timeline })).toBeNull();
    expect(publicRecap({ ...game, mode: 'dual', timeline })).toEqual({
      rounds: 4,
      removed: 1,
      held: 1,
      latest: [
        { day: 2, result: 'stay' },
        { day: 2, result: 'out' },
      ],
    });
    expect(publicRecap({ ...game, mode: 'dual', timeline: [...timeline, timeline[0]] })).toBeNull();
  });
  it.each([0, 1.5, -1, NaN, Infinity, 5])('discards invalid day %s', (n) => {
    expect(publicRecap({ ...game, timeline: [event(n, 'vote_out')] })).toBeNull();
  });
  it('does not export an unfinished or missing record', () => {
    expect(publicRecap({ ...game, endedAt: 0 })).toBeNull();
    expect(publicRecap({ ...game, timeline: [] })).toBeNull();
  });
  it('rebuilds objects exclusively from whitelisted fields even on a polluted response', () => {
    expect(
      parseRecap(
        { ...expected, secret: marker, latest: expected.latest.map((x) => ({ ...x, note: marker })) },
        4,
      ),
    ).toEqual(expected);
    for (const invalid of [
      null,
      {},
      { ...expected, held: -1 },
      { ...expected, removed: 1 },
      { ...expected, held: 99 },
      { ...expected, latest: expected.latest.slice(1) },
      { ...expected, latest: [...expected.latest].reverse() },
      { ...expected, latest: expected.latest.map((x) => ({ ...x, result: marker })) },
    ])
      expect(parseRecap(invalid, 4)).toBeNull();
    expect(parseRecap(expected, 5)).toBeNull();
  });
  it('responds with only whitelisted fields and no cacheable data for archive and sample games', async () => {
    vi.mocked(getReplay).mockResolvedValueOnce(game);
    const r = await replayRoutes.request('/game_recap/recap');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toEqual({ recap: expected });
    vi.mocked(getSampleReplay).mockReturnValueOnce({ ...game, gameId: 'sample-1' });
    const sample = await replayRoutes.request('/sample-1/recap');
    expect(await sample.json()).toEqual({ recap: expected });
    expect(getReplay).toHaveBeenCalledTimes(1);
  });
  it('distinguishes absent replay, mismatched identity and a completed game with no votes', async () => {
    vi.mocked(getReplay)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(game)
      .mockResolvedValueOnce({ ...game, timeline: [] });
    expect((await replayRoutes.request('/not-found/recap')).status).toBe(404);
    expect((await replayRoutes.request('/mismatched/recap')).status).toBe(404);
    expect(await (await replayRoutes.request('/game_recap/recap')).json()).toEqual({ recap: null });
  });
});
