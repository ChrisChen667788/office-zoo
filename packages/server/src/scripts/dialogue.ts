import { read } from '../review/recutRead';
import { newSheet, verifySheet } from '../review/dialogueSheet';

// Always emit a new object on stdout. Never overwrite a submitted draft.
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--template') console.log(JSON.stringify(newSheet(), null, 2));
  else {
    if (args.length !== 2 || args[0] !== '--check') throw Error();
    const result = verifySheet(JSON.parse(read(args[1], 1024 * 1024).toString('utf8')));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 1;
  }
} catch {
  console.error('请提供 --template 或 --check 加本地稿件路径。文件须为不超过 1 MiB 的常规 JSON 文件。');
  process.exitCode = 2;
}
