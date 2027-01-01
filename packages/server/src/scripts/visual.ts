import { writeFileSync } from 'node:fs';
import { visualDocument } from '../review/visual-build';
const out = process.argv[2];
if (!out?.endsWith('.html') || process.argv.length !== 3)
  throw Error('npm run review:visual -- new-file.html');
writeFileSync(out, visualDocument(), { flag: 'wx', mode: 0o600 });
