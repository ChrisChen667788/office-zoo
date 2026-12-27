/** Only the three game archives belong here. No wildcard reads of the data directory. */
import { createHash } from 'node:crypto';
import { readFileSync, lstatSync, writeFileSync, mkdtempSync, renameSync, rmSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { WinCondition, type ReplayRecord, type RelationGraph, type BetRun } from '@furball/shared';

export interface GameSnapshot {
  replays: { byId: Record<string, ReplayRecord>; order: string[] };
  bets: { byUser: Record<string, BetRun> };
  relations: RelationGraph;
}
const files = { replays: 'replays.json', bets: 'betting_runs.json', relations: 'relations.json' } as const;
function object(x: unknown): boolean {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}
function validId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.trim().length > 0 &&
    !Object.hasOwn(Object.prototype, id) &&
    !id.includes(String.fromCharCode(0))
  );
}
function natural(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}
function requireShape(ok: unknown, where: string): asserts ok {
  if (!ok) throw new Error('Invalid game archive: ' + where);
}

export function validateBet(b: BetRun, id: string) {
  requireShape(
    object(b) &&
      validId(id) &&
      id === b.userId &&
      [b.ts, b.chips, b.bestWin, b.settled, b.hits, b.lifetimeWon].every(natural) &&
      b.hits <= b.settled,
    'bet',
  );
}
export function validateReplay(r: ReplayRecord, id: string) {
  requireShape(
    object(r) &&
      validId(id) &&
      id === r.gameId &&
      natural(r.endedAt) &&
      natural(r.rounds) &&
      Object.values(WinCondition).includes(r.winner) &&
      Array.isArray(r.players) &&
      Array.isArray(r.timeline),
    'replay',
  );
}
export function validateRelations(g: RelationGraph) {
  requireShape(object(g) && object(g.edges), 'relations');
  for (const [key, e] of Object.entries(g.edges)) {
    requireShape(
      object(e) &&
        validId(e.holderId) &&
        validId(e.aboutId) &&
        e.holderId !== e.aboutId &&
        key === e.holderId + '->' + e.aboutId &&
        validId(e.lastGameId) &&
        natural(e.lastTs) &&
        natural(e.count) &&
        e.count > 0 &&
        Number.isInteger(e.score) &&
        Math.abs(e.score) <= 100 &&
        ['backstab', 'voted_out', 'framed', 'defended', 'saved', 'allied_win'].includes(e.lastKind) &&
        (e.lastRound === undefined || natural(e.lastRound)) &&
        (e.lastDelta === undefined || Number.isInteger(e.lastDelta)),
      'relationship',
    );
  }
}
const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
function summarize<T>(rows: Record<string, T>) {
  const ids = Object.keys(rows).sort();
  return { count: ids.length, ids: digest(ids), content: digest(ids.map((id) => [id, rows[id]])) };
}
export function audit(s: GameSnapshot) {
  requireShape(object(s.replays) && object(s.replays.byId) && Array.isArray(s.replays.order), 'replays');
  const { order, byId } = s.replays;
  requireShape(
    new Set(order).size === order.length &&
      order.length === Object.keys(byId).length &&
      order.every((id) => validId(id) && Object.hasOwn(byId, id)),
    'replay order',
  );
  for (const id of order) validateReplay(byId[id], id);
  requireShape(object(s.bets) && object(s.bets.byUser), 'bets');
  let chips = 0;
  for (const [id, b] of Object.entries(s.bets.byUser)) {
    validateBet(b, id);
    chips += b.chips;
  }
  requireShape(natural(chips), 'chip total');
  validateRelations(s.relations);
  const counts = {
    replays: { ...summarize(byId), order: digest(order) },
    bets: { ...summarize(s.bets.byUser), chips },
    relations: summarize(s.relations.edges),
  };
  return { ...counts, signature: digest(counts) };
}

export function readSnapshot(root: string, allowMissing = false): GameSnapshot {
  if (!lstatSync(root).isDirectory()) throw new Error('Expected data directory');
  const s: GameSnapshot = {
    replays: { byId: {}, order: [] },
    bets: { byUser: {} },
    relations: { edges: {} },
  };
  let found = 0;
  for (const key of Object.keys(files) as (keyof GameSnapshot)[]) {
    const name = files[key],
      file = join(root, name);
    try {
      if (!lstatSync(file).isFile()) throw new Error('Expected regular file: ' + name);
      const parsed = JSON.parse(readFileSync(file, 'utf8'));
      requireShape(
        object(parsed) && Object.keys(parsed).sort().join() === Object.keys(s[key]).sort().join(),
        name,
      );
      s[key] = parsed;
      found++;
    } catch (e) {
      if (allowMissing && (e as NodeJS.ErrnoException).code === 'ENOENT') continue;
      if (e instanceof SyntaxError) throw new Error('Invalid JSON: ' + name);
      throw e;
    }
  }
  if (!found) throw new Error('No game JSON files in directory');
  audit(s);
  return s;
}

// Publish all three files together. A running JSON writer may change a previous rollback
// directory, so always create a fresh path rather than reusing/overwriting one.
export function exportSnapshot(root: string, s: GameSnapshot, kind: 'before' | 'rollback') {
  const report = audit(s);
  const temp = mkdtempSync(join(root, '.archive-stage-'));
  const dest = join(root, kind + '-' + report.signature.slice(0, 12) + '-' + temp.slice(-6));
  try {
    for (const key of Object.keys(files) as (keyof GameSnapshot)[]) {
      const file = join(temp, files[key]);
      writeFileSync(file, JSON.stringify(s[key]), { flag: 'wx', mode: 0o600, flush: true });
      if (kind === 'before') chmodSync(file, 0o400);
    }
    if (audit(readSnapshot(temp)).signature !== report.signature)
      throw new Error('Export verification failed');
    renameSync(temp, dest);
    return dest;
  } catch (e) {
    rmSync(temp, { recursive: true, force: true });
    throw e;
  }
}
