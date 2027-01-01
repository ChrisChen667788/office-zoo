import { actorForms, compareActors } from './actorPair';
import {checkActorDraft} from './actorCheck';
import {
  openSync,
  closeSync,
  fstatSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  constants,
} from 'node:fs';
import { corpus } from './corpus';
import { join } from 'node:path';
import { createBatch, openBatch, form, report, reconcile, type Mark } from './pair';

function read(file: string) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const meta = fstatSync(fd);
    if (!meta.isFile() || meta.size > 65536) throw new Error('Invalid file');
    return JSON.parse(readFileSync(fd, 'utf8')) as unknown;
  } finally {
    closeSync(fd);
  }
}

export function page(info: ReturnType<typeof form> | ReturnType<typeof report>) {
  const art: Record<string, string> = {};
  if ('cases' in info) {
    for (const { art: key } of info.cases)
      art[key] ??=
        'data:image/png;base64,' +
        readFileSync(new URL('../../assets-pack/' + key + '.png', import.meta.url)).toString('base64');
  }
  // Allow cut lookup without writing any lines into the statistics file.
  const clips =
    'rows' in info
      ? Object.fromEntries(
          corpus
            .filter((s) => s.cuts)
            .map((s) => [
              s.id,
              {
                cuts: s.cuts,
                sides: s.candidates.map((c) => c.lines),
              },
            ]),
        )
      : {};
  const safe = JSON.stringify({ info, art, clips }).replaceAll('<', '\\u003c');
  const template = readFileSync(new URL('./panel.html', import.meta.url), 'utf8');
  const tag = /\/\*PAYLOAD\*\/\s*null/;
  if (!tag.test(template)) throw new Error('Missing panel template');
  return template.replace(tag, () => safe);
}
function save(dir: string, entries: Record<string, string>) {
  mkdirSync(dir, { mode: 0o700 }); // Always require a fresh folder. Never purge an existing batch.
  try {
    for (const [name, content] of Object.entries(entries)) {
      writeFileSync(join(dir, name), content, { flag: 'wx', mode: 0o600 });
    }
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}
const json = (x: unknown) => JSON.stringify(x, null, 2) + '\n';
export function review(args: string[]) {
  const [action, dir, first, second, extra, last] = args;
  if (action === 'actor-prepare' && args.length === 3) {
    const { owner, forms } = actorForms(read(dir));
    save(first, { 'owner.json': json(owner), 'A.json': json(forms[0]), 'B.json': json(forms[1]) });
    return '已生成两份空白标注表。分别交给两位评审，主编单独保管 owner.json。';
  }
  if (action === 'actor-pair' && (args.length === 5 || args.length === 6)) {
    const result = compareActors(
      read(dir), read(first), read(second), read(extra), args.length === 6 ? read(last) : undefined,
    );
    return JSON.stringify(result, null, 2);
  }
  if (action === 'actor' && (args.length===2 || args.length===3)) {
    const result=checkActorDraft(read(dir),args.length===3?read(first):undefined);
    return JSON.stringify(result,null,2);
  }
  if (action === 'prepare' && (args.length === 2 || args.length === 3) && /^\d{1,10}$/.test(first ?? '78')) {
    const batch = createBatch(Number(first ?? 78));
    save(dir, {
      'owner.json': json(batch),
      'FIRST.html': page(form(batch, 0)),
      'SECOND.html': page(form(batch, 1)),
    });
    return '已生成独立评审页。每人仅发对应的一份 HTML，保管好 owner.json。';
  }
  if (action === 'demo' && args.length === 2) {
    const batch = createBatch(78, true);
    const left = form(batch, 0),
      right = form(batch, 1);
    function mock(input: typeof left) {
      return {
        ...input.identity,
        votes: input.cases.map(({ cuts }, i): Mark => {
          const sample = { voice: 3, office: 2, risk: 'ok', laugh: cuts ? cuts.at(-2)! : null } as const;
          return {
            sides: [{ ...sample, risk: i === 2 && input.seat === 1 ? 'agency' : 'ok' }, sample],
            pick: i === 0 ? 'A' : i === 1 ? 'tie' : input.seat === 1 ? 'A' : 'B',
          };
        }),
      };
    }
    save(dir, {
      'REVIEW.html': page(left),
      'REVIEW-RESULT.html': page(report(batch, mock(left), mock(right))),
    });
    return '演示使用模拟票，不能合入正式评审。';
  }
  if ((action === 'merge' && args.length === 5) || (action === 'finalize' && args.length === 6 && last)) {
    const batch = openBatch(read(join(dir, 'owner.json')));
    if (batch.demo) throw new Error('Demo only');
    const a = read(first),
      b = read(second);
    const summary = report(batch, a, b, last ? read(extra) : undefined);
    const files: Record<string, string> = { 'summary.html': page(summary), 'stats.json': json(summary) };
    if (summary.disputed && !last) files['THIRD.html'] = page(form(batch, 2, reconcile(batch, a, b)));
    save(last ?? extra, files);
    return summary.status + (files['THIRD.html'] ? '。仅把 THIRD.html 交给第三人。' : '。');
  }
  throw new Error('Usage');
}
