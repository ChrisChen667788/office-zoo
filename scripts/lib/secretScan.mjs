/**
 * secretScan — 密钥扫描的纯逻辑:不读盘、不调 git。scripts/secret-scan.mjs(读仓库、当命令行用)
 * 和 scripts/__tests__/secretScan.test.ts 共用这一份。
 *
 * 为什么要有它:2026-04 有 4 把真实 API key 随 PRD.md 和一处写死的兜底值被提交进这个仓库,
 * 当天强推覆盖掉了,但被覆盖的提交在 GitHub 上仍能按哈希取到;另有一个 token 写进了提交说明。
 * 2026-12 的复查才发现。强推删不掉已经推上去的东西,所以要在**推上去之前**拦住。
 *
 * 两类规则:
 *   1. 「你自己的」:调用方把本机 .env 里的真实值传进来,逐字比对 —— 不靠前缀名单,新厂商的格式也拦得住;
 *   2. 通用格式:各家密钥的固定形状(sk-、JWT、ghp_、AKIA、私钥头 …),外加「KEY=一长串」这种写法。
 *
 * 所有对外输出只带脱敏后的样子(前 4 位 + 长度),绝不带原值 —— 否则这道检查自己就成了泄露源。
 */
import { createHash } from 'node:crypto';

/** 脱敏:只留前几位和长度 */
export const mask = (s) => {
  const t = String(s);
  return t.length <= 8 ? `${t.slice(0, 2)}…(len ${t.length})` : `${t.slice(0, 4)}…(len ${t.length})`;
};

/** 放行名单用的指纹:sha256 前 12 位。名单里存指纹,不存原值 */
export const fingerprint = (s) => createHash('sha256').update(String(s)).digest('hex').slice(0, 12);

const SECRET_NAME = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL)/i;
const PLACEHOLDER = /(x{4,}|your[_-]|example|placeholder|change[_-]?me|please[_-]|dummy|redacted|<[^>]*>|\.{3}|\*{3,}|\$\{|\$\(|not[-_ ]?(?:set|configured|provided|required|persisted|real|used)|填|你的)/i;
/** 变量名、路径之类的「值」:不是密钥本身(`apiKeyEnv || "LOCAL_API_KEY"`、`..._KEY_PATH=/secure/x.pem`) */
const NAME_LIKE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const NOT_A_SECRET_NAME = /_(?:PATH|FILE|DIR|URL|URI|ENV|HOST)$/;

/** 占位值:空的、带占位词的、几乎全是同一个字符的 */
export function isPlaceholder(value) {
  const s = String(value).trim();
  if (!s) return true;
  if (PLACEHOLDER.test(s)) return true;
  if (NAME_LIKE.test(s) || /^(?:\/|\.\/|~\/)/.test(s)) return true;
  return new Set(s.replace(/^sk-/i, '')).size < 6;
}

/** 测试文件(夹具里的假密钥在这里按更宽的规则看) */
export function isTestPath(p) {
  return /(^|\/)__tests__\//.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p) || /(^|\/)(tests?|e2e)\//.test(p) || /(^|\/)test_[^/]*\.py$/.test(p);
}

const FAKE_MARKER = /test|fake|dummy|example|sample|placeholder|fixture|mock|leak|never|byok|visitor|user|secret|invalid|wrong|aaaa|xxxx|0000|1234|abcd|key/i;
const KEY_PREFIX = /^(sk-(?:proj-|ant-|or-v1-|cp-)?|bearer\s+)/i;

/**
 * 「一眼就是手写的假值」:带标记词,**并且**主体里有分隔符。
 * 真 key 的主体是一整段随机串,所以只带标记词不够(随机串里碰巧出现 key 三个字母并不稀奇)。
 * 只在测试文件里用这条放行。
 */
export function looksHandWrittenFake(token) {
  const t = String(token);
  const body = t.replace(KEY_PREFIX, '').replace(/^[-_.]+|[-_.]+$/g, '');
  return (FAKE_MARKER.test(t) && /[-_]/.test(body)) || hasSequentialRun(body, 6);
}

/**
 * 连续 n 个字符按字母表 / 数字顺序递增(abcdef、0123456、AbCdEf 不分大小写)。
 * 随机生成的 key 里出现 6 连的概率小到可以不计,出现了就是手敲的假值。
 */
export function hasSequentialRun(s, n = 6) {
  const t = String(s).toLowerCase();
  let run = 1;
  for (let i = 1; i < t.length; i++) {
    const a = t.charCodeAt(i - 1), b = t.charCodeAt(i);
    const alnum = (c) => (c >= 48 && c <= 57) || (c >= 97 && c <= 122);
    run = alnum(a) && alnum(b) && b === a + 1 ? run + 1 : 1;
    if (run >= n) return true;
  }
  return false;
}

/** 通用格式。每条:[规则名, 正则, 取第几个捕获组(0 = 整个匹配)] */
const VENDOR_RULES = [
  ['sk-key', /(?<![A-Za-z0-9_-])sk-(?:proj-|ant-|or-v1-|cp-)?[A-Za-z0-9_-]{20,}/g, 0],
  ['jwt', /eyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}/g, 0],
  ['github-token', /(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/g, 0],
  ['aws-access-key', /(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![0-9A-Z])/g, 0],
  ['google-api-key', /(?<![A-Za-z0-9_-])AIza[0-9A-Za-z_-]{35}/g, 0],
  ['slack-token', /(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{20,}/g, 0],
  ['huggingface-token', /(?<![A-Za-z0-9_])hf_[A-Za-z0-9]{30,}/g, 0],
  ['pypi-token', /pypi-AgE[A-Za-z0-9_-]{50,}/g, 0],
  ['npm-token', /(?<![A-Za-z0-9_])npm_[A-Za-z0-9]{36}/g, 0],
  ['tripo-key', /(?<![A-Za-z0-9_])(?:tsk|tcli)_[A-Za-z0-9_-]{24,}/g, 0],
  // 前面不能是字母数字:`kms-<uuid>` 这种回执编号不是 ModelScope 令牌
  ['modelscope-token', /(?<![A-Za-z0-9_-])ms-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 0],
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----/g, 0],
  ['bearer-literal', /[Bb]earer[ \t]+([A-Za-z0-9_\-.]{32,})/g, 1],
  ['assigned-literal', /(?:api[_-]?key|secret|token|passwd|password|authorization)["']?[ \t]*[:=][ \t]*["']([A-Za-z0-9_\-./+=]{24,})["']/gi, 1],
  // 写死的兜底值:`process.env.X_API_KEY || '一长串'` —— 2026-04 泄露的四把里有一把就是这么进来的
  ['hardcoded-fallback', /(?:KEY|TOKEN|SECRET|PASSWORD)[^\n|?]{0,80}(?:\|\||\?\?)[ \t]*["']([A-Za-z0-9_\-./+=]{16,})["']/gi, 1],
];

/** 文档 / 配置文件里的 `XXX_API_KEY=一长串`(PRD.md 就是这么泄露的)。代码文件不用这条,那里右边常是表达式 */
const DOC_LIKE = /\.(md|mdx|txt|ya?ml|toml|ini|conf|cfg|sh|bash|zsh|env)$|(^|\/)(Dockerfile[^/]*|\.env[^/]*)$/i;
// 只吃空格和制表符:`KEY=`(空值)后面紧跟下一行时,不能把下一行当成它的值
const ENV_ASSIGNMENT = /^[ \t>*+-]*(?:export[ \t]+)?([A-Z][A-Z0-9_]*)[ \t]*=[ \t]*["']?([A-Za-z0-9_\-./+=]{16,})["']?/gm;

/** 文本里所有「长得像密钥」的地方(还没做占位 / 夹具 / 放行名单的筛选) */
export function findPatterns(path, text) {
  const hits = [];
  for (const [rule, rx, group] of VENDOR_RULES) {
    rx.lastIndex = 0;
    for (let m; (m = rx.exec(text)); ) {
      const token = m[group];
      hits.push({ rule, token, index: m.index + m[0].indexOf(token) });
    }
  }
  if (DOC_LIKE.test(path)) {
    ENV_ASSIGNMENT.lastIndex = 0;
    for (let m; (m = ENV_ASSIGNMENT.exec(text)); ) {
      if (!SECRET_NAME.test(m[1]) || NOT_A_SECRET_NAME.test(m[1]) || /^https?:/i.test(m[2])) continue;
      hits.push({ rule: 'env-assignment', token: m[2], index: m.index + m[0].lastIndexOf(m[2]), name: m[1] });
    }
  }
  return hits;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/**
 * 按通用格式扫一个文件。返回的每一项都已脱敏。
 * @param {string} path  仓库内相对路径
 * @param {string} text
 * @param {{ allow?: Array<{ fingerprint: string, path?: string, why: string }> }} [opts]
 */
export function scanText(path, text, opts = {}) {
  const allow = opts.allow || [];
  const inTest = isTestPath(path);
  const seen = new Set();
  const out = [];
  for (const h of findPatterns(path, text)) {
    if (h.rule !== 'private-key' && isPlaceholder(h.token)) continue;
    const fp = fingerprint(h.token);
    if (allow.some((a) => a.fingerprint === fp && (!a.path || a.path === path))) continue;
    if (inTest && h.rule !== 'private-key' && looksHandWrittenFake(h.token)) continue;
    const line = lineOf(text, h.index);
    const key = `${line}:${fp}`;
    if (seen.has(key)) continue; // 同一个值被两条规则同时命中,只报一次
    seen.add(key);
    out.push({ rule: h.rule, path, line, shown: mask(h.token), fingerprint: fp, ...(h.name ? { name: h.name } : {}) });
  }
  return out;
}

/** 从 .env 文本里取出「看起来是密钥」的真实值。`exampleText` 给了的话,和示例文件里同名同值的不算(那是占位) */
export function parseEnvSecrets(text, exampleText = '') {
  const example = new Map();
  for (const raw of exampleText.split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (m) example.set(m[1], m[2].trim().replace(/^["']|["']$/g, ''));
  }
  const out = [];
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    const name = m[1];
    const value = m[2].replace(/\s+#.*$/, '').trim().replace(/^["']|["']$/g, '');
    if (!SECRET_NAME.test(name) || NOT_A_SECRET_NAME.test(name)) continue;
    if (value.length < 12 || /^https?:\/\//i.test(value)) continue;
    if (isPlaceholder(value) || example.get(name) === value) continue;
    out.push({ name, value });
  }
  return out;
}

/** 真实值逐字比对。`where` 是给人看的位置(文件路径,或「提交说明 abc1234」) */
export function findRealSecrets(where, text, secrets) {
  const out = [];
  for (const { name, value, source } of secrets) {
    const i = text.indexOf(value);
    if (i < 0) continue;
    out.push({ rule: 'real-secret', path: where, line: lineOf(text, i), name, source, shown: mask(value) });
  }
  return out;
}

/** .env.example 这类示例文件:密钥类变量只许空着或写占位 */
export function envExampleProblems(path, text) {
  const out = [];
  String(text).split('\n').forEach((raw, i) => {
    const m = /^\s*#?\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(\S.*)$/.exec(raw);
    if (!m || !SECRET_NAME.test(m[1]) || NOT_A_SECRET_NAME.test(m[1])) return;
    const value = m[2].replace(/\s+#.*$/, '').trim().replace(/^["']|["']$/g, '');
    if (/^https?:\/\//i.test(value) || isPlaceholder(value) || value.length < 12) return;
    out.push({ rule: 'env-example-not-placeholder', path, line: i + 1, name: m[1], shown: mask(value) });
  });
  return out;
}

/** 一条发现 → 一行给人看的话(已脱敏) */
export function describe(p) {
  const at = p.line ? `${p.path}:${p.line}` : p.path;
  if (p.rule === 'real-secret') return `${at} 里出现了本机 ${p.source || '.env'} 的 ${p.name} 的真实值 ${p.shown}`;
  if (p.rule === 'env-example-not-placeholder') return `${at} 的 ${p.name} 不是占位值 ${p.shown} —— 示例文件里密钥类变量只许空着或写占位`;
  if (p.rule === 'env-assignment') return `${at} 写着 ${p.name}=${p.shown} —— 文档和配置里不放真实密钥,写占位`;
  if (p.detail) return `${at} ${p.detail}`;
  return `${at} 有一段像 ${p.rule} 的字符串 ${p.shown}(指纹 ${p.fingerprint})`;
}
