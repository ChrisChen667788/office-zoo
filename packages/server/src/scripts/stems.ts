import { join } from 'node:path';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { planStems, stemLimit } from '../review/stems';
import { read } from '../review/recutRead';

const [sheet, permit, folder, output, extra] = process.argv.slice(2);
const write = (name: string, data: Buffer | string) =>
  writeFileSync(join(output, name), data, { flag: 'wx', mode: 0o600 });
try {
  if (!output || extra !== undefined) throw Error('usage');
  const load = () => planStems(read(sheet, 2 * 1024 * 1024), JSON.parse(read(permit, 8192).toString('utf8')));
  const plan = load();
  mkdirSync(output, { mode: 0o700 });
  try {
    const info = plan.tracks.map(({ kind }, index) => {
      const data = read(join(folder, kind + '.wav'), stemLimit);
      const meta = plan.inspect(index, data);
      write(meta.file, data);
      if (meta.empty.length) console.error(meta.kind + ' 空声道 ' + meta.empty.join(','));
      return meta;
    });
    if (load().binding !== plan.binding) throw Error('rights');
    write('captions.srt', plan.text);
    write('manifest.json', JSON.stringify(plan.report(info), null, 2));
    console.log('本地审阅包已就绪。WAV 与 SRT 共用零点。');
  } catch (e) {
    rmSync(output, { recursive: true, force: true });
    throw e;
  }
} catch (e) {
  const messages: Record<string, string> = {
    cue: '请检查字幕次序、重叠和片尾。',
    rights: '请复核许可期限和台本摘要。',
    audio: '音轨已变更，请重新核验。',
    track: '音轨重复、缺对白或未获许可。',
    duration: '轨长与时间线不一致。',
    usage: '用法 stems.ts 台本.json 独立许可.json 分轨目录 新目录',
  };
  const reason = e instanceof Error ? e.message : '';
  console.error(
    Object.hasOwn(messages, reason) ? messages[reason] : '核对台本、独立许可、16 位 PCM 分轨与新目录。',
  );
  process.exitCode = 2;
}
