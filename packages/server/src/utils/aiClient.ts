import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
/**
 * aiClient — v6.167 — 全仓唯一的模型凭据入口(BYOK)。
 *
 * owner 决策:产品本身不提供模型 API。托管版(LLM_KEY_MODE=byok,hosted 默认)的每一次模型调用
 * 都用访客在浏览器里配置的 key;服务器只做转发——不持有、不落盘、不记录。本机自部署
 * (LLM_KEY_MODE=server,local 默认)照旧读 .env;访客若在页面里配了 key,本机也优先用访客的。
 *
 * 凭据怎么到这里:
 *   - HTTP:byokMiddleware 解析 X-Byok 请求头,用 AsyncLocalStorage 把它绑到这次请求的整条
 *     异步调用链上(包括请求里 fire-and-forget 出去的任务);
 *   - Socket.IO:握手 auth.byok → socket.data.byok;对局把建局者的凭据存在引擎上,所有驱动引擎
 *     的入口(开局、真人发言、席位操作……)都在 runWithAi(引擎凭据) 里执行。
 * 业务代码只调 chatModel() / ttsTarget() / embeddingsAllowed(),从不直接读环境变量里的 key。
 *
 * 为什么不再有模块级单例:过去 15 个文件各自 `let _openai = createOpenAI(...)` 首次调用时把 .env
 * 的 key 烤进去,之后所有人共用——在 BYOK 下这意味着第一个访客的 key 会被后来的人用掉。
 * 现在每次调用按当前上下文现建客户端(创建成本可忽略)。
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModelV2 } from '@ai-sdk/provider';
import {
  findProvider,
  providerFromBaseURL,
  resolveBaseURL,
  type ByokConfig,
  type ByokProviderId,
} from '@furball/shared';
import { isHosted } from './deployProfile';
import { setSecretSource } from './redact';
import { compatibleChatFetch } from './chatStreamTransport';
import { guarded, sendHostChat } from '../usage/meter';
import type { Mode } from '../usage/ledger';
import { thinkingOffFetch } from './thinkingOff';

export type KeyMode = 'server' | 'byok';
export type ModelTier = 'fast' | 'main' | 'premium';
export type AiFailReason = 'need_key' | 'key_rejected' | 'quota' | 'rate_limited';

export interface AiContext {
  usageMode?: Mode;
  byok: ByokConfig | null;
  /** 对局用:访客的 key 被拒 / 欠费时通知房间(只通知一次由调用方节流)。 */
  onFailure?: (reason: AiFailReason) => void;
  /** HTTP 用:这次请求里出现过的、访客能自己处理的失败;中间件据此回 X-Llm-Error 头。 */
  failures?: Set<AiFailReason>;
  /** 请求带了凭据但校验没过(格式不对 / 自定义地址被拒)的原因。 */
  byokError?: string;
}

const als = new AsyncLocalStorage<AiContext>();

/** LLM_KEY_MODE 显式设置优先;否则 hosted → byok,local → server。 */
export function keyMode(): KeyMode {
  if (guarded() && currentAi()?.byokError) return 'byok';
  const raw = process.env.LLM_KEY_MODE?.trim().toLowerCase();
  if (raw === 'byok' || raw === 'server') return raw;
  return isHosted() ? 'byok' : 'server';
}

/** 在给定凭据上下文里执行 fn;fn 发起的整条异步调用链(含 fire-and-forget)都看得到这份凭据。 */
export function runWithAi<T>(ctx: AiContext, fn: () => T): T {
  return als.run(ctx, fn);
}

export function currentAi(): AiContext | undefined {
  return als.getStore();
}

export function currentByok(): ByokConfig | null {
  return als.getStore()?.byok ?? null;
}

// 日志 / 错误信息打码时,顺带逐字抹掉本次请求里访客的 key 和服务器 .env 里的模型 key(见 redact.ts)。
// v6.169.5:.env 的 key 以前没登记,UUID 式等不带常见前缀的 key 被上游拒绝时会原样进日志;
// 「检测服务器模型」上线后这条路径更容易走到,一并补上。每次现读环境变量,测试里改了也能生效。
const ENV_SECRET_VARS = ['OPENAI_API_KEY', 'QINGYUN_API_KEY', 'MINIMAX_API_KEY', 'MINIMAX_VIDEO_API_KEY'] as const;
setSecretSource(() => {
  const b = currentByok();
  return [...(b ? [b.apiKey, b.tts?.minimaxKey] : []), ...ENV_SECRET_VARS.map((k) => process.env[k])];
});

export function reportAiFailure(reason: AiFailReason): void {
  const ctx = als.getStore();
  ctx?.failures?.add(reason);
  try { ctx?.onFailure?.(reason); } catch { /* 通知失败不影响调用方 */ }
}

/** 当前上下文能不能调用文本模型(用于在动手前就提示「先配置模型」)。 */
export function hasChatAccess(): boolean {
  return currentByok() !== null || (keyMode() === 'server' && serverChatAvailable());
}

// ---------------------------------------------------------------------------
// 文本模型
// ---------------------------------------------------------------------------

/** 没有可用凭据时返回的占位模型:一调用就抛 NeedKeyError,由 callLLMWithTimeout 转成 need_key。 */
export class NeedKeyError extends Error {
  readonly code = 'need_key';
  constructor() {
    super('No model credentials configured (BYOK: configure your own model key)');
    this.name = 'NeedKeyError';
  }
}

function needKeyModel(): LanguageModelV2 {
  const fail = async (): Promise<never> => { throw new NeedKeyError(); };
  return {
    specificationVersion: 'v2',
    provider: 'byok',
    modelId: 'need-key',
    supportedUrls: {},
    doGenerate: fail,
    doStream: fail,
  };
}

/**
 * v6.169.5 — 本机 .env 的文本模型地址与 key。envChatProvider 和「检测模型」(server 模式拉 /models)共用这一份,
 * 免得两处各写一遍、改了一处忘了另一处。只在服务端用,返回值绝不能进响应体或日志。
 */
export function envChatEndpoint(): { baseURL: string; apiKey: string } {
  return {
    baseURL: process.env.OPENAI_BASE_URL || process.env.QINGYUN_BASE_URL || 'https://api.qingyuntop.top/v1',
    apiKey: process.env.OPENAI_API_KEY || process.env.QINGYUN_API_KEY || '',
  };
}

/**
 * v6.169.5 — 本机 .env 模式下发言、编剧等多数调用点用的模型(和 BaseAgent 等处的写法一致)。
 * 「检测模型」测的就是它;裁了么 HR 等单独用 FIRED_HR_MODEL 的调用点不在其内。
 */
export function envDefaultModelId(): string {
  return process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
}

/** 服务器有没有配主路文本模型 key(OpenAI 兼容,OPENAI_API_KEY / QINGYUN_API_KEY)。「检测服务器模型」测的就是它。 */
export function serverKeyConfigured(): boolean {
  return envChatEndpoint().apiKey !== '';
}

/** 服务器能不能提供文本模型:主路 key,或只配了 MiniMax 备路(主路报 need_key 后走备路)。只给布尔值。 */
export function serverChatAvailable(): boolean {
  return serverKeyConfigured() || (!guarded() && !!process.env.MINIMAX_API_KEY);
}

function envChatProvider() {
  const endpoint = envChatEndpoint();
  // v6.169.6 — 按 OPENAI_BASE_URL 的域名认出是哪家,加上这家关闭思考的参数;认不出(聚合平台等)就原样发。
  // 现查全局 fetch(不在模块加载时捕获),测试里替换 fetch 也能生效。
  const send = thinkingOffFetch(providerFromBaseURL(endpoint.baseURL), (i, init) => sendHostChat(currentAi(), i, init));
  return createOpenAICompatible({ ...endpoint, name: 'local', fetch: compatibleChatFetch(send) });
}

/**
 * 带访客凭据的出站请求一律不跟随跳转。自定义地址的 SSRF 校验只看了第一跳的解析结果:接口若回
 * 30x 指向内网(云元数据等),默认的 fetch 会跟过去。正常的模型 API 不会跳转,遇到跳转直接当失败。
 */
export const noRedirectFetch: typeof fetch = (input, init) => fetch(input, { ...init, redirect: 'error' });

/** 访客配置实际连的是哪家:预设直接用;自定义地址按域名认,认不出返回 undefined。 */
export function byokEndpointProvider(cfg: ByokConfig): ByokProviderId | undefined {
  return cfg.provider === 'custom' ? providerFromBaseURL(cfg.baseURL ?? '') : cfg.provider;
}

function byokChatProvider(cfg: ByokConfig) {
  const settings = {
    apiKey: cfg.apiKey,
    baseURL: resolveBaseURL(cfg),
    // v6.169.6 — 外面再包一层「关闭默认思考」;自定义地址按域名认模型商(填的是 api.deepseek.com 也照样关)
    fetch: compatibleChatFetch(thinkingOffFetch(byokEndpointProvider(cfg), noRedirectFetch)),
    name: `byok.${cfg.provider}`,
    ...(cfg.provider === 'openrouter' ? { headers: { 'X-Title': 'OFFICE ZOO' } } : {}),
  };
  // SDK 5 默认使用 Responses。保留自定义网关的 Chat Completions 协议。
  return cfg.provider === 'openai' ? createOpenAI(settings).chat : createOpenAICompatible(settings).chatModel;
}

/**
 * 取一个文本模型。
 * @param tier          访客配置下用哪一档:fast = 投票等短输出(用 fastModel,没填用 model);
 *                      main / premium = 发言、HR 对话、编剧等(用 model)
 * @param serverModelId 本机 .env 模式下沿用各调用点原有的模型选择(OPENAI_MODEL / FIRED_HR_MODEL …)
 */
export function chatModel(tier: ModelTier, serverModelId: string): LanguageModelV2 {
  const byok = currentByok();
  if (byok) {
    const id = tier === 'fast' ? byok.fastModel ?? byok.model : byok.model;
    return byokChatProvider(byok)(id);
  }
  // v6.169.5 — 本机模式但 .env 没配 key:和托管版没配 key 一样报 need_key。以前会拿空令牌去请求第三方,
  // 被拒后给访客弹「你的 key 被拒绝了」,和「还没有可用的模型」横幅自相矛盾,还白白多一次外网请求。
  if (keyMode() === 'byok' || !serverKeyConfigured()) return needKeyModel();
  const fast = guarded() && tier === 'fast' && process.env.OFFICE_ZOO_FAST_MODEL?.trim();
  return envChatProvider().chatModel(fast || serverModelId);
}

/** 部分国产模型只接受 temperature ≤ 1:按访客选的模型商截断。 */
export function clampTemperature(t: number | undefined): number | undefined {
  if (t === undefined) return undefined;
  const byok = currentByok();
  if (!byok) return t;
  const cap = findProvider(byok.provider)?.maxTemperature ?? 1;
  return Math.max(0.01, Math.min(t, cap));
}

/** 本机 .env 的 MiniMax 文本兜底只在 server 模式、且这次调用没有访客凭据时使用。 */
export function envFallbackAllowed(): boolean {
  return !guarded() && keyMode() === 'server' && currentByok() === null;
}

// ---------------------------------------------------------------------------
// 语音 / 向量
// ---------------------------------------------------------------------------

export type TtsTarget =
  | { kind: 'env' }
  | { kind: 'none' }
  | { kind: 'minimax'; key: string; groupId?: string; base: string }
  | { kind: 'openai'; baseURL: string; apiKey: string; model: string; voices: { female: string; male: string } };

/**
 * 语音合成用谁的 key:
 *   - 访客配置了:browser(默认)→ none(前端用浏览器朗读,零费用);provider → 同一家的
 *     /audio/speech;minimax → 访客另填的 MiniMax 语音 key;
 *   - 没配置:server 模式走 .env 原链路,byok 模式 none。
 */
export function ttsTarget(): TtsTarget {
  const byok = currentByok();
  if (byok) {
    const mode = byok.tts?.mode ?? 'browser';
    if (mode === 'minimax' && byok.tts?.minimaxKey) {
      return { kind: 'minimax', key: byok.tts.minimaxKey, groupId: byok.tts.minimaxGroupId, base: 'https://api.minimaxi.com/v1' };
    }
    const preset = findProvider(byok.provider);
    if (mode === 'provider' && preset?.tts) {
      return { kind: 'openai', baseURL: resolveBaseURL(byok), apiKey: byok.apiKey, model: preset.tts.model, voices: preset.tts.voices };
    }
    return { kind: 'none' };
  }
  return keyMode() === 'server' ? { kind: 'env' } : { kind: 'none' };
}

/** 记忆向量:只在本机 .env 模式用运营方 key;访客的 key 不拿来做向量(多数模型商不支持同 key 向量)。 */
export function embeddingsAllowed(): boolean {
  return !guarded() && keyMode() === 'server' && currentByok() === null;
}

// ---------------------------------------------------------------------------
// 自定义 base URL 的 SSRF 防护
// ---------------------------------------------------------------------------

/** 托管版默认关闭自定义 base URL(BYOK_ALLOW_CUSTOM_BASE_URL=1 打开);本机默认允许。 */
export function customBaseUrlAllowed(): boolean {
  const raw = process.env.BYOK_ALLOW_CUSTOM_BASE_URL?.trim();
  if (raw === '1' || raw === 'true') return true;
  if (raw === '0' || raw === 'false') return false;
  return !isHosted();
}

const BLOCKED_V4: Array<[string, number]> = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];
const BLOCKED_V6: Array<[string, number]> = [
  ['::', 128], ['::1', 128],
  ['::', 96],            // IPv4 兼容地址(已废弃,::a.b.c.d)
  ['64:ff9b::', 96], ['64:ff9b:1::', 48], // NAT64:内嵌 IPv4
  ['100::', 64],         // 丢弃前缀
  ['2001::', 32],        // Teredo:内嵌(混淆的)IPv4
  ['2001:db8::', 32],    // 文档保留
  ['2002::', 16],        // 6to4:内嵌 IPv4
  ['fc00::', 7],         // ULA
  ['fe80::', 10],        // 链路本地
  ['fec0::', 10],        // 站点本地(已废弃,但部分系统仍会路由)
  ['ff00::', 8],         // 组播
];
// net.BlockList 会把 IPv4 映射地址(::ffff:a.b.c.d 以及 DNS 原样返回的十六进制写法 ::ffff:a9fe:a9fe)
// 按 IPv4 规则判定 —— 手写前缀匹配漏过这种写法,也漏过 fec0::/10。
const blocked = new net.BlockList();
for (const [a, p] of BLOCKED_V4) blocked.addSubnet(a, p, 'ipv4');
for (const [a, p] of BLOCKED_V6) blocked.addSubnet(a, p, 'ipv6');

/** 内网、回环、链路本地(含云元数据 169.254.169.254)、组播、保留、内嵌 IPv4 的过渡地址一律视为不安全。 */
export function isPrivateAddress(ip: string): boolean {
  const v = net.isIP(ip);
  if (v === 4) return blocked.check(ip, 'ipv4');
  if (v === 6) return blocked.check(ip, 'ipv6');
  return true;
}

export type BaseUrlCheck = { ok: true } | { ok: false; reason: string };

const verdictCache = new Map<string, { at: number; verdict: BaseUrlCheck }>();
const VERDICT_TTL_MS = 10 * 60_000;
/** 缓存条数上限:满了先清过期的,再按写入顺序丢最早的(Map 保持插入序)。 */
export const VERDICT_CACHE_MAX = 500;
/** 每分钟最多为多少个「没见过的主机名」发起 DNS 解析(全进程)。每个 /api/* 请求都会解析访客带来的
 *  自定义地址,不设上限的话,换着主机名刷就能让服务器无限发 DNS 查询、缓存无限长大。 */
export const DNS_CHECKS_PER_MIN = 60;
let dnsWindowStart = 0;
let dnsChecksInWindow = 0;

function rememberVerdict(host: string, verdict: BaseUrlCheck): void {
  const now = Date.now();
  if (verdictCache.size >= VERDICT_CACHE_MAX) {
    for (const [h, v] of verdictCache) if (now - v.at >= VERDICT_TTL_MS) verdictCache.delete(h);
    while (verdictCache.size >= VERDICT_CACHE_MAX) {
      const oldest = verdictCache.keys().next().value;
      if (oldest === undefined) break;
      verdictCache.delete(oldest);
    }
  }
  verdictCache.delete(host); // 重新写入排到最后
  verdictCache.set(host, { at: now, verdict });
}

/**
 * 校验自定义 base URL:托管下必须 https、不能是 IP 字面量 / localhost,且 DNS 解析出的每个
 * 地址都必须是公网地址。结果按 host 缓存 10 分钟。
 * 残余风险:DNS 重绑定(校验后到真正连接之间换解析)——所以托管版默认关闭自定义地址。
 */
export async function checkCustomBaseUrl(raw: string, lookupFn: typeof lookup = lookup): Promise<BaseUrlCheck> {
  let u: URL;
  try { u = new URL(raw); } catch { return { ok: false, reason: 'invalid_url' }; }
  if (!customBaseUrlAllowed()) return { ok: false, reason: 'custom_base_url_disabled' };
  const hosted = isHosted();
  if (u.protocol !== 'https:' && (hosted || u.protocol !== 'http:')) return { ok: false, reason: 'https_required' };
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (hosted && (net.isIP(host) || host === 'localhost' || host.endsWith('.localhost') || !host.includes('.'))) {
    return { ok: false, reason: 'host_not_allowed' };
  }
  if (!hosted) return { ok: true }; // 本机自部署:自己的机器、自己的网络,不拦内网地址(本地模型服务很常见)
  const cached = verdictCache.get(host);
  const now = Date.now();
  if (cached && now - cached.at < VERDICT_TTL_MS) return cached.verdict;
  if (now - dnsWindowStart >= 60_000) { dnsWindowStart = now; dnsChecksInWindow = 0; }
  if (++dnsChecksInWindow > DNS_CHECKS_PER_MIN) return { ok: false, reason: 'dns_busy' }; // 不进缓存:下一分钟可重试
  let verdict: BaseUrlCheck;
  try {
    const addrs = await lookupFn(host, { all: true, verbatim: true });
    verdict = addrs.length > 0 && addrs.every((a) => !isPrivateAddress(a.address))
      ? { ok: true }
      : { ok: false, reason: 'resolves_to_private_address' };
  } catch {
    verdict = { ok: false, reason: 'dns_failed' };
  }
  rememberVerdict(host, verdict);
  return verdict;
}

export function __clearBaseUrlCacheForTest(): void {
  verdictCache.clear();
  dnsWindowStart = 0;
  dnsChecksInWindow = 0;
}

export function __baseUrlCacheSizeForTest(): number {
  return verdictCache.size;
}
