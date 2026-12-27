import { afterEach, expect, it, vi } from 'vitest';
import { GamePhase } from '@furball/shared';
import { GameEngine } from '../GameEngine';
import { collectObservations, testimonyTable } from '../testimony';
import * as llm from '../../utils/llm';
import { BaseAgent } from '../../agents/BaseAgent';
import { publicStateSnapshot } from '../../socket/socketHandler';
vi.mock('../../services/characterStatsStore', () => ({
  recordVoteAgainst: vi.fn(),
  recordGameResults: vi.fn(),
}));
type Inner = {
  running: boolean;
  agents: Map<string, BaseAgent>;
  prepareStatements(): void;
  beginBallot(): void;
  revealBallot(): Promise<void>;
  runDiscussion(): Promise<void>;
  runVoting(): Promise<void>;
  recordRoundRelations(): Promise<void>;
};
const trial = () => {
  const e = new GameEngine({ playerCount: 6, testimony: true, locale: 'zh' }, undefined, true);
  e.createPlayers();
  e.state.round = 1;
  e.state.phase = GamePhase.FREE_ROAM;
  const inner = e as unknown as Inner;
  inner.running = true;
  inner.recordRoundRelations = vi.fn(async () => {});
  return { e, inner };
};
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it.each([false, true])('never grants company packs, nonstandard rooms or other locales (%s)', (classic) => {
  const enabled = { locale: 'zh', testimony: true };
  expect(testimonyTable(enabled, classic)).toBe(classic);
  expect(testimonyTable({ ...enabled, mode: 'dual' }, classic)).toBe(false);
  expect(testimonyTable({ ...enabled, companyPackId: 'sample' }, classic)).toBe(false);
  expect(testimonyTable({ ...enabled, locale: 'ko' }, classic)).toBe(false);
});
it('checks ten tables seat by seat, excludes self, attaches real positions, and retains only each active seat', () => {
  for (let n = 1; n <= 10; n++) {
    const { e, inner } = trial();
    try {
      e.state.round = n;
      const rows = collectObservations(n, e.state.players);
      expect(rows.size).toBe(6);
      expect(new Set([...rows.values()].map((r) => r.targetId)).size).toBe(6);
      inner.prepareStatements();
      for (const p of e.state.players) {
        const clue = rows.get(p.id)!;
        expect(clue.targetId).not.toBe(p.id);
        const other = e.state.players.find((o) => o.id === clue.targetId)!;
        expect(clue.line).toContain(other.name + '还在' + other.position.room);
        expect(e.seatObservation(p.id)).toBeUndefined();
        expect(e.setSeatHuman(p.id).ok).toBe(true);
        expect(e.seatObservation(p.id)?.text).toBe(clue.prompt);
        expect(JSON.stringify(e.getSerializedState())).not.toContain('工位图显示');
        e.releaseSeat(p.id);
        expect(e.seatObservation(p.id)).toBeUndefined();
      }
    } finally {
      e.destroy();
    }
  }
});
it('uses a real offline statement on model failure, one request per AI, and ordered earlier lines', async () => {
  const { e, inner } = trial();
  vi.stubEnv('OFFICE_ZOO_SPEECH_STREAM', '0');
  const model = vi
    .spyOn(llm, 'callLLMWithTimeout')
    .mockResolvedValue({ ok: false, text: '', reason: 'timeout' });
  const count: number[] = [];
  const spies = [...inner.agents.values()].map((agent) => {
    const send = agent.generateSpeech.bind(agent);
    return vi.spyOn(agent, 'generateSpeech').mockImplementation(async (...args) => {
      count.push(args[1]?.length ?? 0);
      return send(...args);
    });
  });
  let spoken: { text: string; playerId: string }[] = [];
  e.on('discussion_speeches', (batch) => {
    spoken = batch;
    e.resolveDiscussion();
  });
  try {
    inner.prepareStatements();
    e.state.phase = GamePhase.DISCUSSION;
    await inner.runDiscussion();
    expect(count).toEqual([0, 1, 2, 3, 4, 5]);
    expect(model).toHaveBeenCalledTimes(6);
    const clues = collectObservations(1, e.state.players);
    expect(spoken).toHaveLength(6);
    for (const row of spoken) expect(row.text).toBe(clues.get(row.playerId)?.line);
    expect(spies.every((s) => s.mock.calls.length === 1)).toBe(true);
  } finally {
    e.destroy();
  }
});
it.each(['empty', 'tie', 'single'])(
  'stages %s votes in a single 3700ms reveal without a premature tally',
  async (kind) => {
    vi.useFakeTimers();
    const { e, inner } = trial();
    const [a, b, c] = e.state.players;
    const notice = vi.fn();
    e.on('vote_result', notice);
    try {
      inner.beginBallot();
      e.state.phase = GamePhase.VOTING;
      if (kind !== 'empty') e.state.votes = { [a.id]: b.id, [b.id]: kind === 'tie' ? a.id : 'skip' };
      if (kind === 'single') {
        e.state.ghostVotes = { [c.id]: b.id };
        c.ghostVoteUsed = true;
      }
      expect(e.getSerializedState()).toMatchObject({ votes: {}, ghostVotes: {}, ballotSealed: true });
      e.state.phase = GamePhase.VOTE_RESULT;
      const task = inner.revealBallot();
      await vi.advanceTimersByTimeAsync(1349);
      expect(publicStateSnapshot(e)).toMatchObject({ votes: {}, ghostVotes: {}, ballotSealed: true });
      expect(publicStateSnapshot(e).players[2].ghostVoteUsed).toBe(false);
      expect(notice).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(notice).toHaveBeenCalledOnce();
      expect(publicStateSnapshot(e).ballotResult?.name).toBe(kind === 'single' ? b.name : undefined);
      expect(publicStateSnapshot(e).ballotResult?.support).toBe(kind === 'single' ? 2 : 0);
      let done = false;
      void task.then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(2349);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await task;
      expect(done).toBe(true);
      expect(notice).toHaveBeenCalledOnce();
    } finally {
      e.destroy();
    }
  },
);
it('closing a room during count cancels the disclosure', async () => {
  vi.useFakeTimers();
  const { e, inner } = trial();
  const notice = vi.fn();
  e.on('vote_result', notice);
  e.state.phase = GamePhase.VOTE_RESULT;
  const t = inner.revealBallot();
  e.destroy();
  await vi.advanceTimersByTimeAsync(5000);
  await t;
  expect(notice).not.toHaveBeenCalled();
  expect(e.getSerializedState().ballotResult).toBeUndefined();
});
