import { mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { join, relative, isAbsolute, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { digestReplay } from '@furball/shared';
import { audit, exportSnapshot, readSnapshot } from './publicSnapshot';
import { rehearseBonds, checkWithdrawal } from './bondDrill';
import { GameArchive, inspectGames, migrateGames } from './publicArchive';

// The CLI never opens the production SQLite connection. Even a failed import
// or a bad rollback affects only a fresh, disposable, private directory.
export function rehearseGames(source: string) {
  const games = readSnapshot(source, true),
    expected = audit(games);
  if (!games.replays.order.length) throw Error('A finished replay is required');
  const parent = realpathSync(tmpdir());
  const path = relative(realpathSync(source), parent);
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw Error('Temporary directory overlaps source');
  const dir = mkdtempSync(join(parent, 'oz-drill-'));
  try {
    const work = exportSnapshot(dir, games, 'rollback');
    const first = migrateGames(work),
      again = migrateGames(work);
    if (
      first.report.signature !== expected.signature ||
      again.inserted !== 0 ||
      again.report.signature !== expected.signature
    )
      throw Error('Import or repeated import mismatch');
    const db = new GameArchive(work);
    try {
      for (const id of games.replays.order) {
        const original = games.replays.byId[id],
          restored = db.replay(id);
        if (
          !restored ||
          !restored.endedAt ||
          restored.winner === 'none' ||
          !restored.rounds ||
          !restored.players.length ||
          !restored.timeline.length ||
          restored.timeline.some(
            (e) =>
              !e ||
              !Number.isInteger(e.round) ||
              e.round < 0 ||
              e.round > restored.rounds ||
              typeof e.type !== 'string',
          )
        )
          throw Error('Cannot replay incomplete archive');
        if (
          JSON.stringify(digestReplay(restored.timeline)) !== JSON.stringify(digestReplay(original.timeline))
        )
          throw Error('Replay digest mismatch');
      }
      // Check that rollback recovers a post-migration write, not just the backup.
      const id = games.replays.order.at(-1)!;
      const last = games.replays.byId[id];
      const copy = { ...last, endedAt: last.endedAt + 1 };
      db.save(copy, games.replays.order.length);
      games.replays.byId[id] = copy;
    } finally {
      db.close();
    }
    const probe = rehearseBonds(work, games);
    const rollback = inspectGames(work, true);
    const restored = readSnapshot(rollback.directory!);
    checkWithdrawal(restored, probe);
    const recovered = audit(restored);
    if (
      rollback.baseline !== expected.signature ||
      recovered.signature !== audit(games).signature ||
      recovered.signature !== rollback.report.signature ||
      recovered.signature === expected.signature
    )
      throw Error('Rollback failed to retain the last write');
    if (audit(readSnapshot(source, true)).signature !== expected.signature)
      throw Error('Source changed during rehearsal');
    // Do not print IDs, transcripts, chip totals, folders or per-user hashes.
    return {
      replays: expected.replays.count,
      relations: expected.relations.count,
      bets: expected.bets.count,
      duplicateInserts: again.inserted,
      restored: true,
      postImportWrite: true,
      relationDelta: true,
      sourceWithdrawal: true,
      unchanged: true,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
