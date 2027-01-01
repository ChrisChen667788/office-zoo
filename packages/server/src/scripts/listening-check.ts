import { openSync, readFileSync, constants, closeSync, fstatSync } from 'node:fs';
import { inspectListening } from '../review/listening-check';
function input(path: string) {
  if (!path.endsWith('.json')) throw Error();
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 16384 || !stat.size) throw Error();
    return JSON.parse(readFileSync(fd, 'utf8')) as unknown;
  } finally {
    closeSync(fd);
  }
}
try {
  const paths = process.argv.slice(2);
  if (paths.length > 24) throw Error();
  const review = inspectListening(paths.map(input));
  console.log(JSON.stringify(review, null, 2));
  if (review.status === 'incomplete') process.exitCode = 1;
} catch {
  console.error(
    '未生成统计。请核对 1–24 份本地 JSON 的格式、顺序、场次重复和时长。自动化记录禁止导入。',
  );
  process.exitCode = 2;
}
