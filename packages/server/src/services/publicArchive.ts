import { createRequire } from 'node:module';
import type { DatabaseSync } from 'node:sqlite';
import { basename, join, resolve } from 'node:path';
import { existsSync, lstatSync, writeFileSync } from 'node:fs';
import {
  applyEvents,
  upsertBestBetRun,
  type BetRun,
  type ReplayRecord,
  type RelationEvent,
  type RelationGraph,
} from '@furball/shared';
import { DATA_DIR } from '../utils/dataDir';
import {
  audit,
  exportSnapshot,
  readSnapshot,
  validateRelations,
  validateBet,
  validateReplay,
  type GameSnapshot,
} from './publicSnapshot';

const fileName = 'zoo-games-v1.sqlite';
type Area = 'replays' | 'bets' | 'relations';
type Row = { id: string; body: string };
function open(root: string, create = false) {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
  const file = join(root, fileName);
  if (create && !existsSync(file)) writeFileSync(file, '', { flag: 'wx', mode: 0o600 });
  if (!lstatSync(file).isFile()) throw new Error('Expected initialized game archive');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;');
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}
function tx<T>(db: DatabaseSync, fn: () => T) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  }
}
function all<T>(db: DatabaseSync, area: Area) {
  const rows = db.prepare('SELECT id,body FROM ' + area + ' ORDER BY seq').all() as Row[];
  return rows.map((row) => [row.id, JSON.parse(row.body) as T] as const);
}
function put(db: DatabaseSync, area: Area, id: string, body: unknown) {
  db.prepare(
    'INSERT INTO ' + area + ' (id,body) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',
  ).run(id, JSON.stringify(body));
}
function snapshot(db: DatabaseSync): GameSnapshot {
  const replays = all<ReplayRecord>(db, 'replays');
  return {
    replays: { order: replays.map(([id]) => id), byId: Object.fromEntries(replays) },
    bets: { byUser: Object.fromEntries(all<BetRun>(db, 'bets')) },
    relations: { edges: Object.fromEntries(all(db, 'relations')) },
  };
}
function baseline(db: DatabaseSync) {
  return db.prepare('SELECT signature,backup FROM archive_meta WHERE version=1').get() as
    { signature: string; backup: string } | undefined;
}
function check(db: DatabaseSync, root: string) {
  const meta = baseline(db);
  if (!meta || !/^before-[0-9a-f]{12}-[A-Za-z0-9]{6}$/.test(meta.backup))
    throw new Error('Run game archive import first');
  if (db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok')
    throw new Error('SQLite integrity check failed');
  if (audit(readSnapshot(join(root, meta.backup))).signature !== meta.signature)
    throw new Error('Original backup mismatch');
  return meta;
}

// Stop all writers before running these commands. Keep immutable JSON and live rows separate.
export function migrateGames(root: string) {
  const data = readSnapshot(root, true),
    expected = audit(data);
  const db = open(root, true);
  try {
    return tx(db, () => {
      db.exec(
        'CREATE TABLE IF NOT EXISTS archive_meta(version INTEGER PRIMARY KEY,signature TEXT NOT NULL, backup TEXT NOT NULL) STRICT',
      );
      const previous = baseline(db);
      if (previous) {
        if (previous.signature !== expected.signature) throw new Error('JSON source changed since import');
        check(db, root);
        return { inserted: 0, backup: previous.backup, report: audit(snapshot(db)) };
      }
      for (const area of ['replays', 'bets', 'relations']) {
        db.exec(
          'CREATE TABLE ' +
            area +
            ' (seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,body TEXT NOT NULL CHECK(json_valid(body))) STRICT',
        );
      }
      const backup = exportSnapshot(root, data, 'before');
      for (const id of data.replays.order) put(db, 'replays', id, data.replays.byId[id]);
      for (const [id, b] of Object.entries(data.bets.byUser)) put(db, 'bets', id, b);
      for (const [id, e] of Object.entries(data.relations.edges)) put(db, 'relations', id, e);
      const report = audit(snapshot(db));
      if (
        report.signature !== expected.signature ||
        audit(readSnapshot(root, true)).signature !== expected.signature
      )
        throw new Error('Import verification failed');
      const name = basename(backup);
      db.prepare('INSERT INTO archive_meta VALUES (1,?,?)').run(report.signature, name);
      return {
        inserted: report.replays.count + report.bets.count + report.relations.count,
        backup: name,
        report,
      };
    });
  } finally {
    db.close();
  }
}

export function inspectGames(root: string, rollback = false) {
  const db = open(root);
  try {
    return tx(db, () => {
      const meta = check(db, root);
      const data = snapshot(db),
        report = audit(data);
      return {
        baseline: meta.signature,
        report,
        ...(rollback ? { directory: exportSnapshot(root, data, 'rollback') } : {}),
      };
    });
  } finally {
    db.close();
  }
}

export class GameArchive {
  private db: DatabaseSync;
  constructor(root: string) {
    const db = open(root);
    try {
      tx(db, () => {
        const meta = check(db, root);
        if (audit(readSnapshot(root, true)).signature !== meta.signature)
          throw new Error('JSON source changed since import');
        audit(snapshot(db));
      });
      this.db = db;
    } catch (e) {
      db.close();
      throw e;
    }
  }
  close() {
    this.db.close();
  }
  replay(id: string): ReplayRecord | null {
    const row = this.db.prepare('SELECT body FROM replays WHERE id=?').get(id);
    return row ? JSON.parse(row.body as string) : null;
  }
  recent(limit: number, onlyGameId?: string): ReplayRecord[] {
    if (onlyGameId !== undefined) {
      const row = this.db.prepare(
        'SELECT body FROM replays WHERE id=? AND id IN (SELECT id FROM replays ORDER BY seq DESC LIMIT ?)'
      ).get(onlyGameId, limit);
      return row ? [JSON.parse(row.body as string)] : [];
    }
    return this.db
      .prepare('SELECT body FROM replays ORDER BY seq DESC LIMIT ?')
      .all(limit)
      .map((r) => JSON.parse(r.body as string));
  }
  save(rec: ReplayRecord, max: number) {
    validateReplay(rec, rec.gameId);
    tx(this.db, () => {
      put(this.db, 'replays', rec.gameId, rec);
      this.db
        .prepare(
          'DELETE FROM replays WHERE seq IN (SELECT seq FROM replays ORDER BY seq DESC LIMIT -1 OFFSET ?)',
        )
        .run(max);
    });
  }
  runs() {
    return all<BetRun>(this.db, 'bets').map(([, r]) => r);
  }
  total() {
    return Number(this.db.prepare('SELECT count(*) AS n FROM bets').get()?.n);
  }
  submit(run: BetRun, max: number) {
    validateBet(run, run.userId);
    return tx(this.db, () => {
      const previous = this.db.prepare('SELECT body FROM bets WHERE id=?').get(run.userId);
      const best = upsertBestBetRun(previous ? [JSON.parse(previous.body as string)] : [], run)[0];
      put(this.db, 'bets', run.userId, best);
      if (this.total() > max)
        this.db
          .prepare(
            "DELETE FROM bets WHERE seq IN (SELECT seq FROM bets ORDER BY json_extract(body,'$.ts') DESC,seq DESC LIMIT -1 OFFSET ?)",
          )
          .run(max);
      return best;
    });
  }
  graph(): RelationGraph {
    return { edges: Object.fromEntries(all(this.db, 'relations')) };
  }
  ingest(events: readonly RelationEvent[]) {
    tx(this.db, () => {
      const g = this.graph(),
        next = applyEvents(g, events);
      validateRelations(next);
      for (const [key, e] of Object.entries(next.edges))
        if (g.edges[key] !== e) put(this.db, 'relations', key, e);
    });
  }
}

const mode = process.env.OFFICE_ZOO_PUBLIC_STORE?.trim() || 'json';
const override = process.env.FURBALL_PUBLIC_JSON_DIR?.trim();
if (mode !== 'json' && mode !== 'sqlite') throw new Error('Unknown game archive mode');
if (override) {
  if (mode !== 'json') throw new Error('Choose SQLite or a JSON restore directory, never both');
  readSnapshot(resolve(override));
}
export const gameJsonDir = override ? resolve(override) : DATA_DIR;
export const gameArchive = mode === 'sqlite' ? new GameArchive(DATA_DIR) : null;
