import { publicRecap, type RelationEdge, type ReplayRecord } from '@furball/shared';

// Prove the public context of the edge, never reconstruct a private ballot or
// mistake an arbitrary line of dialogue for the reason behind somebody's vote.
export function bondSource(edge: RelationEdge, replay: ReplayRecord | undefined) {
  const day = edge.lastRound;
  if (
    !replay ||
    replay.sample ||
    replay.mode === 'dual' ||
    replay.gameId !== edge.lastGameId ||
    !Number.isSafeInteger(replay.endedAt) ||
    replay.endedAt <= 0 ||
    !Number.isSafeInteger(replay.rounds) ||
    replay.rounds < 1 ||
    replay.rounds > 9999 ||
    !Array.isArray(replay.players) ||
    !Array.isArray(replay.timeline) ||
    !['cat_win', 'dog_win', 'neutral_win'].includes(replay.winner) ||
    !Number.isSafeInteger(day) ||
    day! < 0 ||
    day! > replay.rounds
  )
    return null;
  const seen = new Set<string>();
  for (const seat of replay.players) {
    if (typeof seat?.id !== 'string' || !seat.id.trim() || seen.has(seat.id)) return null;
    seen.add(seat.id);
  }
  const seats = (id: string) => replay.players.filter((p) => p?.personality === id);
  const a = seats(edge.holderId),
    b = seats(edge.aboutId);
  if (a.length !== 1 || b.length !== 1 || !a[0].id || !b[0].id || a[0].id === b[0].id) return null;
  if (edge.lastKind === 'allied_win' && day === 0) {
    if (
      !['cat', 'dog'].includes(a[0].team ?? '') ||
      a[0].team !== b[0].team ||
      replay.winner !== a[0].team + '_win'
    )
      return null;
    return { kind: 'win' as const, day: 0, rounds: replay.rounds };
  }
  if (
    !day ||
    !['voted_out', 'backstab'].includes(edge.lastKind) ||
    a[0].isAlive !== false ||
    !a[0].team ||
    !b[0].team ||
    (a[0].team === b[0].team) !== (edge.lastKind === 'backstab') ||
    !publicRecap(replay)
  )
    return null;
  // A casualty elsewhere in this round is not evidence about this holder.
  // Names in legacy prose are non-unique and cannot establish identity.
  const outcomes = replay.timeline.filter(
    (e) => e?.type === 'vote_out' && e.phase === 'vote_result' && e.eliminatedSeatId === a[0].id,
  );
  if (outcomes.length !== 1 || outcomes[0].round !== day) return null;
  return { kind: 'out' as const, day, rounds: replay.rounds };
}
