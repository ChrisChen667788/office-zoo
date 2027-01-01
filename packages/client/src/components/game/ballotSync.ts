import type { BallotResult } from './BallotCurtain';

export interface VoteNotice {
  gameId?: string;
  round?: number;
  playerName?: string;
  votes: Record<string, string>;
  ghostVotes?: Record<string, string>;
  eliminated?: string;
  eliminatedPersonality?: string;
  dualEliminations?: Array<{ company?: 'a' | 'b'; eliminated?: string; eliminatedPersonality?: string }>;
}
type Snapshot = {
  id?: string;
  round: number;
  phase: string;
  testimony?: boolean;
  ballotSealed?: boolean;
  ballotResult?: BallotResult;
};
function visible(state: Snapshot) {
  const b = state.ballotResult;
  if (
    !state.testimony ||
    state.phase !== 'vote_result' ||
    // Legacy ties omit the flag. Only a valid, in-round public snapshot
    // can stand in for an explicit false. Events still cannot unseal.
    (state.ballotSealed !== false && state.ballotSealed !== undefined) ||
    !b ||
    !Number.isSafeInteger(state.round) ||
    state.round < 1 ||
    b.round !== state.round
  )
    return;
  if (
    !Number.isSafeInteger(b.total) ||
    !Number.isSafeInteger(b.support) ||
    b.total < 0 ||
    b.support < 0 ||
    b.support > b.total
  )
    return;
  if (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim())) return;
  if (b.personality !== undefined && typeof b.personality !== 'string') return;
  return b;
}
// In testimony mode a tally notice may arrive before its matching public snapshot.
// Queue at most one. Neither a notice nor a previous face may open the curtain.
export class BallotSync {
  private last?: {
    id: string;
    socket: string;
    round: number;
    result?: BallotResult;
    waiting: boolean;
    pending?: VoteNotice;
  };
  reset() {
    this.last = undefined;
  }
  snapshot(snapshot: Snapshot, socket: string | undefined, room: string | undefined) {
    const previous = this.last;
    this.reset();
    const sealed = snapshot.ballotSealed === true;
    if (!room || !socket || room !== snapshot.id || snapshot.testimony !== true)
      return { sealed: false, result: undefined, release: undefined };
    const result = visible(snapshot);
    const pending =
      previous?.id === room && previous.socket === socket && previous.round === snapshot.round
        ? previous.pending
        : undefined;
    this.last = {
      id: room,
      socket,
      round: snapshot.round,
      result,
      waiting: sealed && snapshot.phase === 'vote_result',
    };
    const release = result && pending && this.agrees(result, pending) ? pending : undefined;
    return { sealed, result, release };
  }
  private agrees(result: BallotResult, data: VoteNotice) {
    if (data.dualEliminations?.length) return false;
    return result.name
      ? data.playerName === result.name && !!data.eliminated && data.eliminated !== 'skip'
      : !data.eliminated || data.eliminated === 'skip';
  }
  allow(data: VoteNotice, socket: string | undefined, room: string | undefined) {
    const last = this.last;
    if (!last) return true; // classic and legacy rooms
    if (
      !socket ||
      last.socket !== socket ||
      last.id !== room ||
      data.gameId !== room ||
      last.round !== data.round
    )
      return false;
    if (last.result) return this.agrees(last.result, data);
    if (last.waiting) last.pending = data;
    return false;
  }
}
