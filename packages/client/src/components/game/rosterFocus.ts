import type { GamePlayer } from '../../stores/gameStore';

export type RosterPlayer = Pick<GamePlayer, 'id' | 'name' | 'isAlive' | 'companyId' | 'position'>;

/** A spectator's choice, not a command to the server. The same player id
 * can be reused in another match. Never resolve a selection by name. */
export function findFollowed(players: RosterPlayer[], gameId: string | undefined,
  choice: { room: string; id: string } | null) {
  return choice && choice.room === gameId ? players.find(p => p.id === choice.id) : undefined;
}

/** Don't announce a destination before arrival or repeat a stale position
 * between socket reconnection and the new game:state snapshot. */
export function rosterLabel(p: RosterPlayer, speaker: string | null, live: boolean) {
  if (!live) return { status: '等待同步', place: '', speaking: false };
  if (!p.isAlive) return { status: '已离职', place: '', speaking: false };
  const speaking = speaker === p.id;
  const pos = p.position;
  const moving = pos?.destination && typeof pos.pathProgress === 'number' && pos.pathProgress < 1;
  return {
    status: speaking ? '发言中' : '在职',
    place: moving ? '移动中' : pos?.room || '',
    speaking,
  };
}
