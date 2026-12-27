import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeJsonAtomic } from '../../utils/atomicJson';

vi.mock('../../utils/atomicJson', () => ({ writeJsonAtomic: vi.fn() }));
vi.mock('../../utils/dataDir', () => ({ DATA_DIR: '/virtual-duel-spec' }));
const rows = [
  { rat: 'Tony', personality: 'social_butterfly' },
  { rat: 'Frank', personality: 'introvert' },
  { rat: 'Grace', personality: 'contrarian' },
];
const other = [{ rat: 'Tony', personality: 'introvert' }, ...rows.slice(1)];
const id = 'a'.repeat(32);
const host = 'player-one',
  guest = 'player-two';
const disk = vi.mocked(writeJsonAtomic);
beforeEach(() => {
  vi.resetModules();
  disk.mockReset();
  disk.mockResolvedValue(undefined);
});
async function newGame() {
  const store = await import('../voteDuelStore');
  const result = await store.createDuel(host, rows, id);
  if (!result.ok) throw Error(result.reason);
  return { store, duel: result.duel };
}
describe('blind weekly duel', () => {
  it('does not expose identities or early picks on a link', async () => {
    const { store, duel } = await newGame();
    const view = store.duelView(duel, guest);
    expect(view).toMatchObject({ role: 'viewer', hostBallot: null, guestBallot: null });
    expect(store.duelView(duel, host).hostBallot).toEqual(rows);
    expect(view).not.toHaveProperty('hostUserId');
    expect(view).not.toHaveProperty('requestId');
    expect(await store.scoreDuel(duel)).toBeNull();
  });
  it('deduplicates concurrent creation and binds the receipt to the original picks and player', async () => {
    const s = await import('../voteDuelStore');
    const [a, b] = await Promise.all([s.createDuel(host, rows, id), s.createDuel(host, rows, id)]);
    expect(a.ok).toBe(true);
    expect(b).toEqual(a);
    expect(disk).toHaveBeenCalledTimes(1);
    expect((await s.createDuel(host, other, id)).ok).toBe(false);
    expect((await s.createDuel(guest, rows, id)).ok).toBe(true);
    expect((await s.listUserDuels(host)).length).toBe(1);
  });
  it('rejects incomplete, duplicate and out-of-catalog predictions', async () => {
    const s = await import('../voteDuelStore');
    for (const bad of [
      null,
      [],
      [rows[0], rows[0], rows[2]],
      [...rows.slice(0, 2), { rat: 'Ghost', personality: 'introvert' }],
      [...rows.slice(0, 2), { rat: 'Grace', personality: 'unknown' }],
    ]) {
      expect((await s.createDuel(host, bad)).ok).toBe(false);
    }
    expect((await s.createDuel(host, rows, 'bad')).ok).toBe(false);
    expect(disk).not.toHaveBeenCalled();
  });
  it('accepts exactly one friend, permits a lost-response retry and rejects overwrites', async () => {
    const {
      store: s,
      duel: { duelId: d },
    } = await newGame();
    expect((await s.joinDuel(d, host, other)).ok).toBe(false);
    const [a, b] = await Promise.all([s.joinDuel(d, guest, other), s.joinDuel(d, 'player-three', other)]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
    expect(await s.joinDuel(d, guest, other)).toEqual(a);
    expect((await s.joinDuel(d, guest, rows)).ok).toBe(false);
    expect(disk).toHaveBeenCalledTimes(2);
    if (!a.ok) throw Error();
    const view = s.duelView(a.duel, guest);
    expect(view).toMatchObject({ hostBallot: rows, guestBallot: other, role: 'guest' });
    expect(view).not.toHaveProperty('guestUserId');
  });
  it('publishes only persisted rounds and recovers after a failed join or creation', async () => {
    const s = await import('../voteDuelStore');
    disk.mockRejectedValueOnce(Error('full'));
    await expect(s.createDuel(host, rows, id)).rejects.toThrow('full');
    expect(await s.listUserDuels(host)).toEqual([]);
    const { duel } = await newGame();
    disk.mockRejectedValueOnce(Error('full'));
    await expect(s.joinDuel(duel.duelId, guest, other)).rejects.toThrow('full');
    expect((await s.getDuel(duel.duelId))?.guestBallot).toBeUndefined();
    expect((await s.joinDuel(duel.duelId, guest, other)).ok).toBe(true);
  });
  it('ignores no-vote draws, follows real votes and moves one vote on revision', async () => {
    const { store: s, duel } = await newGame();
    const v = await import('../characterVoteStore');
    const j = await s.joinDuel(duel.duelId, guest, other);
    if (!j.ok) throw Error();
    expect((await s.getDuelLeaders()).leaders).toEqual([]);
    expect((await s.scoreDuel(j.duel))?.perPickHost[0].currentDominant).toBeNull();
    await v.castVote('observer', 'Tony', 'introvert');
    expect(await s.scoreDuel(j.duel)).toMatchObject({ hostScore: 0, guestScore: 1 });
    expect((await s.getDuelLeaders()).leaders[0].userId).toBe(guest);
    await v.castVote('observer', 'Tony', 'social_butterfly');
    expect(await s.scoreDuel(j.duel)).toMatchObject({ hostScore: 1, guestScore: 0 });
    expect((await v.getCharacterVotes('Tony')).tally.totalVotes).toBe(1);
  });
  it('rolls back a failed vote and preserves concurrent votes and ordering', async () => {
    const v = await import('../characterVoteStore');
    const [a, b] = await Promise.all([
      v.castVote(host, 'Tony', 'introvert'),
      v.castVote(guest, 'Tony', 'introvert'),
    ]);
    expect(a.ok && b.ok).toBe(true);
    disk.mockRejectedValueOnce(Error('full'));
    expect((await v.castVote(host, 'Tony', 'contrarian')).ok).toBe(false);
    expect((await v.getUserBallot(host)).ballot.Tony).toBe('introvert');
    expect((await v.getCharacterVotes('Tony')).tally).toEqual({ votes: { introvert: 2 }, totalVotes: 2 });
    await v.castVote(host, 'Tony', 'introvert');
    expect(disk).toHaveBeenCalledTimes(3);
    await v.castVote(host, 'Tony', 'contrarian');
    expect((await v.getCharacterVotes('Tony')).tally.votes).toEqual({ introvert: 1, contrarian: 1 });
  });
});
