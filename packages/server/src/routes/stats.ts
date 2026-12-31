/**
 * /api/stats — v6.31 P5 spectator stats aggregation.
 *
 * GET /api/stats/overview
 *   Server-side aggregates that don't need client-side localStorage:
 *     • totalGames                  — distinct game ids created since boot
 *     • activeGames                 — currently-running games
 *     • totalPlayersSpawned         — sum of player rosters
 *     • totalSpeeches               — discussion speeches generated
 *     • totalLeaks                  — server has SEEN this many psy-war
 *                                    submissions (post rate-limit)
 *     • totalLeakQuotes             — game:leak_quoted emit count
 *     • topRats                     — Top 5 rat names by appearance count
 *
 *   Counts live in module-level mutable state — bumped from socket /
 *   engine event handlers (see below). Only activeGames resets on restart;
 *   no DB to keep the route LLM-free + cheap. Future v7 could promote
 *   to pgvector + cron snapshot.
 *
 *   X-User-Id (optional): when present, the response also includes a
 *   `user` block aggregating this user's contributions via the same
 *   counters keyed by user id.
 */
import { Hono } from 'hono';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { DATA_DIR } from '../utils/dataDir';
import { writeJsonAtomic } from '../utils/atomicJson';

// v6.33 P5 — disk snapshot. Counters are still hot-path (every bump
// mutates Maps in-memory), but we periodically + on-shutdown persist
// to stats.json so server restart doesn't reset spectator metrics.
const DATA_FILE = path.join(DATA_DIR, 'stats.json');
const FLUSH_INTERVAL_MS = 60_000;
let revision = 0;
let savedRevision = 0;
let canPersist = true;
let flushTimer: NodeJS.Timeout | null = null;

// ── In-memory counters (server-lifetime) ───────────────────────────
interface Counters {
  totalGames: number;
  activeGames: number;
  totalPlayersSpawned: number;
  totalSpeeches: number;
  totalLeaks: number;
  totalLeakQuotes: number;
  ratAppearances: Map<string, number>;
  perUserLeaks: Map<string, number>;
  perUserLeakQuotes: Map<string, number>;
}

const counters: Counters = {
  totalGames: 0,
  activeGames: 0,
  totalPlayersSpawned: 0,
  totalSpeeches: 0,
  totalLeaks: 0,
  totalLeakQuotes: 0,
  ratAppearances: new Map(),
  perUserLeaks: new Map(),
  perUserLeakQuotes: new Map(),
};

/* ── Persistence (v6.33 P5) ─────────────────────────────────────── */

interface Persisted {
  totalGames: number;
  totalPlayersSpawned: number;
  totalSpeeches: number;
  totalLeaks: number;
  totalLeakQuotes: number;
  ratAppearances: Array<[string, number]>;
  perUserLeaks: Array<[string, number]>;
  perUserLeakQuotes: Array<[string, number]>;
}

function count(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('invalid count');
  return value;
}

function pairs(value: unknown): Map<string, number> {
  if (value === undefined) return new Map();
  if (!Array.isArray(value)) throw new Error('invalid tally');
  const result = new Map<string, number>();
  for (const item of value) {
    if (!Array.isArray(item) || item.length !== 2 || typeof item[0] !== 'string' || result.has(item[0])) {
      throw new Error('invalid entry');
    }
    result.set(item[0], count(item[1]));
  }
  return result;
}

export async function loadCountersFromDisk(): Promise<void> {
  try {
    const p = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('invalid snapshot');
    // Parse the entire snapshot before changing any live counter.
    Object.assign(counters, {
      totalGames: count(p.totalGames),
      totalPlayersSpawned: count(p.totalPlayersSpawned),
      totalSpeeches: count(p.totalSpeeches),
      totalLeaks: count(p.totalLeaks),
      totalLeakQuotes: count(p.totalLeakQuotes),
      ratAppearances: pairs(p.ratAppearances),
      perUserLeaks: pairs(p.perUserLeaks),
      perUserLeakQuotes: pairs(p.perUserLeakQuotes),
      activeGames: 0,
    });
    canPersist = true;
    savedRevision = revision;
  } catch (error) {
    canPersist = (error as NodeJS.ErrnoException).code === 'ENOENT';
    if (!canPersist) console.warn('[stats] unreadable stats.json preserved; repair and restart to resume saving');
  }
}

export async function flushCounters(): Promise<boolean> {
  if (!canPersist) return false;
  if (revision === savedRevision) return true;
  const snapshotRevision = revision;
  const payload: Persisted = {
    totalGames: counters.totalGames,
    totalPlayersSpawned: counters.totalPlayersSpawned,
    totalSpeeches: counters.totalSpeeches,
    totalLeaks: counters.totalLeaks,
    totalLeakQuotes: counters.totalLeakQuotes,
    ratAppearances: [...counters.ratAppearances.entries()],
    perUserLeaks: [...counters.perUserLeaks.entries()],
    perUserLeakQuotes: [...counters.perUserLeakQuotes.entries()],
  };
  try {
    await writeJsonAtomic(DATA_FILE, payload);
    savedRevision = snapshotRevision;
    return true;
  } catch {
    console.warn('[stats] failed to save stats.json; changes still pending');
    return false;
  }
}

// Load before either listener accepts requests. The process entry point owns signals.
export async function initStatsPersistence(): Promise<void> {
  if (flushTimer) return;
  await loadCountersFromDisk();
  flushTimer = setInterval(() => void flushCounters(), FLUSH_INTERVAL_MS);
  flushTimer.unref();
}

export async function stopStatsPersistence(): Promise<boolean> {
  if (flushTimer) clearInterval(flushTimer);
  flushTimer = null;
  return flushCounters();
}

function markDirty(): void { revision++; }

/* ── Public mutators (call from engine / socket) ────────────────── */

export function bumpGameCreated(playerNames: string[]): void {
  counters.totalGames += 1;
  counters.activeGames += 1;
  counters.totalPlayersSpawned += playerNames.length;
  for (const name of playerNames) {
    counters.ratAppearances.set(name, (counters.ratAppearances.get(name) ?? 0) + 1);
  }
  markDirty();
}

export function bumpGameOver(): void {
  counters.activeGames = Math.max(0, counters.activeGames - 1);
  markDirty();
}

export function bumpSpeech(): void { counters.totalSpeeches += 1; markDirty(); }

export function bumpLeak(userId?: string): void {
  counters.totalLeaks += 1;
  if (userId) {
    counters.perUserLeaks.set(userId, (counters.perUserLeaks.get(userId) ?? 0) + 1);
  }
  markDirty();
}

export function bumpLeakQuote(userId?: string): void {
  counters.totalLeakQuotes += 1;
  if (userId) {
    counters.perUserLeakQuotes.set(userId, (counters.perUserLeakQuotes.get(userId) ?? 0) + 1);
  }
  markDirty();
}

/** v6.32 P5 — read accessors for cross-route consumers (banwei).
 *  Keep counters Map opaque so callers can't mutate it directly. */
export function getPerUserLeaks(userId: string): number {
  return counters.perUserLeaks.get(userId) ?? 0;
}
export function getPerUserLeakQuotes(userId: string): number {
  return counters.perUserLeakQuotes.get(userId) ?? 0;
}

/** v6.32 P4 — test-only reset. Vitest fixtures call this in beforeEach
 *  so test order doesn't matter. Production code never calls it. */
export function clearCountersForTest(): void {
  revision = savedRevision = 0;
  canPersist = true;
  counters.totalGames = 0;
  counters.activeGames = 0;
  counters.totalPlayersSpawned = 0;
  counters.totalSpeeches = 0;
  counters.totalLeaks = 0;
  counters.totalLeakQuotes = 0;
  counters.ratAppearances.clear();
  counters.perUserLeaks.clear();
  counters.perUserLeakQuotes.clear();
}

/* ── Route ──────────────────────────────────────────────────────── */

export const statsRoutes = new Hono();

statsRoutes.get('/overview', (c) => {
  const userId = (c.req.header('x-user-id') ?? '').slice(0, 64) || null;

  // Top 5 rats by appearance count
  const topRats = [...counters.ratAppearances.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const userBlock = userId ? {
    leaks: counters.perUserLeaks.get(userId) ?? 0,
    leakQuotes: counters.perUserLeakQuotes.get(userId) ?? 0,
    hitRate: (() => {
      const l = counters.perUserLeaks.get(userId) ?? 0;
      const q = counters.perUserLeakQuotes.get(userId) ?? 0;
      return l > 0 ? q / l : 0;
    })(),
  } : null;

  return c.json({
    global: {
      totalGames: counters.totalGames,
      activeGames: counters.activeGames,
      totalPlayersSpawned: counters.totalPlayersSpawned,
      totalSpeeches: counters.totalSpeeches,
      totalLeaks: counters.totalLeaks,
      totalLeakQuotes: counters.totalLeakQuotes,
      hitRate: counters.totalLeaks > 0 ? counters.totalLeakQuotes / counters.totalLeaks : 0,
      topRats,
    },
    user: userBlock,
    serverUptimeSec: Math.floor(process.uptime()),
  });
});
