import { challenge, followChallenge } from '../review/challenge';
import { read } from '../review/recutRead';
try {
  const files = process.argv.slice(2);
  const follow = files.length === 2 && files[0] === '--follow';
  if (follow) files.shift();
  if (files.length !== 1) throw Error();
  const lines = read(files[0], 512 * 1024)
    .toString('utf8')
    .trim()
    .split(/\r?\n/);
  if (!lines.length || lines.length > 500) throw Error();
  const items = lines.map((raw) => JSON.parse(raw));
  const result = follow ? followChallenge(items) : items.map(challenge);
  for (const row of result) console.log(JSON.stringify(row));
} catch {
  console.error(
    '请提供本地合成题 JSONL，逐条提问仅提供 visible、source 和 question。连续复核见 docs/REVIEW.md。',
  );
  process.exitCode = 2;
}
