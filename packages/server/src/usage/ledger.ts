// M75 • local host calls only. No request body, account, provider error, endpoint
// or caller-supplied label is ever accepted by the storage/report contract.
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import type { DatabaseSync } from 'node:sqlite';
import { lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const modes = z.enum(['game', 'squad', 'fired', 'talkshow', 'bar', 'check', 'other']);
export type Mode = z.infer<typeof modes>;
const task = z.enum([
  'SPEECH',
  'GHOST',
  'VOTE',
  'CHAT_REPLY',
  'SCORING',
  'SUGGESTIONS',
  'DIRECTOR',
  'NEGOTIATION_HR_LINE',
  'REACTION_LINE',
  'CHECK',
  'TTS',
]);
const models = z.enum([
  'gpt-4o-mini',
  'gpt-4o',
  'deepseek-chat',
  'deepseek-flash',
  'MiniMax-M2',
  'MiniMax-M3',
  'gpt-4o-mini-tts',
  'speech-2.8-hd',
  'speech-2.8-turbo',
]);
export function safeModel(name: unknown) {
  const known = models.safeParse(name);
  return known.success ? known.data : 'other';
}
const integer = z.number().int().nonnegative().safe();
const quantity = integer.max(1e9);
const rate = quantity.max(1e6).positive();
const price = z.discriminatedUnion('source', [
  z.object({ source: z.literal('subscription'), model: models, date: z.string().date() }).strict(),
  z
    .object({
      source: z.literal('metered'),
      model: models,
      date: z.string().date(),
      input: rate,
      output: rate,
    })
    .strict(),
  z.object({ source: z.literal('speech'), model: models, date: z.string().date(), character: rate }).strict(),
]);
export const policy = z
  .object({
    until: z.string().datetime(),
    limit: integer.max(100000),
    prices: z.array(price).max(20).default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const p of value.prices) {
      if (
        seen.has(p.model) ||
        (p.source !== 'subscription' &&
          (p.source === 'speech') !== (p.model.startsWith('speech-') || p.model.endsWith('-tts')))
      )
        ctx.addIssue({ code: 'custom', message: 'Check model and units' });
      seen.add(p.model);
    }
  });
export type Plan = z.input<typeof policy>;
const token = z.string().regex(/^[0-9a-f]{16}$/);
export const anonymousId = () => randomBytes(8).toString('hex');
const ticket = z
  .object({
    mode: modes,
    session: token,
    job: token,
    task,
    model: z.union([models, z.literal('other')]),
    chars: quantity.nullable(),
    attempt: integer.positive().max(2),
  })
  .strict();
export type Ticket = z.infer<typeof ticket>;
const result = z
  .object({
    outcome: z.enum(['ok', 'rejected', 'limit', 'quota2056', 'empty', 'uncertain', 'timeout', 'cancelled']),
    elapsed: quantity,
    first: quantity.nullable().default(null),
    input: quantity.nullable().default(null),
    output: quantity.nullable().default(null),
    billed: quantity.nullable().default(null),
    audioMs: quantity.nullable().default(null),
    cached: quantity.nullable().default(null),
  })
  .strict();
export type Result = z.input<typeof result>;
const record = z
  .object({
    id: integer.positive(),
    windowId: integer.positive(),
    started: integer,
    request: ticket,
    result: result.nullable(),
    decision: z.enum(['charged', 'released']).nullable(),
    actual: integer.nullable(),
  })
  .strict();
export type Entry = z.infer<typeof record>;
const period = z.object({ id: integer.positive(), started: integer, plan: policy }).strict();
export type Period = z.infer<typeof period>;
export type Snapshot = { windows: Period[]; entries: Entry[]; at: number; linked?: number[] };
export const pendingMs = 180000;
export function unknown(e: Entry, at: number) {
  if (e.decision) return false;
  return e.result
    ? ['uncertain', 'timeout', 'cancelled'].includes(e.result.outcome)
    : at - e.started >= pendingMs;
}
export function cost(e: Entry, window: Period) {
  const p = window.plan.prices.find((row) => row.model === e.request.model);
  const r = e.result;
  let estimate: number | null = null;
  if (r?.outcome === 'ok' && p) {
    if (p.source === 'speech' && e.request.task === 'TTS' && r.billed !== null)
      estimate = p.character * r.billed;
    if (
      p.source === 'metered' &&
      e.request.task !== 'TTS' &&
      r.input !== null &&
      r.output !== null &&
      !r.cached
    )
      estimate = p.input * r.input + p.output * r.output;
  }
  return { source: p?.source ?? 'unknown', date: p?.date ?? null, estimate };
}

export const ledgerName = 'zoo-usage-v1.sqlite';
function open(root: string, create = false, readonly = false) {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
  const file = join(root, ledgerName);
  if (create) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    writeFileSync(file, '', { flag: 'wx', mode: 0o600 });
  }
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1 || (process.platform !== 'win32' && stat.mode & 0o077))
    throw new Error('Private ledger required');
  const db = new DatabaseSync(file, { readOnly: readonly });
  try {
    db.exec(
      'PRAGMA busy_timeout=350; PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;',
    );
    if (create)
      db.exec(`
 CREATE TABLE windows(id INTEGER PRIMARY KEY, started INTEGER NOT NULL, plan TEXT NOT NULL) STRICT;
 CREATE TABLE calls(id INTEGER PRIMARY KEY, windowId INTEGER NOT NULL REFERENCES windows(id),
 started INTEGER NOT NULL,request TEXT NOT NULL,result TEXT,decision TEXT,actual INTEGER,
 CHECK(decision IS NULL OR decision IN ('charged','released'))) STRICT;
 CREATE INDEX budget ON calls(windowId,decision);
 CREATE INDEX hold ON calls(windowId) WHERE json_extract(result,'$.outcome')='quota2056';
 CREATE INDEX unsettled ON calls(started) WHERE decision IS NULL AND (result IS NULL OR json_extract(result,'$.outcome') IN ('uncertain','timeout','cancelled'));
 CREATE UNIQUE INDEX attempt ON calls(json_extract(request,'$.job'),json_extract(request,'$.attempt'));
 `);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
function transaction<T>(root: string, fn: (db: DatabaseSync) => T, create = false, readonly = false): T {
  const db = open(root, create, readonly);
  try {
    db.exec(readonly ? 'BEGIN' : 'BEGIN IMMEDIATE');
    const value = fn(db);
    db.exec('COMMIT');
    return value;
  } finally {
    db.close();
  }
}
type SqlRow = Record<string, unknown>;
function parseWindow(w: SqlRow | undefined) {
  if (!w) throw new Error('Window missing');
  return period.parse({ ...w, plan: JSON.parse(String(w.plan)) });
}
function parseEntry(r: SqlRow | undefined) {
  if (!r) throw new Error('Call missing');
  return record.parse({ ...r, request: JSON.parse(String(r.request)), result: JSON.parse(String(r.result)) });
}
function current(db: DatabaseSync) {
  return parseWindow(db.prepare('SELECT * FROM windows ORDER BY id DESC LIMIT 1').get());
}
function ensureResolved(db: DatabaseSync, now: number) {
  const row = db
    .prepare(
      `SELECT 1 FROM calls WHERE decision IS NULL AND
 ((result IS NULL AND started<=?) OR json_extract(result,'$.outcome') IN ('uncertain','timeout','cancelled')) LIMIT 1`,
    )
    .get(now - pendingMs);
  if (row) throw new Error('Review unresolved calls first');
}
export function startWindow(root: string, plan: Plan, create = false, now = Date.now()) {
  const config = policy.parse(plan);
  if (
    Date.parse(config.until) <= now ||
    config.prices.some((p) => p.date > new Date(now).toISOString().slice(0, 10))
  )
    throw new Error('Check effective dates');
  return transaction(
    root,
    (db) => {
      if (!create) {
        if (Date.parse(current(db).plan.until) > now) throw new Error('Window still active');
        ensureResolved(db, now);
        if (db.prepare('SELECT 1 FROM calls WHERE decision IS NULL AND result IS NULL LIMIT 1').get())
          throw new Error('Call in flight');
      }
      db.prepare('INSERT INTO windows (started,plan) VALUES (?,?)').run(now, JSON.stringify(config));
    },
    create,
  );
}
export function reserve(root: string, input: Ticket, clock = Date.now) {
  const request = ticket.parse(input);
  return transaction(root, (db) => {
    const now = clock();
    const w = current(db);
    if (now < w.started || now >= Date.parse(w.plan.until)) throw new Error('Window closed');
    ensureResolved(db, now);
    const usage = db
      .prepare(
        `SELECT COUNT(*) AS n
 FROM calls WHERE windowId=? AND (decision IS NULL OR decision!='released')`,
      )
      .get(w.id)!;
    if (Number(usage.n) >= w.plan.limit) throw new Error('Call budget exhausted');
    if (
      db
        .prepare(
          "SELECT 1 FROM calls WHERE windowId=? AND json_extract(result,'$.outcome')='quota2056' LIMIT 1",
        )
        .get(w.id)
    )
      throw new Error('Quota paused');
    if (request.attempt === 2) {
      const first = parseEntry(
        db
          .prepare(
            "SELECT * FROM calls WHERE windowId=? AND json_extract(request,'$.job')=? AND json_extract(request,'$.attempt')=1",
          )
          .get(w.id, request.job),
      );
      if (
        first.result?.outcome !== 'rejected' ||
        first.request.mode !== request.mode ||
        first.request.model !== request.model ||
        first.request.session !== request.session ||
        first.request.task !== request.task
      )
        throw new Error('Retry denied');
    }
    const id = Number(
      db
        .prepare('INSERT INTO calls(windowId,started,request) VALUES (?,?,?)')
        .run(w.id, now, JSON.stringify(request)).lastInsertRowid,
    );
    return { id, job: request.job };
  });
}
// Store only a ledger-scoped fingerprint. Duplicate gateway ids are not
// unique enough to reconcile automatically. Never add the provider's raw
// response headers or request identifiers to the snapshot or to OTLP.
function referenceHash(salt: string, raw: string) {
  if (!/^[A-Za-z0-9._:-]{8,180}$/.test(raw)) return null;
  return createHash('sha256').update(salt).update('/').update(raw).digest('hex');
}
function hasReferences(db: DatabaseSync) {
  return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='receipts'").get();
}
export function captureReceipt(root: string, ref: { id: number; job: string }, headers: Headers) {
  const raw = headers.get('x-request-id') || headers.get('request-id') || headers.get('x-trace-id');
  if (!raw || !referenceHash('', raw)) return;
  transaction(root, (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS receiptScope (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS receipts (call INTEGER PRIMARY KEY REFERENCES calls(id), digest TEXT NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS receipts_by_digest ON receipts(digest);`);
    db.prepare('INSERT OR IGNORE INTO receiptScope(id,salt) VALUES (1,?)').run(
      randomBytes(24).toString('hex'),
    );
    const salt = db.prepare('SELECT salt FROM receiptScope WHERE id=1').get()!.salt;
    db.prepare(
      "INSERT OR IGNORE INTO receipts(call,digest) SELECT id,? FROM calls WHERE id=? AND json_extract(request,'$.job')=? AND result IS NULL AND decision IS NULL",
    ).run(referenceHash(String(salt), raw), ref.id, ref.job);
  });
}
export function lookupReceipt(root: string, raw: string) {
  return transaction(
    root,
    (db) => {
      if (!hasReferences(db)) return null;
      const salt = db.prepare('SELECT salt FROM receiptScope WHERE id=1').get()?.salt;
      if (!salt) return null;
      const digest = referenceHash(String(salt), raw);
      if (!digest) return null;
      const hits = db
        .prepare('SELECT calls.* FROM calls JOIN receipts ON calls.id=receipts.call WHERE digest=? LIMIT 2')
        .all(digest);
      if (hits.length !== 1) return null;
      const entry = parseEntry(hits[0]);
      return { id: entry.id, windowId: entry.windowId, attempt: entry.request.attempt };
    },
    false,
    true,
  );
}
export function finish(root: string, ref: { id: number; job: string }, outcome: Result) {
  const safe = result.parse(outcome);
  return transaction(root, (db) => {
    const count = db
      .prepare(
        "UPDATE calls SET result=? WHERE id=? AND json_extract(request,'$.job')=? AND result IS NULL AND decision IS NULL",
      )
      .run(JSON.stringify(safe), ref.id, ref.job);
    if (count.changes !== 1) throw new Error('Attempt already closed');
  });
}
// A human decision requires a verified supplier statement. No automatic
// release on disconnect, restart, quota rollover, or missing usage.
export function reconcile(
  root: string,
  id: number,
  job: string,
  decision: 'charged' | 'released',
  actual?: number,
  now = Date.now(),
) {
  return transaction(root, (db) => {
    const item = parseEntry(db.prepare('SELECT * FROM calls WHERE id=?').get(id));
    if (item.request.job !== job || item.decision || (!item.result && now - item.started < pendingMs))
      throw new Error('Not eligible');
    if (decision === 'released' && actual !== undefined) throw new Error('Cannot charge released call');
    db.prepare('UPDATE calls SET decision=?,actual=? WHERE id=?').run(
      z.enum(['charged', 'released']).parse(decision),
      actual === undefined ? null : integer.parse(actual),
      id,
    );
  });
}
export function snapshot(root: string, at = Date.now()): Snapshot {
  return transaction(
    root,
    (db) => {
      const windows = db.prepare('SELECT * FROM windows ORDER BY id DESC').all().map(parseWindow);
      if (!windows.length) throw new Error('Window missing');
      const entries = db.prepare('SELECT * FROM calls ORDER BY id DESC').all().map(parseEntry);
      const linked = hasReferences(db)
        ? db
            .prepare('SELECT MIN(call) AS id FROM receipts GROUP BY digest HAVING COUNT(*)=1')
            .all()
            .map((r) => integer.parse(r.id))
        : [];
      return { windows, entries, at, linked };
    },
    false,
    true,
  );
}
