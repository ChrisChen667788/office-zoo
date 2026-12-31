/**
 * weeklyPreferenceStore — v6.5.2 周报风格 self-tuning 存储。
 *
 * 当用户在 /weekly 给某个风格点赞, 我们累积 per-user 的偏好计数。
 * 下次 generate 时, 后端读这个偏好 → 识别主导风格 → 对该风格:
 *   - LLM temperature +0.15 (让生成更狂野 / 更突出特征)
 *   - system prompt 末尾追加 "用户最爱你这种风格, 把特征发挥到极致"
 *
 * 设计意图: 让用户感到"AI 在听我的", 强化 viral loop —
 * "我点的赞影响了 AI 下次的语气" 是个 Z 世代体验亮点。
 *
 * 持久化: JSON file, sibling of squadHistoryStore / talkshowUgcStore /
 * fortuneHistoryStore / barClusterStore (同 pattern, 服务器重启不丢)。
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../utils/dataDir';
import { writeJsonAtomic } from '../utils/atomicJson';

const DATA_FILE = path.join(DATA_DIR, 'weekly_preferences.json');

export type WeeklyStyle = 'alibaba' | 'pua' | 'posh' | 'direct';

/** Likes per style. 0 = never liked. */
export type LikeCounts = Record<WeeklyStyle, number>;

/** v6.6.1 — single like event (for time-trend visualization). */
export interface LikeEvent {
  style: WeeklyStyle;
  ts: number; // unix ms
}

/** Per-user record: running counts + the event log. Counts kept for fast
 *  reads (most callers only need totals). Events log lets `/weekly/me`
 *  draw a time-trend chart without re-scanning all users. */
export interface UserPrefs {
  counts: LikeCounts;
  /** Capped at MAX_EVENTS_PER_USER newest. Oldest dropped on overflow. */
  events: LikeEvent[];
}

interface StoreShape {
  /** v6.6.1: new shape — was Record<string, LikeCounts>; we keep loader
   *  back-compat with the old shape (see loadFromDisk). */
  byUser: Record<string, UserPrefs>;
}

const ZERO_COUNTS: LikeCounts = { alibaba: 0, pua: 0, posh: 0, direct: 0 };
const MAX_EVENTS_PER_USER = 500; // ≈ 1.5 yrs of daily clicks; cap on growth.

function emptyStore(): StoreShape {
  return { byUser: Object.create(null) };
}

function invalid(): never { throw new Error('invalid weekly preference data'); }

async function loadFromDisk(): Promise<StoreShape> {
  let raw: string;
  try { raw = await fs.readFile(DATA_FILE, 'utf8'); }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return emptyStore();
    throw err;
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return invalid(); }
  if (!parsed?.byUser || typeof parsed.byUser !== 'object' || Array.isArray(parsed.byUser)) invalid();
  const store = emptyStore();
  for (const [uid, value] of Object.entries(parsed.byUser)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
    // Before v6.6.1 a per-user entry was the counts object itself.
    const modern = 'counts' in value;
    const source = modern ? value.counts : value;
    if (!source || typeof source !== 'object' || Array.isArray(source)) invalid();
    const counts = { ...ZERO_COUNTS };
    for (const [style, n] of Object.entries(source)) {
      if (!Object.hasOwn(counts, style) || typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) invalid();
      counts[style as WeeklyStyle] = n;
    }
    const events = modern && 'events' in value ? value.events : [];
    if (!Array.isArray(events) || events.some(e => !e || typeof e.style !== 'string' ||
        !Object.hasOwn(counts, e.style) || !Number.isSafeInteger(e.ts) || e.ts < 0)) invalid();
    store.byUser[uid] = { counts, events };
  }
  return store;
}

// Keep each read/modify/write together. A failure must not leak into the next write.
let tail: Promise<void> = Promise.resolve();
function change<T>(apply: (state: StoreShape) => T): Promise<T> {
  const operation = tail.then(async () => {
    const state = await loadFromDisk();
    const result = apply(state);
    await writeJsonAtomic(DATA_FILE, state);
    return result;
  });
  tail = operation.then(() => {}, () => {});
  return operation;
}

export async function recordLike(userId: string, style: WeeklyStyle): Promise<LikeCounts> {
  if (!userId) return { ...ZERO_COUNTS };
  return change(s => {
    const u = s.byUser[userId] ??= { counts: { ...ZERO_COUNTS }, events: [] };
    u.counts[style]++;
    u.events.push({ style, ts: Date.now() });
    u.events = u.events.slice(-MAX_EVENTS_PER_USER);
    return u.counts;
  });
}

export async function getPreferences(userId: string): Promise<UserPrefs> {
  const state = await loadFromDisk();
  return state.byUser[userId] ?? { counts: { ...ZERO_COUNTS }, events: [] };
}

export async function getCounts(userId: string): Promise<LikeCounts> {
  return (await getPreferences(userId)).counts;
}

export async function getEvents(userId: string): Promise<LikeEvent[]> {
  return (await getPreferences(userId)).events;
}

/** Identify the "dominant" style for self-tuning. Only kicks in once
 *  the user has accumulated ≥ MIN_TOTAL likes, so a single click doesn't
 *  warp future generations (and there's no early dominance from sample
 *  size 1). Returns null when below threshold or all-tied. */
const MIN_TOTAL = 3;
export function dominantStyle(counts: LikeCounts): WeeklyStyle | null {
  const total = (counts.alibaba ?? 0) + (counts.pua ?? 0) + (counts.posh ?? 0) + (counts.direct ?? 0);
  if (total < MIN_TOTAL) return null;
  const entries = (Object.entries(counts) as [WeeklyStyle, number][])
    .sort((a, b) => b[1] - a[1]);
  // Tie check: top tied with second → no clear dominance
  if (entries.length >= 2 && entries[0][1] === entries[1][1]) return null;
  return entries[0][0];
}

/** Clear (for test / "forget my preferences" surface).
 *  Drops both counts and events — full reset. */
export async function clearPreferences(userId: string): Promise<void> {
  if (!userId) return;
  await change(s => { delete s.byUser[userId]; });
}
