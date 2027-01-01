// Run on the output of a fresh build. Reject stale files in reused output directories.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const [profile = 'default', base = 'packages/client/dist'] = process.argv.slice(2);
assert(['default', 'local', 'reviewed'].includes(profile));
const source = fileURLToPath(new URL('../packages/client/src/first-show/art/', import.meta.url));
const assets = path.resolve(base, 'assets');
const digest = (data) => createHash('sha256').update(data).digest('hex');
const raw = new Map(
  readdirSync(source)
    .filter((f) => /\.(png|mp3|mp4)$/.test(f))
    .map((f) => [digest(readFileSync(path.join(source, f))), f]),
);
const results = new Set();
let size = 0,
  translated = false,
  entry = false;
for (const name of readdirSync(assets)) {
  const data = readFileSync(path.join(assets, name)),
    file = raw.get(digest(data));
  if (file) {
    results.add(file);
    size += data.length;
  }
  if (name.endsWith('.js')) {
    if (data.includes('Every day at six, the first to clock out')) translated = true;
    if (data.includes('选择排练拍')) entry = true;
  }
}
const expected =
  profile === 'default'
    ? []
    : [...raw.values()].filter((f) => profile === 'local' || f !== 'show.mp3');
assert.equal(entry, profile !== 'default');
assert.equal(translated, profile === 'local');
assert.deepEqual([...results].sort(), expected.sort());
console.log(
  JSON.stringify({
    profile,
    matched: results.size,
    bytes: size,
    voice: results.has('show.mp3'),
    translated,
    entry,
  }),
);
