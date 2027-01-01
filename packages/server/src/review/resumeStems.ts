import { join } from 'node:path';
import { lstatSync, mkdirSync, writeFileSync, rmSync, renameSync, readdirSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { read } from './recutRead';
import { planStems, stemLimit } from './stems';
import { digest } from './voiceCut';

export type EditPlan = ReturnType<typeof planStems>;
const write = (name: string, data: string | Buffer) => writeFileSync(name, data, { flag: 'wx', mode: 0o600 });
const retrySize = 4 * 1024 * 1024;
export function checkBundle(plan: EditPlan, dir: string) {
  const files = ['captions.srt', 'manifest.json', ...plan.tracks.map((t) => t.kind + '.wav')];
  if (!lstatSync(dir).isDirectory() || readdirSync(dir).sort().join('/') !== files.sort().join('/'))
    throw Error('contents');
  const info = plan.tracks.map((t, i) => plan.inspect(i, read(join(dir, t.kind + '.wav'), stemLimit)));
  if (read(join(dir, 'captions.srt'), 2 * 1024 * 1024).toString('utf8') !== plan.text)
    throw Error('captions');
  const report = plan.report(info);
  if (
    JSON.stringify(JSON.parse(read(join(dir, 'manifest.json'), 2 * 1024 * 1024).toString('utf8'))) !==
    JSON.stringify(report)
  )
    throw Error('manifest');
  if (plan.expires <= Date.now()) throw Error('rights');
  return report;
}

// Work-in-progress chunks stay in a private, source-bound spool. Never
// publish a checkpoint folder or reuse a chunk without verifying its bytes.
export function resumeStems(
  load: () => EditPlan,
  folder: string,
  spool: string,
  output: string,
  afterPart?: (n: number) => void,
) {
  const plan = load();
  const check = () => {
    if (load().binding !== plan.binding) throw Error('changed');
  };
  if (lstatSync(output, { throwIfNoEntry: false })) {
    const report = checkBundle(plan, output);
    check();
    return { existing: true, binding: report.binding, written: 0, reused: 0 };
  }
  const work = join(spool, 'oz-wav-srt-1-' + plan.binding);
  if (!lstatSync(spool).isDirectory()) throw Error('spool');
  if (!lstatSync(work, { throwIfNoEntry: false })) mkdirSync(work, { mode: 0o700 });
  const stats = lstatSync(work);
  if (!stats.isDirectory() || (stats.mode & 0o077) !== 0) throw Error('spool');
  let written = 0,
    reused = 0;
  const parts: { name: string; sha: string }[][] = [];
  const info = plan.tracks.map((t, i) => {
    const raw = read(join(folder, t.kind + '.wav'), stemLimit);
    const meta = plan.inspect(i, raw);
    const group = [];
    for (let offset = 0; offset < raw.length; offset += retrySize) {
      const piece = raw.subarray(offset, offset + retrySize);
      const sha = digest(piece),
        name = join(work, t.kind + '-' + offset + '-' + sha + '.part');
      const file = lstatSync(name, { throwIfNoEntry: false });
      if (file && !file.isFile()) throw Error('spool');
      if (file && file.size === piece.length && digest(read(name, retrySize)) === sha) reused++;
      else {
        check();
        const staging = join(work, randomUUID() + '.tmp');
        write(staging, piece);
        try {
          renameSync(staging, name);
        } catch (e) {
          unlinkSync(staging);
          throw e;
        }
        written++;
      }
      group.push({ name, sha });
      afterPart?.(written + reused);
    }
    parts.push(group);
    return meta;
  });
  check();
  // Exclusive directory creation prevents two processes from replacing a
  // completed handoff. Absence of manifest.json always means incomplete.
  mkdirSync(output, { mode: 0o700 });
  try {
    for (const [i, group] of parts.entries()) {
      const bytes = Buffer.concat(
        group.map(({ name, sha }) => {
          const piece = read(name, retrySize);
          if (digest(piece) !== sha) throw Error('changed');
          return piece;
        }),
      );
      plan.inspect(i, bytes);
      write(join(output, info[i].file), bytes);
    }
    write(join(output, 'captions.srt'), plan.text);
    check();
    write(join(output, 'manifest.json'), JSON.stringify(plan.report(info), null, 2));
    checkBundle(plan, output);
    check();
  } catch (e) {
    rmSync(output, { recursive: true, force: true });
    throw e;
  }
  return { existing: false, binding: plan.binding, written, reused };
}
