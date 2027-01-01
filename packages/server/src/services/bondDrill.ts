import {
  applyEvents,
  edgeKey,
  GamePhase,
  WinCondition,
  type RelationEvent,
  type ReplayRecord,
} from '@furball/shared';
import type { GameSnapshot } from './publicSnapshot';
import { GameArchive, migrateGames } from './publicArchive';
import { bondSource } from './bondSource';

// Used ONLY inside archiveDrill's disposable copy. The two seats intentionally
// share a display name. Withdrawing an attribution must survive a second import.
export function rehearseBonds(work: string, expected: GameSnapshot) {
  let suffix = 0;
  const busy = new Set(
    Object.values(expected.relations.edges).flatMap((e) => [e.holderId, e.aboutId, e.lastGameId]),
  );
  while (
    ['game_probe_', 'probe_a_', 'probe_b_'].some(
      (prefix) => busy.has(prefix + suffix) || Object.hasOwn(expected.replays.byId, prefix + suffix),
    )
  )
    suffix++;
  const gameId = 'game_probe_' + suffix,
    subjectId = 'probe_a_' + suffix,
    actorId = 'probe_b_' + suffix;
  const e: RelationEvent = { gameId, actorId, subjectId, kind: 'voted_out', ts: 91, round: 1 };
  const key = edgeKey(subjectId, actorId);
  const rec: ReplayRecord = {
    gameId,
    rounds: 1,
    endedAt: 92,
    winner: WinCondition.DOG_WIN,
    players: [
      { id: 'a', personality: subjectId, name: '匿名', team: 'cat', isAlive: false },
      { id: 'b', personality: actorId, name: '匿名', team: 'dog', isAlive: true },
    ],
    timeline: [
      {
        type: 'vote_out',
        phase: GamePhase.VOTE_RESULT,
        round: 1,
        timestamp: 91,
        description: '',
        eliminatedSeatId: 'a',
      },
    ],
  };
  const writer = new GameArchive(work);
  try {
    const limit = expected.replays.order.length + 1;
    writer.save(rec, limit);
    writer.ingest([e]);
    const edge = writer.graph().edges[key];
    if (!edge || bondSource(edge, writer.replay(gameId) ?? undefined)?.kind !== 'out')
      throw Error('New public source mismatch');
    const other = new GameArchive(work);
    try {
      const { eliminatedSeatId: _, ...redacted } = rec.timeline[0];
      const withdrawn = { ...rec, timeline: [redacted] };
      other.save(withdrawn, limit);
      if (bondSource(edge, writer.replay(gameId) ?? undefined)) throw Error('Withdrawn source still visible');
      if (migrateGames(work).inserted !== 0) throw Error('Repeated import restored stale data');
      expected.replays.order.push(gameId);
      expected.replays.byId[gameId] = withdrawn;
      expected.relations = applyEvents(expected.relations, [e]);
    } finally {
      other.close();
    }
  } finally {
    writer.close();
  }
  return { gameId, key };
}
export function checkWithdrawal(snapshot: GameSnapshot, probe: { gameId: string; key: string }) {
  const row = snapshot.replays.byId[probe.gameId],
    edge = snapshot.relations.edges[probe.key];
  if (
    !row ||
    !edge ||
    edge.count !== 1 ||
    row.timeline.some((e) => e.eliminatedSeatId !== undefined) ||
    bondSource(edge, row)
  )
    throw Error('Withdrawal lost on restore');
}
