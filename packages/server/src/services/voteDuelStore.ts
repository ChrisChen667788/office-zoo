/**
 * voteDuelStore — v6.18 P3 1v1 vote duel.
 *
 * Two users each pick BALLOT_SIZE (rat, personality) pairs. At any time
 * after both ballots are filled, scores are computed live by comparing
 * each pick to the current /votes/leaders for that rat. Score = # of
 * picks where (rat, personality) matches the current dominant.
 *
 * Persistence: JSON file at packages/server/data/vote_duels.json,
 * capped at MAX_DUELS_KEPT most-recent by createdAt.
 *
 * Lifecycle:
 *   1. Host POST /duels { ballot } → { duelId, shareUrl }
 *   2. Guest opens shareUrl → GET /duels/:id (predictions hidden until the guest joins)
 *   3. Guest POST /duels/:id/join { ballot }
 *   4. From now on, GET /:id returns live scores from /votes/leaders.
 *
 * Anti-griefing:
 *   - 1 ballot per (user, duel) — can't overwrite once joined
 *   - Same-browser practice rounds from older clients remain readable but unranked.
 *   - Browser IDs and invite URLs are not proof of identity.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CHARACTER_NAMES, ALL_PERSONALITIES } from '@furball/shared';
import { currentWeekKey, getWeeklyLeaders } from './characterVoteStore';
import { DATA_DIR } from '../utils/dataDir';
import { writeJsonAtomic } from '../utils/atomicJson';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const DATA_FILE  = path.join(DATA_DIR, 'vote_duels.json');

const MAX_DUELS_KEPT = 500;
export const BALLOT_SIZE = 3;

export interface BallotPick {
  rat: string;
  personality: string;
}

export interface DuelData {
  /** Local receipt, never included in a public view. */
  requestId?: string;
  duelId: string;
  weekKey: string;
  createdAt: number;
  hostUserId: string;
  hostBallot: BallotPick[];
  guestUserId?: string;
  guestBallot?: BallotPick[];
  joinedAt?: number;
}

interface StoreShape {
  byId: Record<string, DuelData>;
}

let cache: StoreShape | null = null;
let loadPromise: Promise<StoreShape> | null = null;

async function loadFromDisk(): Promise<StoreShape> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    if (!parsed.byId || typeof parsed.byId !== 'object' || Array.isArray(parsed.byId)) throw Error('invalid duel store');
    return { byId: parsed.byId };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { byId: {} };
    throw err;
  }
}
async function ensureLoaded(): Promise<StoreShape> {
  if (cache) return cache;
  if (!loadPromise) loadPromise = loadFromDisk().then((s) => { cache = s; return s; }).finally(() => { loadPromise = null });
  return loadPromise;
}
async function persist(s: StoreShape): Promise<void> {
  await writeJsonAtomic(DATA_FILE, s);
}

/** Cap to MAX_DUELS_KEPT — drop oldest by createdAt. Called pre-persist
 *  whenever a new duel is created. */
function evictOldDuels(s: StoreShape): void {
  const all = Object.values(s.byId).sort((a, b) => b.createdAt - a.createdAt);
  if (all.length <= MAX_DUELS_KEPT) return;
  for (const d of all.slice(MAX_DUELS_KEPT)) delete s.byId[d.duelId];
}

function randomDuelId(): string {
  // 12 base36 chars ≈ 62 bits entropy. Plenty.
  let s = '';
  while (s.length < 12) {
    s += Math.random().toString(36).slice(2);
  }
  return s.slice(0, 12);
}

function validateBallot(ballot: unknown): { ok: true; picks: BallotPick[] } | { ok: false; reason: string } {
  if (!Array.isArray(ballot)) return { ok: false, reason: 'ballot must be array' };
  if (ballot.length !== BALLOT_SIZE) return { ok: false, reason: `ballot must have ${BALLOT_SIZE} picks` };
  const picks: BallotPick[] = [];
  const seenRats = new Set<string>();
  for (const p of ballot) {
    if (typeof p !== 'object' || p === null) return { ok: false, reason: 'pick must be object' };
    const { rat, personality } = p as { rat?: unknown; personality?: unknown };
    if (typeof rat !== 'string' || typeof personality !== 'string') {
      return { ok: false, reason: 'pick.rat and .personality must be strings' };
    }
    if (!ALL_CHARACTER_NAMES.includes(rat) || !ALL_PERSONALITIES.some(id => id === personality)) {
      return { ok: false, reason: 'unknown character or personality' };
    }
    if (seenRats.has(rat)) return { ok: false, reason: `duplicate rat in ballot: ${rat}` };
    seenRats.add(rat);
    picks.push({ rat, personality });
  }
  return { ok: true, picks };
}

type Receipt = { ok: true; duel: DuelData } | { ok: false; reason: string };
let writes: Promise<void> = Promise.resolve();

// Only publish a new snapshot after disk acknowledgement. A failed write must not
// publish a phantom guest or evict a previous invitation. Single-process store.
function transact(change: (draft: StoreShape) => Receipt): Promise<Receipt> {
  const result = writes.then(async () => {
    const current = await ensureLoaded();
    const draft = { byId: { ...current.byId } };
    const receipt = change(draft);
    if (receipt.ok && current.byId[receipt.duel.duelId] !== receipt.duel) {
      await persist(draft);
      cache = draft;
    }
    return receipt;
  });
  writes = result.then(() => {}, () => {});
  return result;
}

function repeat(duel: DuelData, previous: BallotPick[], picks: BallotPick[]): Receipt {
  const same = picks.every((p,i) => previous[i]?.rat === p.rat && previous[i]?.personality === p.personality);
  return same ? { ok: true, duel } : { ok: false, reason: 'different ballot' };
}

export async function createDuel(hostUserId: string, ballot: unknown, requestId?: string): Promise<Receipt> {
  if (!hostUserId) return { ok: false, reason: 'missing host userId' };
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(requestId))) {
    return { ok: false, reason: 'invalid request id' };
  }
  const v = validateBallot(ballot);
  if (!v.ok) return { ok: false, reason: v.reason };
  return transact(s => {
    if (requestId) {
      const past = Object.values(s.byId).find(d => d.hostUserId === hostUserId && d.requestId === requestId);
      if (past) return repeat(past,past.hostBallot,v.picks);
    }
    const duel: DuelData = {
      duelId: randomDuelId(), weekKey: currentWeekKey(), createdAt: Date.now(),
      hostUserId, hostBallot: v.picks, requestId,
    };
    s.byId[duel.duelId] = duel;
    evictOldDuels(s);
    return { ok:true, duel };
  });
}

export async function joinDuel(duelId: string, guestUserId: string, ballot: unknown): Promise<Receipt> {
  if (!duelId || !guestUserId) return { ok: false, reason: 'missing fields' };
  const v = validateBallot(ballot);
  if (!v.ok) return { ok: false, reason: v.reason };
  return transact(s => {
    if (!Object.hasOwn(s.byId,duelId)) return { ok:false, reason:'duel not found' };
    const current = s.byId[duelId];
    if (current.hostUserId === guestUserId) return { ok:false, reason:'host cannot join' };
    if (current.guestBallot) {
      return current.guestUserId === guestUserId
        ? repeat(current,current.guestBallot,v.picks)
        : { ok:false, reason:'duel already joined' };
    }
    const duel = { ...current, guestUserId, guestBallot:v.picks, joinedAt:Date.now() };
    s.byId[duelId] = duel;
    return { ok:true, duel };
  });
}

export async function getDuel(duelId: string): Promise<DuelData | null> {
  const s = await ensureLoaded();
  return Object.hasOwn(s.byId,duelId) ? s.byId[duelId] : null;
}

// Anonymous browser IDs are a convenience, not authentication. Do not publish
// either player's ID, the retry receipt or unjoined predictions in a link.
export function duelView(d: DuelData, viewer: string) {
  const role = d.hostUserId === viewer ? 'host' : d.guestUserId === viewer ? 'guest' : 'viewer';
  return {
    duelId: d.duelId, weekKey: d.weekKey, createdAt: d.createdAt, joinedAt: d.joinedAt, role,
    hostBallot: role === 'host' || d.guestBallot ? d.hostBallot : null,
    guestBallot: d.guestBallot ?? null,
  };
}

/**
 * v6.20 P3 — list all duels a user participated in (host OR guest),
 * newest first. Used by Profile's MyDuelsPanel. Returns full DuelData
 * so the panel can show ballots + decide W/L on the spot.
 */
export async function listUserDuels(userId: string, limit = 20): Promise<DuelData[]> {
  if (!userId) return [];
  const s = await ensureLoaded();
  return Object.values(s.byId)
    .filter((d) => d.hostUserId === userId || d.guestUserId === userId)
    .sort((a, b) => (b.joinedAt ?? b.createdAt) - (a.joinedAt ?? a.createdAt))
    .slice(0, limit);
}

/**
 * Compute live scores for a duel against the current /votes/leaders.
 * Returns null when either ballot is missing.
 */
export interface DuelScores {
  hostScore: number;
  guestScore: number;
  perPickHost: Array<{ rat: string; personality: string; matched: boolean; currentDominant: string | null }>;
  perPickGuest: Array<{ rat: string; personality: string; matched: boolean; currentDominant: string | null }>;
  leadersWeekKey: string;
}

export async function scoreDuel(duel: DuelData): Promise<DuelScores | null> {
  if (!duel.guestBallot) return null;
  const leaders = await getWeeklyLeaders();
  const evalPick = (p: BallotPick) => ({
    rat: p.rat, personality: p.personality,
    currentDominant: leaders.leaders[p.rat] ?? null,
    matched: leaders.leaders[p.rat] === p.personality,
  });
  const perPickHost = duel.hostBallot.map(evalPick);
  const perPickGuest = duel.guestBallot.map(evalPick);
  return {
    hostScore: perPickHost.filter((p) => p.matched).length,
    guestScore: perPickGuest.filter((p) => p.matched).length,
    perPickHost, perPickGuest,
    leadersWeekKey: leaders.weekKey,
  };
}

/**
 * v6.19 P2 — per-user "斗投 MVP" leaderboard for a given week.
 *
 * For every fully-filled duel in the week, computes scores once using
 * shared weekly leaders (1 fetch, not N). Aggregates per userId:
 *   - wins:        # duels where their score > opponent's
 *   - losses:      # duels where their score < opponent's
 *   - ties:        # duels where their score == opponent's
 *   - totalPlayed: wins + losses + ties
 *   - lastDuelAt:  most recent duel timestamp (for sort tiebreaker)
 *
 * Sort: wins desc → totalPlayed desc → lastDuelAt desc. Tied users are
 * stable. Returns top N (default 10). Empty when no fully-filled duels
 * exist for the week.
 */
export interface DuelLeader {
  userId: string;
  wins: number;
  losses: number;
  ties: number;
  totalPlayed: number;
  lastDuelAt: number;
}

export async function getDuelLeaders(
  weekKey = currentWeekKey(),
  n = 10,
): Promise<{ weekKey: string; leaders: DuelLeader[] }> {
  const s = await ensureLoaded();
  const leaders = (await getWeeklyLeaders(weekKey)).leaders;

  // Aggregate userId → counters
  const agg = new Map<string, DuelLeader>();
  function bump(userId: string, kind: 'wins' | 'losses' | 'ties', ts: number) {
    let row = agg.get(userId);
    if (!row) {
      row = { userId, wins: 0, losses: 0, ties: 0, totalPlayed: 0, lastDuelAt: 0 };
      agg.set(userId, row);
    }
    row[kind] += 1;
    row.totalPlayed += 1;
    if (ts > row.lastDuelAt) row.lastDuelAt = ts;
  }

  for (const d of Object.values(s.byId)) {
    if (d.weekKey !== weekKey) continue;
    if (!d.guestBallot || !d.guestUserId || d.hostUserId === d.guestUserId) continue;
    if (![...d.hostBallot,...d.guestBallot].some(p => leaders[p.rat])) continue;
    // Score inline using already-fetched leaders (avoid re-fetch per duel)
    const hostScore = d.hostBallot.filter((p) => leaders[p.rat] === p.personality).length;
    const guestScore = d.guestBallot.filter((p) => leaders[p.rat] === p.personality).length;
    const ts = d.joinedAt ?? d.createdAt;
    if (hostScore > guestScore) {
      bump(d.hostUserId, 'wins', ts);
      bump(d.guestUserId, 'losses', ts);
    } else if (hostScore < guestScore) {
      bump(d.hostUserId, 'losses', ts);
      bump(d.guestUserId, 'wins', ts);
    } else {
      bump(d.hostUserId, 'ties', ts);
      bump(d.guestUserId, 'ties', ts);
    }
  }

  const sorted = [...agg.values()].sort((a, b) =>
    b.wins - a.wins ||
    b.totalPlayed - a.totalPlayed ||
    b.lastDuelAt - a.lastDuelAt,
  );
  return { weekKey, leaders: sorted.slice(0, n) };
}
