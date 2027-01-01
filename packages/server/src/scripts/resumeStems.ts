import { planStems } from '../review/stems';
import { read } from '../review/recutRead';
import { resumeStems, checkBundle } from '../review/resumeStems';
const [cmd, spec, grant, out, folder, cache, extra] = process.argv.slice(2);
try {
  const load = () => planStems(read(spec, 2 * 1024 * 1024), JSON.parse(read(grant, 8192).toString('utf8')));
  if (cmd === 'check' && out && !folder) {
    const report = checkBundle(load(), out);
    console.log(
      JSON.stringify({
        format: report.format,
        verified: report.tracks.map((t) => t.file),
        binding: report.binding,
      }),
    );
  } else if (cmd === 'resume' && cache && !extra) {
    console.log(JSON.stringify(resumeStems(load, folder, cache, out)));
  } else throw Error('usage');
} catch {
  console.error('未交付。请核对许可、清单、音轨、缓存或目标目录。保留已有目录，半成品请改用新的输出路径。');
  process.exitCode = 2;
}
