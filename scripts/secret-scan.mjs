#!/usr/bin/env node
/**
 * 密钥扫描(命令行入口)。规则本身在 scripts/lib/secretScan.mjs,这里只管读仓库和 git。
 *
 *   node scripts/secret-scan.mjs              扫所有被 git 跟踪的文件(= 推上去、打进镜像的全部内容)
 *   node scripts/secret-scan.mjs --pre-push   pre-push 钩子用:再加上这次要推的每个提交 ——
 *                                             提交说明 + 新增的每一行。提交后又删掉的密钥也拦得住
 *   node scripts/secret-scan.mjs --history    自查用:扫全部历史的提交说明和新增行(慢)
 *
 * 发现问题退出码 1。输出只有脱敏后的样子(前 4 位 + 长度),绝不打印原值。
 *
 * 本机真实密钥从仓库根目录的 .env / .env.local / .env.*.local / .env.bak.* 读(都在 .gitignore 里);
 * 在 git worktree 里跑时,也会去主 checkout 的根目录找 —— .env 通常只放在那里。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanText, parseEnvSecrets, findRealSecrets, envExampleProblems, describe, isTestPath } from './lib/secretScan.mjs';

const BINARY_EXT = /\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|mp4|mov|webm|mp3|wav|ogg|m4a|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|7z|wasm|glb|gltf|bin|onnx|task|tflite|db|sqlite)$/i;
const MAX_BYTES = 5 * 1024 * 1024;
const ZERO = /^0+$/;

const git = (root, args, opts = {}) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'], ...opts });

/** 放行名单:{ fingerprint, path?, why }[]。指纹是 sha256 前 12 位,名单里不存原值 */
export function loadAllowList(root) {
  const p = path.join(root, 'scripts', 'secret-scan-allow.json');
  if (!fs.existsSync(p)) return [];
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  return Array.isArray(data.allow) ? data.allow : [];
}

/** 被跟踪的文本文件。二进制按扩展名和「含 NUL 字节」两道排除 */
export function trackedTextFiles(root) {
  const out = [];
  for (const rel of git(root, ['ls-files', '-z']).split('\0').filter(Boolean)) {
    if (BINARY_EXT.test(rel)) continue;
    const abs = path.join(root, rel);
    let st;
    try { st = fs.lstatSync(abs); } catch { continue; }
    if (!st.isFile() || st.size > MAX_BYTES) continue;
    const buf = fs.readFileSync(abs);
    if (buf.subarray(0, 8000).includes(0)) continue;
    out.push({ path: rel, text: buf.toString('utf8') });
  }
  return out;
}

/** 本机 .env 类文件所在的目录:仓库根目录;在 worktree 里时再加主 checkout 的根目录 */
export function envDirs(root) {
  const dirs = [root];
  try {
    const common = path.resolve(root, git(root, ['rev-parse', '--git-common-dir']).trim());
    const main = path.dirname(common);
    if (path.basename(common) === '.git' && path.resolve(main) !== path.resolve(root)) dirs.push(main);
  } catch { /* 不是 git 仓库 */ }
  return dirs;
}

/** 本机真实密钥(只在内存里)。每个值带上它来自哪个文件 */
export function localSecrets(root) {
  const out = [];
  const seen = new Set();
  for (const dir of envDirs(root)) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    const exampleFile = path.join(dir, '.env.example');
    const example = fs.existsSync(exampleFile) ? fs.readFileSync(exampleFile, 'utf8') : '';
    for (const name of names) {
      if (!/^\.env($|\.)/.test(name) || /example|sample|template/i.test(name)) continue;
      const file = path.join(dir, name);
      if (!fs.statSync(file).isFile()) continue;
      for (const s of parseEnvSecrets(fs.readFileSync(file, 'utf8'), example)) {
        if (seen.has(s.value)) continue;
        seen.add(s.value);
        out.push({ ...s, source: name });
      }
    }
  }
  return out;
}

/** 扫工作区里被跟踪的文件 */
export function scanTracked(root, { secrets = localSecrets(root), allow = loadAllowList(root) } = {}) {
  const problems = [];
  for (const f of trackedTextFiles(root)) {
    problems.push(...scanText(f.path, f.text, { allow }));
    if (secrets.length) problems.push(...findRealSecrets(f.path, f.text, secrets));
    if (/(^|\/)\.env(\.[\w-]+)*\.example$|(^|\/)[\w.-]*\.env\.example$/.test(f.path)) problems.push(...envExampleProblems(f.path, f.text));
  }
  return problems;
}

/**
 * 扫一段提交:每个提交的说明 + 每个文件新增的行。
 * 新增的行按所在文件的路径套规则(测试文件里的手写假值照样放行),但「本机真实密钥」不看路径,一律报。
 */
export function scanCommits(root, revArgs, { secrets = localSecrets(root), allow = loadAllowList(root) } = {}) {
  const shas = git(root, ['rev-list', ...revArgs]).split('\n').filter(Boolean);
  const problems = [];
  for (const sha of shas) {
    const short = sha.slice(0, 10);
    const msg = git(root, ['log', '-1', '--format=%B', sha]);
    const where = `提交说明 ${short}`;
    problems.push(...scanText(where, msg, { allow }).map((p) => ({ ...p, path: where })));
    if (secrets.length) problems.push(...findRealSecrets(where, msg, secrets));
    const patch = git(root, ['show', '--format=', '--no-color', '--unified=0', '--no-ext-diff', '--diff-filter=AMR', '-m', '--first-parent', sha]);
    let file = '';
    const added = new Map();
    for (const line of patch.split('\n')) {
      if (line.startsWith('+++ ')) { file = line.slice(4).replace(/^b\//, ''); continue; }
      if (line.startsWith('+') && file && !BINARY_EXT.test(file)) {
        if (!added.has(file)) added.set(file, []);
        added.get(file).push(line.slice(1));
      }
    }
    for (const [f, lines] of added) {
      const text = lines.join('\n');
      const label = `${f}(提交 ${short} 新增的行)`;
      problems.push(...scanText(f, text, { allow }).map((p) => ({ ...p, path: label, line: undefined })));
      if (secrets.length) problems.push(...findRealSecrets(label, text, secrets).map((p) => ({ ...p, line: undefined })));
    }
  }
  return { commits: shas.length, problems };
}

/** pre-push 钩子从 stdin 收到的每一行 → 这次要推的提交范围 */
export function outgoingRevArgs(stdinText, remoteName = 'origin') {
  const ranges = [];
  for (const line of String(stdinText).split('\n')) {
    const [localRef, localSha, , remoteSha] = line.trim().split(/\s+/);
    if (!localRef || !localSha || ZERO.test(localSha)) continue; // 删分支:没有新内容
    ranges.push(remoteSha && !ZERO.test(remoteSha) ? [`${remoteSha}..${localSha}`] : [localSha, '--not', `--remotes=${remoteName}`]);
  }
  return ranges;
}

function report(problems, header) {
  if (!problems.length) return 0;
  console.error(`\n✗ ${header}:发现 ${problems.length} 处疑似密钥(已脱敏)`);
  for (const p of problems.slice(0, 60)) console.error(`   · ${describe(p)}`);
  if (problems.length > 60) console.error(`   … 还有 ${problems.length - 60} 处`);
  console.error(
    '\n   真密钥:先删掉、再去控制台吊销重发 —— 推上去过的就当已经泄露。\n' +
      '   测试里的假值:写成一眼能看出是假的(带 test / fake 之类的词和连字符),\n' +
      '   或者把扫描输出里的指纹加进 scripts/secret-scan-allow.json 并写明原因。\n',
  );
  return 1;
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  let s = '';
  for await (const chunk of process.stdin) s += chunk;
  return s;
}

async function main() {
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const args = process.argv.slice(2);
  const secrets = localSecrets(root);
  const allow = loadAllowList(root);
  let code = report(scanTracked(root, { secrets, allow }), '被跟踪的文件');
  if (args.includes('--pre-push')) {
    const remote = args.find((a) => !a.startsWith('--')) || 'origin';
    let commits = 0;
    const problems = [];
    for (const rev of outgoingRevArgs(await readStdin(), remote)) {
      const r = scanCommits(root, rev, { secrets, allow });
      commits += r.commits;
      problems.push(...r.problems);
    }
    code = report(problems, `要推送的 ${commits} 个提交`) || code;
    if (!code) console.log(`[secret-scan] ✓ 被跟踪的文件和要推送的 ${commits} 个提交都没有疑似密钥(本机真实密钥 ${secrets.length} 个参与比对)`);
  } else if (args.includes('--history')) {
    const r = scanCommits(root, ['--all'], { secrets, allow });
    code = report(r.problems, `全部历史的 ${r.commits} 个提交`) || code;
    if (!code) console.log(`[secret-scan] ✓ 全部历史 ${r.commits} 个提交没有疑似密钥`);
  } else if (!code) {
    console.log(`[secret-scan] ✓ 被跟踪的文件没有疑似密钥(本机真实密钥 ${secrets.length} 个参与比对)`);
  }
  process.exit(code);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error('[secret-scan] 运行出错:', e?.message || e);
    process.exit(2);
  });
}

export { isTestPath };
