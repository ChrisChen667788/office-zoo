/**
 * 密钥扫描门禁(scripts/secret-scan.mjs + scripts/lib/secretScan.mjs)。
 *
 * 起因:2026-04 有 4 把真实 API key 随 PRD.md 和一处写死的兜底值被提交,当天强推覆盖掉了,
 * 但被覆盖的提交在 GitHub 上仍能按哈希取到;另有一个 token 写进了一条提交说明。
 * 2026-12 的复查才发现 —— 强推删不掉已经推上去的东西,所以要在推上去之前拦住。
 *
 * 这份测试管四件事:
 *   1. 规则本身:每条负面用例只放一个缺陷;造出来的「真 key」在运行时生成,这份文件里没有任何像密钥的字面量;
 *   2. 仓库现在是干净的(CI 也跑);本机有 .env 时,再拿真实值逐字比对;
 *   3. .env 各种变体都被 .gitignore / .dockerignore 挡住;
 *   4. pre-push 钩子真的会拦:在临时仓库里真跑 git push。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  scanText, findPatterns, parseEnvSecrets, findRealSecrets, envExampleProblems, describe as describeProblem,
  mask, fingerprint, isPlaceholder, isTestPath, looksHandWrittenFake, hasSequentialRun,
} from '../lib/secretScan.mjs';
import { scanTracked, localSecrets, loadAllowList, outgoingRevArgs, scanCommits } from '../secret-scan.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

/** 确定性的「随机」串:没有递增连串、没有标记词 —— 长得像真 key,但每次跑都一样 */
function realistic(len: number, seed: number, alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'): string {
  let x = Math.imul(seed, 2654435761) >>> 0;
  let s = '';
  while (s.length < len) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    const c = alphabet[(x >>> 16) % alphabet.length];
    const prev = s.charCodeAt(s.length - 1);
    if (s && Math.abs(c.toLowerCase().charCodeAt(0) - String.fromCharCode(prev).toLowerCase().charCodeAt(0)) === 1) continue;
    s += c;
  }
  return s;
}
const SK = 'sk' + '-' + realistic(48, 1);
const BARE = realistic(40, 2);
const hex = (n: number, seed: number) => realistic(n, seed, '0123456789abcdef');

describe('造出来的样本本身是对的(否则下面的测试测不到东西)', () => {
  it('「真 key」样本:没有递增连串、不算占位、不算手写假值', () => {
    for (const t of [SK, BARE]) {
      expect(hasSequentialRun(t)).toBe(false);
      expect(isPlaceholder(t)).toBe(false);
      expect(looksHandWrittenFake(t)).toBe(false);
    }
  });
});

describe('通用格式:各家密钥的形状', () => {
  const cases: Array<[string, string]> = [
    ['sk-key', `const k = "${SK}";`],
    ['jwt', `token: ${'eyJ' + realistic(20, 3)}.${'eyJ' + realistic(30, 4)}.${realistic(40, 5)}`],
    ['github-token', `GH=${'ghp' + '_' + realistic(36, 6, 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789')}`],
    ['aws-access-key', `aws ${'AKIA' + realistic(16, 7, 'ABCDEFGHJKMNPQRSTUVWXYZ234567')}`],
    ['google-api-key', `key=${'AIza' + realistic(35, 8)}`],
    ['modelscope-token', `ms token ${'ms' + '-' + [hex(8, 9), hex(4, 10), hex(4, 11), hex(4, 12), hex(12, 13)].join('-')}`],
    ['private-key', '-----BEGIN ' + 'PRIVATE KEY-----\nMIIE...\n'],
  ];
  it.each(cases)('认得 %s', (rule, text) => {
    const found = scanText('src/config.ts', text);
    expect(found.map((f) => f.rule)).toContain(rule);
  });

  it('`kms-<uuid>` 这类回执编号不是 ModelScope 令牌', () => {
    const id = 'k' + 'ms' + '-' + [hex(8, 9), hex(4, 10), hex(4, 11), hex(4, 12), hex(12, 13)].join('-');
    expect(scanText('docs/receipt.md', `receipt ${id}`)).toEqual([]);
  });

  it('2026-04 的泄露形态之一:文档里写 `XXX_API_KEY=真值`(不带任何厂商前缀也认)', () => {
    const found = scanText('PRD.md', `## 配置\n\nVEO_API_KEY=${BARE}\n`);
    expect(found).toHaveLength(1);
    expect(found[0].rule).toBe('env-assignment');
    expect(found[0].name).toBe('VEO_API_KEY');
    expect(found[0].line).toBe(3);
  });

  it('2026-04 的泄露形态之二:代码里写死的兜底值 `process.env.X_API_KEY || "真值"`', () => {
    const found = scanText('packages/server/src/services/imageGen.ts', `const KEY = process.env.QINGYUN_API_KEY || '${BARE}';`);
    expect(found.map((f) => f.rule)).toContain('hardcoded-fallback');
  });

  it('`KEY=`(空值)后面紧跟下一行时,不把下一行当成它的值', () => {
    expect(scanText('.env.example', 'OPENAI_API_KEY=\nOPENAI_BASE_URL=https://api.example.org/v1\n')).toEqual([]);
    expect(scanText('docs/a.md', 'SOME_TOKEN=\nANOTHER_VARIABLE_NAME_X=1\n')).toEqual([]);
  });

  it('写死的兜底值是变量名、路径或「不需要」之类的说明:不报', () => {
    expect(scanText('src/a.ts', 'const env = target?.apiKeyEnv || "LOCAL_OPENAI_COMPAT_API_KEY";')).toEqual([]);
    expect(scanText('src/a.ts', 'const k = process.env.LOCAL_KEY ?? "not-required-for-local-gateway";')).toEqual([]);
    expect(scanText('docs/plan.md', 'TRUST_PUBLIC_KEY_PATH=/secure/trust/v220.pem')).toEqual([]);
  });

  it('代码文件里的 `X_API_KEY=` 不按文档规则看(右边常是表达式,误报多)', () => {
    expect(findPatterns('src/a.ts', `OPENAI_API_KEY=${BARE}`).map((h) => h.rule)).not.toContain('env-assignment');
  });
});

describe('不该报的', () => {
  it.each([
    'your_openai_compatible_key_here', 'please_set_a_random_string_here_at_least_16_chars',
    'sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxx', '${OPENAI_API_KEY}', '<your-key>', 'sk-************************',
  ])('占位值:%s', (v) => {
    expect(isPlaceholder(v)).toBe(true);
    expect(scanText('docs/setup.md', `OPENAI_API_KEY=${v}`)).toEqual([]);
  });

  it('测试文件里手写的假值(带标记词和连字符,或者 abcdef / 0123456 这样的递增连串)', () => {
    const fake1 = 'sk' + '-' + 'test-visitor-key-0000';
    const fake2 = 'sk' + '-' + 'proj-' + 'abcdefghijklmnop';
    expect(scanText('packages/server/src/__tests__/byok.test.ts', `a('${fake1}'); b('${fake2}')`)).toEqual([]);
  });

  it('…但同一个手写假值放在业务代码里照样报(放行只对测试文件)', () => {
    const fake = 'sk' + '-' + 'test-visitor-key-0000';
    expect(scanText('packages/server/src/services/llm.ts', `const k = '${fake}';`)).toHaveLength(1);
  });

  it('测试文件里一个长得像真 key 的串照样报(测试目录不是整体豁免)', () => {
    expect(scanText('packages/server/src/__tests__/x.test.ts', `const k = '${SK}';`)).toHaveLength(1);
  });

  it('随机串里碰巧带一个标记词(比如 key)、但没有分隔符:不算手写假值', () => {
    const t = realistic(20, 21) + 'key' + realistic(20, 22);
    expect(looksHandWrittenFake('sk-' + t)).toBe(false);
  });
});

describe('放行名单', () => {
  const text = `const k = '${SK}';`;
  const fp = fingerprint(SK);
  it('按指纹放行,只在写明的那个文件里生效', () => {
    const allow = [{ fingerprint: fp, path: 'a.ts', why: '测试' }];
    expect(scanText('a.ts', text, { allow })).toEqual([]);
    expect(scanText('b.ts', text, { allow })).toHaveLength(1);
  });

  it('仓库里的名单:每条都有原因、指纹格式对、文件还在、而且还用得着(过期的条目要删)', () => {
    const allow = loadAllowList(ROOT);
    for (const a of allow) {
      expect(a.why?.length, `${a.fingerprint} 没写原因`).toBeGreaterThan(10);
      expect(a.fingerprint).toMatch(/^[0-9a-f]{12}$/);
      expect(a.path, `${a.fingerprint} 要写明文件`).toBeTruthy();
      const file = path.join(ROOT, a.path!);
      expect(fs.existsSync(file), `${a.path} 不存在`).toBe(true);
      const hits = scanText(a.path!, fs.readFileSync(file, 'utf8'));
      expect(hits.some((h) => h.fingerprint === a.fingerprint), `${a.path} 里已经没有指纹 ${a.fingerprint} 了,这条放行可以删`).toBe(true);
    }
  });
});

describe('脱敏:任何输出里都不带原值', () => {
  it('mask 只留前 4 位和长度', () => {
    expect(mask(SK)).toBe(`${SK.slice(0, 4)}…(len ${SK.length})`);
    expect(mask(SK)).not.toContain(SK.slice(4, 12));
  });

  it('每种发现转成给人看的话之后,都不含原值', () => {
    const probs = [
      ...scanText('src/a.ts', `const k = "${SK}";`),
      ...scanText('PRD.md', `VEO_API_KEY=${BARE}`),
      ...findRealSecrets('src/b.ts', `x ${BARE} y`, [{ name: 'OPENAI_API_KEY', value: BARE, source: '.env' }]),
      ...envExampleProblems('.env.example', `OPENAI_API_KEY=${BARE}`),
    ];
    expect(probs.length).toBe(4);
    for (const p of probs) {
      const line = describeProblem(p) + JSON.stringify(p);
      expect(line).not.toContain(BARE);
      expect(line).not.toContain(SK);
    }
  });
});

describe('本机 .env 的真实值', () => {
  it('只取像密钥的:跳过注释、占位、短值、网址,以及和 .env.example 同名同值的', () => {
    const example = `MAKER_TOKEN=please_set_a_random_string_here_at_least_16_chars\nSHARED_TOKEN=${realistic(24, 31)}`;
    const env = [
      '# OPENAI_API_KEY=' + BARE,
      'OPENAI_API_KEY=' + BARE,
      'MINIMAX_API_KEY="' + SK + '"',
      'MAKER_TOKEN=please_set_a_random_string_here_at_least_16_chars',
      'SHARED_TOKEN=' + realistic(24, 31),
      'SHORT_TOKEN=abc123',
      'OPENAI_BASE_URL=https://api.example.com/v1',
      'PORT=3100',
    ].join('\n');
    expect(parseEnvSecrets(env, example).map((s) => s.name)).toEqual(['OPENAI_API_KEY', 'MINIMAX_API_KEY']);
  });

  it('逐字比对:出现在哪个文件、第几行', () => {
    const r = findRealSecrets('notes.md', `a\nb ${BARE}\n`, [{ name: 'X_API_KEY', value: BARE, source: '.env' }]);
    expect(r).toEqual([expect.objectContaining({ rule: 'real-secret', path: 'notes.md', line: 2, name: 'X_API_KEY' })]);
  });

  it('示例文件:密钥类变量只许空着或写占位', () => {
    expect(envExampleProblems('.env.example', 'OPENAI_API_KEY=\nMAKER_TOKEN=please_set_a_random_string_here\nPORT=3100')).toEqual([]);
    expect(envExampleProblems('.env.example', `# QINGYUN_API_KEY=${BARE}`)).toHaveLength(1);
  });
});

describe('pre-push 收到的引用 → 要扫的提交范围', () => {
  const Z = '0'.repeat(40), A = 'a'.repeat(40), B = 'b'.repeat(40);
  it('新分支:本地新提交里远端没有的部分;更新:旧到新;删分支:不扫', () => {
    expect(outgoingRevArgs(`refs/heads/x ${A} refs/heads/x ${Z}`)).toEqual([[A, '--not', '--remotes=origin']]);
    expect(outgoingRevArgs(`refs/heads/main ${A} refs/heads/main ${B}`)).toEqual([[`${B}..${A}`]]);
    expect(outgoingRevArgs(`(delete) ${Z} refs/heads/x ${B}`)).toEqual([]);
  });
});

describe('整仓扫描真的接上了各条规则(临时仓库)', () => {
  it('示例文件里注释掉的一行写了真值:也报(人会把它取消注释)', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'oz-scan-tracked-'));
    try {
      execFileSync('git', ['init', '-q', d]);
      fs.writeFileSync(path.join(d, '.env.example'), `OPENAI_API_KEY=your_key_here\n# QINGYUN_API_KEY=${BARE}\n`);
      execFileSync('git', ['-C', d, 'add', '-A']);
      const probs = scanTracked(d, { secrets: [], allow: [] });
      expect(probs.map((p) => `${p.rule} ${p.path}:${p.line}`)).toEqual(['env-example-not-placeholder .env.example:2']);
    } finally {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });
});

describe('仓库现在是干净的', () => {
  it('被 git 跟踪的全部文件:没有疑似密钥(本机有 .env 时也拿真实值比对)', () => {
    const problems = scanTracked(ROOT);
    expect(problems.map(describeProblem)).toEqual([]);
  });

  const secrets = localSecrets(ROOT);
  it.skipIf(secrets.length === 0)('还没推上去的提交(提交说明 + 新增的行)里也没有本机的真实密钥', () => {
    let hasUpstream = true;
    try { execFileSync('git', ['-C', ROOT, 'rev-parse', '--verify', '-q', 'origin/main'], { stdio: 'ignore' }); } catch { hasUpstream = false; }
    if (!hasUpstream) return expect(hasUpstream).toBe(false);
    const r = scanCommits(ROOT, ['HEAD', '--not', '--remotes=origin'], { secrets });
    expect(r.problems.filter((p) => p.rule === 'real-secret').map(describeProblem)).toEqual([]);
  });
});

describe('.env 的各种变体都不会被提交、不会进镜像', () => {
  const ignored = (p: string) => {
    try { execFileSync('git', ['-C', ROOT, 'check-ignore', '-q', '--no-index', p], { stdio: 'ignore' }); return true; } catch { return false; }
  };
  it.each(['.env', '.env.local', '.env.production', '.env.staging', '.env.bak.1778423669', 'packages/server/.env', 'packages/server/.env.local'])(
    '%s 被 .gitignore 挡住', (p) => { expect(ignored(p)).toBe(true); },
  );
  it('.env.example 不被挡(它要提交)', () => { expect(ignored('.env.example')).toBe(false); });

  it('被跟踪的文件里没有 .env 本体(只有示例)', () => {
    const tracked = execFileSync('git', ['-C', ROOT, 'ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
    expect(tracked.filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/example/i.test(f))).toEqual([]);
  });

  it('.dockerignore 挡住 .env 和 .env.*', () => {
    const lines = fs.readFileSync(path.join(ROOT, '.dockerignore'), 'utf8').split('\n').map((l) => l.trim());
    expect(lines).toContain('.env');
    expect(lines).toContain('.env.*');
  });
});

describe('pre-push 钩子真的会拦(临时仓库里真跑 git push)', () => {
  let dir = '';
  const run = (args: string[], opts: { cwd?: string } = {}) =>
    execFileSync('git', args, { cwd: opts.cwd ?? path.join(dir, 'work'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const push = () => {
    try { run(['push', 'origin', 'HEAD:main']); return { ok: true, err: '' }; } catch (e: unknown) {
      const err = e as { stderr?: string };
      return { ok: false, err: String(err.stderr ?? '') };
    }
  };
  const remoteHead = () => { try { return run(['rev-parse', 'main'], { cwd: path.join(dir, 'origin.git') }).trim(); } catch { return ''; } };

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oz-secret-scan-'));
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(dir, 'origin.git')]);
    const w = path.join(dir, 'work');
    execFileSync('git', ['init', '-q', '-b', 'main', w]);
    for (const f of ['scripts/secret-scan.mjs', 'scripts/lib/secretScan.mjs', 'scripts/git-hooks/pre-push', '.gitignore']) {
      fs.mkdirSync(path.dirname(path.join(w, f)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, f), path.join(w, f));
    }
    fs.copyFileSync(path.join(ROOT, 'scripts/git-hooks/pre-push'), path.join(w, '.git/hooks/pre-push'));
    fs.chmodSync(path.join(w, '.git/hooks/pre-push'), 0o755);
    fs.writeFileSync(path.join(w, '.env'), `DEMO_API_KEY=${BARE}\n`); // 本机真实密钥(被 .gitignore 挡住)
    run(['config', 'user.email', 't@example.com']); run(['config', 'user.name', 't']);
    run(['remote', 'add', 'origin', path.join(dir, 'origin.git')]);
    fs.writeFileSync(path.join(w, 'README.md'), '# demo\n');
    run(['add', '-A']); run(['commit', '-q', '-m', 'init']);
  });
  afterAll(() => { if (dir) fs.rmSync(dir, { recursive: true, force: true }); });

  it('干净的提交:推得上去', () => {
    const r = push();
    expect(r.err).toBe('');
    expect(r.ok).toBe(true);
    expect(remoteHead()).toBe(run(['rev-parse', 'HEAD']).trim());
  });

  it('把本机 .env 里的真实值写进文件:推送被拒,远端不动,报错里不带原值', () => {
    const before = remoteHead();
    // 不用 PRD.md 这个名字:仓库 .gitignore 在 2026-04 之后已经挡住了它
    fs.writeFileSync(path.join(dir, 'work', 'plan.md'), `配置:${BARE}\n`);
    run(['add', '-A']); run(['commit', '-q', '-m', 'add plan']);
    const r = push();
    expect(r.ok).toBe(false);
    expect(r.err).toContain('DEMO_API_KEY');
    expect(r.err).not.toContain(BARE);
    expect(remoteHead()).toBe(before);
  });

  it('提交之后又删掉(2026-04 的情形):删掉的那个提交还在要推的范围里,照样拒', () => {
    const before = remoteHead();
    fs.rmSync(path.join(dir, 'work', 'plan.md'));
    run(['add', '-A']); run(['commit', '-q', '-m', 'remove plan']);
    const r = push();
    expect(r.ok).toBe(false);
    expect(r.err).toContain('新增的行');
    expect(remoteHead()).toBe(before);
  });

  it('提交说明里带真实值:也拒', () => {
    run(['reset', '-q', '--hard', 'origin/main']);
    fs.writeFileSync(path.join(dir, 'work', 'notes.md'), 'ok\n');
    run(['add', '-A']); run(['commit', '-q', '-m', `deploy: token is ${BARE}`]);
    const before = remoteHead();
    const r = push();
    expect(r.ok).toBe(false);
    expect(r.err).toContain('提交说明');
    expect(r.err).not.toContain(BARE);
    expect(remoteHead()).toBe(before);
  });
});
