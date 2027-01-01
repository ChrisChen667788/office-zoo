// The CLI operates on the explicit path only. It never starts the game server.
import { resolve } from 'node:path';
const [action, dir, ...rest] = process.argv.slice(2);
async function run() {
  if (!dir || rest.length || !['import', 'verify', 'rollback', 'rehearse'].includes(action))
    throw new Error('Expected import | verify | rollback | rehearse and data directory');
  delete process.env.OFFICE_ZOO_PUBLIC_STORE;
  delete process.env.FURBALL_PUBLIC_JSON_DIR;
  if (action === 'rehearse') {
    try {
      const { rehearseGames } = await import('../services/archiveDrill');
      console.log(JSON.stringify(rehearseGames(resolve(dir)), null, 2));
    } catch {
      throw Error('Rehearsal failed. Check JSON, finished replays, disk space and source stability.');
    }
    return;
  }
  const { migrateGames, inspectGames } = await import('../services/publicArchive');
  const root = resolve(dir);
  const result = action === 'import' ? migrateGames(root) : inspectGames(root, action === 'rollback');
  console.log(JSON.stringify(result, null, 2));
}
run().catch((e) => {
  console.error('Archive operation stopped.', e.message);
  process.exitCode = 1;
});
