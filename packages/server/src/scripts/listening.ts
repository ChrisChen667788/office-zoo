import { writeFileSync } from 'node:fs';
import { listeningPage } from '../review/listening-build';
const output = process.argv[2];
if (!output?.endsWith('.html') || process.argv.length !== 3)
  throw Error('npm run review:listen -- fresh.html');
writeFileSync(output, listeningPage(), { flag: 'wx', mode: 0o600 });
