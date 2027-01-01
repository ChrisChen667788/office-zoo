import { readFileSync } from 'node:fs';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { read } from '../review/recutRead';
import { timingTrial } from '../review/timing';

const [spec, source, dir] = process.argv.slice(2);
try {
  if (process.argv.length !== 5) throw Error();
  const trial = timingTrial(read(source), JSON.parse(read(spec, 8192).toString('utf8')));
  const { results, ...meta } = trial;
  mkdirSync(dir, { mode: 0o700 });
  try {
    const options = { flag: 'wx', mode: 0o600 };
    const variants = results.map(({ wav, ...result }, i) => {
      const name = ['A', 'B', 'C'][i];
      writeFileSync(join(dir, name + '.wav'), wav, options);
      return { ...result, name };
    });
    const choices = variants.map(({ name, pause }) => ({ name, pause }));
    const html = readFileSync(new URL('../review/timing.html', import.meta.url), 'utf8');
    if (!html.includes('/*DATA*/[]')) throw Error();
    writeFileSync(join(dir, 'index.html'), html.replace('/*DATA*/[]', JSON.stringify(choices)), options);
    writeFileSync(join(dir, 'key.json'), JSON.stringify({ ...meta, variants }, null, 2), options);
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
  console.log('已生成三段对照。盲听时请将 key.json 留在主持端。');
} catch (e) {
  const labels: Record<string, string> = {
    control: '三档中需保留原始停顿，才能比较原版。',
    meter: '请检查本机 FFmpeg 的 ebur128 支持。',
    peak: '存在削波或无法测量的样本。',
    levels: '响度差超过 2 LU。',
    sound: '所选范围含有声音，请缩小到纯静默。',
    source: '源文件已变更，请重新审校。',
    silence: '停顿两侧都需要有声片段。',
    range: '请核对时间范围和三种停顿长度。',
  };
  const key = e instanceof Error ? e.message : '';
  console.error(Object.hasOwn(labels, key) ? labels[key] : '请检查 WAV 和清单格式，输出路径必须是新目录。');
  process.exitCode = 2;
}
