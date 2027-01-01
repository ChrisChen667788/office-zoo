import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { read } from '../review/recutRead';
import { story } from '../../../client/src/first-show/story';
import { auditRide } from '../../../client/src/first-show/rideAudit';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const word = z.string().max(1024);
const sheet = z.record(
  id,
  z
    .object({
      name: word,
      beat: word,
      direction: word,
      line: z.number().int().min(0).max(9999),
      choices: z.array(z.tuple([word, id])).max(16),
    })
    .strict(),
);

try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--template') console.log(JSON.stringify(story, null, 2));
  else {
    if (args.length > 1) throw Error();
    const source = args.length ? JSON.parse(read(args[0], 256 * 1024).toString('utf8')) : story;
    const scenes = sheet.parse(source);
    const takes = new Set<number>();
    // Never follow any path from a submitted script.
    for (let n = 0; n <= 16; n++) {
      try {
        const url = new URL(
          '../../../client/src/first-show/art/zhou-' + n + '.mp3',
          import.meta.url,
        );
        const bytes = read(fileURLToPath(url), 4 * 1024 * 1024);
        if (
          bytes.length >= 128 &&
          (bytes.subarray(0, 3).toString('ascii') === 'ID3' ||
            (bytes[0] === 255 && (bytes[1] & 224) === 224))
        )
          takes.add(n);
      } catch {
        /* explain missing takes at their first point of use */
      }
    }
    const result = auditRide(scenes, takes);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  }
} catch {
  console.error('无法检查。请用 --template 导出示例，核对场次编号、选项、台词序号和文件大小。');
  process.exitCode = 2;
}
