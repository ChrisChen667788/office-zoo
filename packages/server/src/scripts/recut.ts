import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { prepareCut } from '../review/voiceCut';
import { read } from '../review/recutRead';
const json = (p: string): unknown => JSON.parse(read(p, 192 * 1024).toString('utf8'));
const [command, script, master, permit, takes, dir] = process.argv.slice(2);
const messages: Record<string, string> = {
  'master-changed': '母带已变更，请重建句表。',
  casting: '角色与节目不一致。',
  'line-bounds': '台词编号重复、区间重叠或超出母带。',
  rights: '授权范围不符或已过期。',
  'line-changed': '请核对对白、台词编号、稿件和读音版本。',
  'take-changed': '新录音与核准摘要不符。',
  'take-length': '新录音的采样率、声道或帧数不匹配。',
  'take-silent': '新录音没有声音。',
  'take-identical': '新录音与旧音轨相同。',
  'wav-format': '请用不带附加块的 PCM16 WAV。',
  'wav-size': '请检查音轨长度及 40 MiB 限制。',
};
try {
  if (!(
    (command === 'index' && process.argv.length === 5) ||
    ((command === 'render' || command === 'compare') && process.argv.length === 8)
  ))
    throw Error('args');
  const session = prepareCut(json(script), read(master));
  if (command === 'index') console.log(JSON.stringify(session.index, null, 2));
  else if (command === 'compare') {
    const { clips, report } = session.compare(json(permit), (id) => read(join(takes, id + '.wav')));
    mkdirSync(dir, { mode: 0o700 });
    try {
      const opts = { mode: 0o600, flag: 'wx' };
      const cues = clips.map(({ cue, before, after }, i) => {
        const prefix = String(i + 1).padStart(2, '0');
        const oldFile = prefix + '-original.wav',
          newFile = prefix + '-revision.wav';
        writeFileSync(join(dir, oldFile), before, opts);
        writeFileSync(join(dir, newFile), after, opts);
        return { ...cue, oldFile, newFile };
      });
      const summary = { source: report.source, copy: report.copy, cues };
      writeFileSync(join(dir, 'cues.json'), JSON.stringify(summary, null, 2), opts);
    } catch (e) {
      rmSync(dir, { recursive: true, force: true });
      throw e;
    }
    console.log('已生成 ' + clips.length + ' 组原句与改录对照。请在本机核听前后接缝。');
  } else {
    const { output, report } = session.render(json(permit), (id) => read(join(takes, id + '.wav')));
    mkdirSync(dir, { mode: 0o700 });
    try {
      const opts = { mode: 0o600, flag: 'wx' };
      writeFileSync(join(dir, 'review.wav'), output, opts);
      writeFileSync(join(dir, 'changes.json'), JSON.stringify(report, null, 2), opts);
    } catch (e) {
      // Remove only files created by this command in the brand new directory.
      rmSync(dir, { recursive: true, force: true });
      throw e;
    }
    console.log(
      JSON.stringify({
        changed: report.lines.filter((r) => r.changed).length,
        lines: report.lines.length,
        copy: report.copy,
      }),
    );
  }
} catch (e) {
  const code = e instanceof Error ? e.message : '';
  console.error(
    Object.hasOwn(messages, code) ? messages[code] : '请核对清单、音频和文件权限。输出目录必须是新目录。',
  );
  process.exitCode = 2;
}
