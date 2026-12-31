/**
 * /api/company-pack — v6.37 P3 user-curated 公司主题包.
 *
 * Lets a spectator define "our company's 12 NPCs" — 6-12 named
 * rats with optional role/personality hints — then start a Classic
 * game where those names replace the default roster. The pack is
 * private to its owner for listing purposes (GET /mine), but any
 * client knowing the unguessable `packId` can fetch it to play with
 * the same setup (so you can share a pack url with coworkers).
 *
 * Storage: packages/server/data/companyPacks.json
 *   { packs: { [packId]: CompanyPack } }
 *
 * Same atomic load/save shape as banwei.ts + hotQuotes.ts.
 */
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { promises as fs } from 'node:fs';
import * as crypto from 'node:crypto';
import * as path from 'node:path';
import { writeJsonAtomic } from '../utils/atomicJson';
import { DATA_DIR } from '../utils/dataDir';

const DATA_FILE = path.join(DATA_DIR, 'companyPacks.json');

/** Validation knobs — picked to match GameEngine.MIN/MAX_PLAYERS
 *  (6..12) and keep name display tight in the GameMap pill. */
export const PACK_NAME_MIN = 1;
export const PACK_NAME_MAX = 32;
export const NPC_NAME_MIN = 1;
export const NPC_NAME_MAX = 16;
export const NPCS_MIN = 6;
export const NPCS_MAX = 12;
/** Hard cap on packs per user — keeps disk + listing bounded for
 *  power users. New POSTs beyond the cap return 429. */
export const PER_USER_PACK_CAP = 5;

export interface CompanyNpc {
  name: string;
  role?: string;
  personality?: string;
  /** v6.39 P3 — single emoji avatar glyph. Capped at 16 chars so a
   *  ZWJ-sequence emoji (e.g. 👨‍💻) fits but a paragraph can't sneak in. */
  avatar?: string;
}

export interface CompanyPack {
  packId: string;
  ownerUserId: string;
  name: string;
  npcs: CompanyNpc[];
  createdAt: number;
  updatedAt: number;
}

interface Store {
  packs: Record<string, CompanyPack>;
}

// Single-process JSON store. Serialize the entire read/check/rename, including
// the per-user limit. Readers see only the last successful rename.
let pending = Promise.resolve();
function serialize(next: () => Promise<void>): Promise<void> {
  const write = pending.then(next);
  pending = write.catch(() => {});
  return write;
}

function unavailable(): never {
  throw new HTTPException(503, {
    res: Response.json({ error: 'pack storage unavailable' }, { status: 503 }),
  });
}

async function load(): Promise<Store> {
  let raw: string;
  try {
    raw = await fs.readFile(DATA_FILE, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { packs: {} };
    return unavailable();
  }
  // Never replace unreadable or malformed user data with an empty store.
  try {
    const data: Store = JSON.parse(raw);
    if (!data?.packs || typeof data.packs !== 'object' || Array.isArray(data.packs)) return unavailable();
    for (const [id, p] of Object.entries(data.packs)) {
      if (!/^[a-f0-9]{12}$/.test(id) || p?.packId !== id ||
          typeof p.name !== 'string' || !p.name.trim() ||
          typeof p.ownerUserId !== 'string' || !p.ownerUserId ||
          !Number.isSafeInteger(p.createdAt) || !Number.isSafeInteger(p.updatedAt) ||
          !validateNpcs(p.npcs)) return unavailable();
    }
    return data;
  } catch {
    return unavailable();
  }
}

async function save(s: Store): Promise<void> {
  try {
    await writeJsonAtomic(DATA_FILE, s);
  } catch {
    unavailable();
  }
}

function lookup(s: Store, id: string): CompanyPack | undefined {
  return Object.hasOwn(s.packs, id) ? s.packs[id] : undefined;
}

/** v6.37 P3 — test helper to drop the in-memory + disk store. Exported
 *  for use in routes/__tests__/companyPack.test.ts only. */
export async function clearCompanyPacksForTest(): Promise<void> {
  await pending;
  try { await fs.unlink(DATA_FILE); } catch { /* missing is fine */ }
}

/** v6.37 P4 — engine-side read accessor. Returns a snapshot of the
 *  pack (or null when packId is unknown) without exposing the store
 *  reference, so the engine can't mutate persisted state by accident. */
export async function getCompanyPackById(packId: string): Promise<CompanyPack | null> {
  const store = await load();
  const p = lookup(store, packId);
  return p ? { ...p, npcs: p.npcs.map((n) => ({ ...n })) } : null;
}

function newPackId(): string {
  // 12 hex chars (48 bits) — short enough to share, low enough collision
  // risk for the per-user cap of 5.
  return crypto.randomBytes(6).toString('hex');
}

function trimStr(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim().slice(0, max);
  return t.length > 0 ? t : undefined;
}

function validateNpcs(raw: unknown): CompanyNpc[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length < NPCS_MIN || raw.length > NPCS_MAX) return null;
  const out: CompanyNpc[] = [];
  for (const n of raw) {
    if (!n || typeof n !== 'object') return null;
    const name = trimStr((n as { name?: unknown }).name, NPC_NAME_MAX);
    if (!name || name.length < NPC_NAME_MIN) return null;
    const role = trimStr((n as { role?: unknown }).role, 32);
    const personality = trimStr((n as { personality?: unknown }).personality, 32);
    const avatar = trimStr((n as { avatar?: unknown }).avatar, 16);
    out.push({
      name,
      ...(role ? { role } : {}),
      ...(personality ? { personality } : {}),
      ...(avatar ? { avatar } : {}),
    });
  }
  // Names must be unique within a pack — otherwise GameMap would render
  // two identical pills + the LLM evidence parser would mis-attribute.
  const seen = new Set<string>();
  for (const n of out) {
    if (seen.has(n.name)) return null;
    seen.add(n.name);
  }
  return out;
}

export const companyPackRoutes = new Hono();

companyPackRoutes.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  if (c.req.method === 'POST' || c.req.method === 'DELETE') return serialize(next);
  await next();
});

/**
 * POST /api/company-pack
 * Body: { packId?, name, npcs: [{name, role?, personality?}] }
 *   - With packId  → update existing (only owner)
 *   - Without      → create new (caps at PER_USER_PACK_CAP per user)
 */
companyPackRoutes.post('/', async (c) => {
  const userId = (c.req.header('x-user-id') ?? '').slice(0, 64);
  if (!userId) return c.json({ error: 'X-User-Id required' }, 400);
  const body = await c.req.json().catch(() => ({})) as {
    packId?: string; name?: unknown; npcs?: unknown; expectedUpdatedAt?: number;
  };
  if (!body || typeof body !== 'object' ||
      (body.packId !== undefined && (typeof body.packId !== 'string' || !body.packId)) ||
      (body.expectedUpdatedAt !== undefined && (!body.packId || !Number.isSafeInteger(body.expectedUpdatedAt)))) {
    return c.json({ error: 'invalid pack or revision' }, 400);
  }
  const name = trimStr(body.name, PACK_NAME_MAX);
  if (!name || name.length < PACK_NAME_MIN) {
    return c.json({ error: 'name required (1-32 chars)' }, 400);
  }
  const npcs = validateNpcs(body.npcs);
  if (!npcs) {
    return c.json({ error: `npcs must be ${NPCS_MIN}-${NPCS_MAX} unique-name entries` }, 400);
  }

  const store = await load();
  const now = Date.now();

  if (body.packId) {
    const existing = lookup(store, body.packId);
    if (!existing) return c.json({ error: 'pack not found' }, 404);
    if (existing.ownerUserId !== userId) return c.json({ error: 'forbidden' }, 403);
    // Old clients may omit the revision. Current clients send the one they read.
    if (body.expectedUpdatedAt !== undefined && existing.updatedAt !== body.expectedUpdatedAt) {
      return c.json({ error: 'pack changed' }, 409);
    }
    const updated: CompanyPack = { ...existing, name, npcs, updatedAt: Math.max(now, existing.updatedAt + 1) };
    store.packs[body.packId] = updated;
    await save(store);
    return c.json({ pack: updated });
  }

  // Create — enforce per-user cap
  const mine = Object.values(store.packs).filter((p) => p.ownerUserId === userId);
  if (mine.length >= PER_USER_PACK_CAP) {
    return c.json({
      error: `pack cap reached (${PER_USER_PACK_CAP})`,
      total: mine.length,
    }, 429);
  }
  const packId = newPackId();
  const pack: CompanyPack = {
    packId, ownerUserId: userId, name, npcs,
    createdAt: now, updatedAt: now,
  };
  store.packs[packId] = pack;
  await save(store);
  return c.json({ pack });
});

/**
 * GET /api/company-pack/mine
 * Lists the caller's own packs. Headers: X-User-Id required.
 * Must be declared BEFORE /:packId so Hono doesn't capture "mine" as
 * a packId. The trailing-slash variant is handled too for clients
 * that normalize URLs.
 */
companyPackRoutes.get('/mine', async (c) => {
  const userId = (c.req.header('x-user-id') ?? '').slice(0, 64);
  if (!userId) return c.json({ error: 'X-User-Id required' }, 400);
  const store = await load();
  const packs = Object.values(store.packs)
    .filter((p) => p.ownerUserId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return c.json({ packs, total: packs.length, cap: PER_USER_PACK_CAP });
});

/**
 * GET /api/company-pack/:packId
 * Returns the pack public-style (no owner verification — packId is
 * the share token). Useful for "join my game with my pack" flow.
 */
companyPackRoutes.get('/:packId', async (c) => {
  const packId = c.req.param('packId');
  const store = await load();
  const pack = lookup(store, packId);
  if (!pack) return c.json({ error: 'pack not found' }, 404);
  const { name, npcs, createdAt, updatedAt } = pack;
  // The browser identity is used for writes. Never include it in a share.
  return c.json({ pack: { packId, name, npcs: validateNpcs(npcs)!, createdAt, updatedAt,
    isMine: pack.ownerUserId === c.req.header('x-user-id') } });
});

/**
 * DELETE /api/company-pack/:packId — v6.41 P4 owner-only delete.
 *
 * Unlike GET (open — packId is a share token), delete verifies the
 * caller owns the pack so a shared link can't be used to nuke someone
 * else's roster. Lets a user clear a slot once they hit the
 * PER_USER_PACK_CAP. Idempotent-ish: a missing pack returns 404,
 * a non-owner returns 403, success returns the remaining count.
 */
companyPackRoutes.delete('/:packId', async (c) => {
  const userId = (c.req.header('x-user-id') ?? '').slice(0, 64);
  if (!userId) return c.json({ error: 'X-User-Id required' }, 400);
  const packId = c.req.param('packId');
  const store = await load();
  const pack = lookup(store, packId);
  if (!pack) return c.json({ error: 'pack not found' }, 404);
  if (pack.ownerUserId !== userId) return c.json({ error: 'forbidden' }, 403);
  const expected = c.req.query('expectedUpdatedAt');
  if (expected !== undefined && String(pack.updatedAt) !== expected) {
    return c.json({ error: 'pack changed' }, 409);
  }
  delete store.packs[packId];
  await save(store);
  const remaining = Object.values(store.packs).filter((p) => p.ownerUserId === userId).length;
  return c.json({ deleted: packId, remaining, cap: PER_USER_PACK_CAP });
});
