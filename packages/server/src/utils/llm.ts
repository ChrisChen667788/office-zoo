/**
 * LLM call helpers — add timeout + structured error handling.
 *
 * The `ai` SDK's generateText() does not have a built-in timeout. Without one
 * a single hung request (API stall, proxy issue) can block the entire game's
 * discussion phase indefinitely. Every caller MUST go through one of the
 * helpers below so timeout behaviour is uniform.
 *
 * Timeout budgets (per-call) — chosen based on expected token output:
 *   SPEECH      = 15s  (60-120 chars * ~10 tok/s ≈ 3-6s upstream, + network)
 *   GHOST       = 10s  (short 10-25 char danmaku)
 *   VOTE        =  6s  (just "player_0" or "skip")
 *   CHAT_REPLY  = 30s  (HR dialogue 2-4 sentences; v3.7.0 bumped from 20s
 *                       because claude-opus-4-7 streams ~30 tok/s so a 400-
 *                       token HR reply legitimately needs ~13s + network)
 *   SCORING     = 15s  (JSON output ~200 tokens)
 *   SUGGESTIONS = 15s  (3 JSON items ~150 tokens each)
 *   DIRECTOR    = 75s  (v3.5.0 — squad director writes ~1800 tokens of
 *                       structured JSON on a premium model like
 *                       claude-opus-4-7 / gpt-5.5; budget is generous
 *                       because the user is already on the "AI 编剧中…"
 *                       teaser screen and tolerance is high)
 */

import { currentAttempt, guarded, measureChat } from '../usage/meter';
import { safeModel } from '../usage/ledger';
import { streamOpening, type SpeechPreview } from './speechStream';
import { APICallError, generateText } from 'ai';
import { logger } from './logger';
import { recordLlmCall } from './llmStats';
import { safeErrorText } from './redact';
import { NeedKeyError, clampTemperature, envFallbackAllowed, reportAiFailure, type AiFailReason } from './aiClient';
import { stripThinkTags } from './thinkingOff';

/** 上游 HTTP 状态 → 失败原因(只细分访客能自己处理的几类)。 */
export function classifyLlmError(err: unknown): LLMCallResult['reason'] {
  if (err instanceof NeedKeyError) return 'need_key';
  const status = APICallError.isInstance(err) ? err.statusCode : undefined;
  if (status === 401 || status === 403) return 'key_rejected';
  if (status === 402) return 'quota';
  if (status === 429) return 'rate_limited';
  return 'error';
}

const USER_FIXABLE: ReadonlySet<string> = new Set(['need_key', 'key_rejected', 'quota', 'rate_limited']);

/** 访客自己能处理的失败(没配 key / key 被拒 / 欠费 / 限流):不是运营方的故障,日志用 warn。 */
export function isUserFixable(reason: string | undefined): boolean {
  return !!reason && USER_FIXABLE.has(reason);
}

/** 给访客看的原因说明(只有类别,不含任何上游原文)。 */
export const USER_FIXABLE_MESSAGE: Record<string, string> = {
  need_key: '需要先配置你自己的模型 key',
  key_rejected: '你的模型 key 被模型商拒绝了(填错或已失效),请检查模型设置',
  quota: '你的模型商账户余额不足',
  rate_limited: '模型商限流了,请稍后再试',
};

const llmLog = logger.child({ component: 'llm' });

function modelIdOf(options: Parameters<typeof generateText>[0]): string {
  const m = options.model as unknown as { modelId?: string } | string | undefined;
  return typeof m === 'string' ? m : m?.modelId ?? 'unknown';
}

/**
 * v6.163 — 失败一律打一条结构化日志并计数(/api/health 可见)。只记 kind / model / 耗时 /
 * 原因类别;不记提示词正文,不记任何 key。
 */
function reportFailure(
  kind: LLMTimeoutKind,
  options: Parameters<typeof generateText>[0],
  startedAt: number,
  result: LLMCallResult,
): LLMCallResult {
  const reason = result.reason ?? 'error';
  recordLlmCall(kind, { ok: false, reason });
  // 托管版访客没配 key 是预期内的(每日剧情等后台功能会自动降级),不刷告警
  llmLog[reason === 'need_key' ? 'debug' : 'warn']({
    kind,
    model: safeModel(modelIdOf(options)),
    durationMs: Date.now() - startedAt,
    reason,
  }, 'llm call failed');
  return result;
}

export const LLM_TIMEOUTS = {
  SPEECH: 15_000,
  GHOST: 10_000,
  VOTE: 6_000,
  CHAT_REPLY: 30_000,
  SCORING: 15_000,
  SUGGESTIONS: 15_000,
  DIRECTOR: 75_000,
  // v6.58 — 「裁了么」闯关牌局每次出牌的 HR 台词(≤80 tokens,要快,谈判节奏不能卡).
  NEGOTIATION_HR_LINE: 15_000,
  // v6.69 — 主对局裁员瞬间的"群众吐槽"弹幕(≤30 字一句,要快;慢了就走静态池兜底).
  REACTION_LINE: 9_000,
  // v6.167 — 模型设置面板「测试连接」(访客的模型商可能较慢,给足时间)
  CHECK: 20_000,
} as const;

export type LLMTimeoutKind = keyof typeof LLM_TIMEOUTS;

export interface LLMCallResult {
  /** Caller left the turn. No fallback, provider failure or scoring. */
  cancelled?: true;
  ok: boolean;
  text: string;
  /** Present when ok=false.
   *  v6.167 BYOK 细分:need_key = 没有可用凭据(托管版访客没配 key);key_rejected = 上游 401/403;
   *  quota = 上游 402(欠费);rate_limited = 上游 429。这四类不走 .env 兜底,调用方据此提示用户。 */
  reason?: 'timeout' | 'error' | 'empty' | 'need_key' | 'key_rejected' | 'quota' | 'rate_limited';
  errorMessage?: string;
  // v6.169.5 — 能力检测需要的元数据:结束原因、完成 token 数、推理内容字符数。
  /** generateText 返回的 finishReason(stop / length / …)。 */
  finishReason?: string;
  /** generateText 返回的 usage.outputTokens。 */
  completionTokens?: number;
  /** reasoning 字段的长度(推理型模型填充);0 表示没有推理内容。 */
  reasoningChars?: number;
}

/**
 * v6.169.5 — 这次回答里思考内容的长度(推理型模型识别用)。
 * @ai-sdk/openai 1.x 的对话接口不解析思考内容(result.reasoning 恒为空),要从原始返回体里读:
 *   DeepSeek / 硅基流动 / 百炼等:choices[0].message.reasoning_content
 *   OpenRouter:choices[0].message.reasoning
 *   OpenAI o 系列:正文里没有思考内容,只在 usage.completion_tokens_details.reasoning_tokens 里有计数
 * 拿到思考 token 计数但没有正文时按 1 计,只表示「有思考」。
 */
export function reasoningCharsOf(result: { reasoning?: unknown; response?: { body?: unknown } }): number {
  if (typeof result.reasoning === 'string' && result.reasoning.length > 0) return result.reasoning.length;
  if (Array.isArray(result.reasoning)) {
    const size = result.reasoning.reduce((n, part) => n + (typeof part?.text === 'string' ? part.text.length : 0), 0);
    if (size) return size;
  }
  const body = result.response?.body as {
    choices?: Array<{ message?: { reasoning_content?: unknown; reasoning?: unknown } }>;
    usage?: { completion_tokens_details?: { reasoning_tokens?: unknown } };
  } | undefined;
  const msg = body?.choices?.[0]?.message;
  for (const v of [msg?.reasoning_content, msg?.reasoning]) {
    if (typeof v === 'string' && v.length > 0) return v.length;
  }
  const rt = Number(body?.usage?.completion_tokens_details?.reasoning_tokens);
  return Number.isFinite(rt) && rt > 0 ? 1 : 0;
}

// Preview is opt-in. A partially delivered stream cannot be safely retried
// on another provider. One request, one stats entry, one final speech.
export async function callOpeningSpeech(
  options: Parameters<typeof streamOpening>[0], preview: SpeechPreview,
): Promise<LLMCallResult> {
  return callPreview('SPEECH', options, preview);
}

export async function callPreview(
  kind:'SPEECH'|'CHAT_REPLY', options:Parameters<typeof streamOpening>[0], preview:SpeechPreview,
): Promise<LLMCallResult> {
  const start = Date.now();
  try {
    const text = await measureChat(kind, () => streamOpening(options, preview, LLM_TIMEOUTS[kind]), Boolean);
    if (!text) return reportFailure(kind, options, start, { ok:false, text:'', reason:'empty' });
    recordLlmCall(kind, { ok:true });
    return { ok:true, text };
  } catch (err) {
    if (preview.signal.aborted) return {ok:false, cancelled:true, text:''};
    const reason = (err as Error)?.name === 'TimeoutError' ? 'timeout' : classifyLlmError(err);
    if (reason && USER_FIXABLE.has(reason)) reportAiFailure(reason as AiFailReason);
    return reportFailure(kind, options, start, { ok:false, text:'', reason });
  }
}

/**
 * Call generateText with a hard timeout budget. Never throws — failures are
 * represented by `ok: false` so callers can take fallback action without a
 * try/catch ladder.
 *
 * @example
 *   const res = await callLLMWithTimeout('SPEECH', {
 *     model, system: this.systemPrompt, prompt, maxOutputTokens: 340, temperature: 1.0,
 *   });
 *   if (!res.ok) return this.fallbackSpeech();
 *   return res.text.trim();
 */
export async function callLLMWithTimeout(
  kind: LLMTimeoutKind,
  options: Parameters<typeof generateText>[0],
): Promise<LLMCallResult> {
  const cancel: LLMCallResult = { ok: false, text: '', cancelled: true };
  const caller = options.abortSignal;
  if (caller?.aborted) return cancel;
  const timeoutMs = LLM_TIMEOUTS[kind];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  // v6.167 — 访客选的模型商若只接受 temperature ≤ 1,这里统一截断(不然整条调用 400)。
  const temperature = clampTemperature((options as { temperature?: number }).temperature);

  try {
    const result = await measureChat(kind, async () => {
      const response = await generateText({
        ...options,
        maxRetries: guarded() ? 0 : options.maxRetries ?? 0,
        ...(temperature !== undefined ? { temperature } : {}),
        abortSignal: caller ? AbortSignal.any([caller, controller.signal]) : controller.signal,
      });
      currentAttempt()?.tokens(response.usage);
      return response;
    }, r => !!stripThinkTags(r.text ?? '').text.trim());
    clearTimeout(timer);
    if (caller?.aborted) return cancel;

    // v6.169.5 — 提取能力检测所需的元数据字段。
    const { finishReason, usage } = result;
    // v6.169.6 — 把正文里的 <think>…</think> 思考段去掉(MiniMax-M2 等),去掉的字数算进思考字数。
    const { text, thinkChars } = stripThinkTags(result.text ?? '');
    const reasoningChars = reasoningCharsOf(result) + thinkChars;
    // 模型商不回 usage 时 SDK 给 NaN:当作「不知道」,速度估算改按字数
    const output = usage?.outputTokens;
    const completionTokens = typeof output === 'number' && Number.isFinite(output) && output >= 0 ? output : undefined;

    const trimmed = text?.trim() ?? '';
    if (!trimmed) {
      // Empty response from primary — try Minimax fallback before giving up.
      // v6.167:.env 的 MiniMax 兜底只给本机自部署用,访客自带 key 时绝不动运营方的 key。
      // v6.169.5:kind 为 CHECK 时不走 MiniMax 兜底 — 检测要测配置的那个模型本身,兜底会让结果失真。
      const fb = (envFallbackAllowed() && kind !== 'CHECK') ? await tryMinimaxFallback(kind, options) : null;
      if (caller?.aborted) return cancel;
      if (fb) { recordLlmCall(kind, { ok: true, viaFallback: true }); return fb; }
      return reportFailure(kind, options, startedAt, {
        ok: false, text: '', reason: 'empty',
        finishReason: finishReason ?? undefined,
        completionTokens,
        reasoningChars,
      });
    }
    recordLlmCall(kind, { ok: true });
    return {
      ok: true,
      text: trimmed,
      finishReason: finishReason ?? undefined,
      completionTokens,
      reasoningChars,
    };
  } catch (err) {
    clearTimeout(timer);
    if (caller?.aborted) return cancel;
    // AbortError (timeout) vs other error
    const isTimeout =
      (err as Error)?.name === 'AbortError' || controller.signal.aborted;

    // v6.167 — 访客能自己处理的失败(没配 key / key 被拒 / 欠费 / 限流):不兜底,原样告诉调用方。
    const classified = isTimeout ? 'timeout' : classifyLlmError(err);
    // v6.169.5 — 本机模式没配主路 key(只配了 MiniMax 备路):主路直接报 need_key、不发请求,但备路照旧可用。
    if (classified === 'need_key' && envFallbackAllowed() && kind !== 'CHECK') {
      const fb = await tryMinimaxFallback(kind, options);
      if (caller?.aborted) return cancel;
      if (fb) { recordLlmCall(kind, { ok: true, viaFallback: true }); return fb; }
    }
    if (classified && USER_FIXABLE.has(classified)) {
      reportAiFailure(classified as AiFailReason);
      return reportFailure(kind, options, startedAt, {
        ok: false,
        text: '',
        reason: classified,
        errorMessage: classified === 'need_key' || guarded() ? classified : safeErrorText(err, 500),
      });
    }

    // Both timeout AND HTTP error paths get a Minimax retry — the user's
    // QingYun proxy is rate-limited / quota-exhausted, but Minimax M2 is
    // currently the only chat model their plan supports, so without this
    // fallback every LLM call falls through to the canned `fallbackSpeech`.
    // v6.169.5:kind 为 CHECK 时不走 MiniMax 兜底 — 检测要测配置的那个模型本身,兜底会让结果失真。
    const minimaxResult = (envFallbackAllowed() && kind !== 'CHECK') ? await tryMinimaxFallback(kind, options) : null;
    if (caller?.aborted) return cancel;
    if (minimaxResult) { recordLlmCall(kind, { ok: true, viaFallback: true }); return minimaxResult; }

    if (isTimeout) {
      return reportFailure(kind, options, startedAt, {
        ok: false,
        text: '',
        reason: 'timeout',
        errorMessage: `LLM call exceeded ${timeoutMs}ms budget (kind=${kind})`,
      });
    }
    return reportFailure(kind, options, startedAt, {
      ok: false,
      text: '',
      reason: 'error',
      errorMessage: guarded() ? 'error' : safeErrorText(err, 500),
    });
  }
}

// ---------------------------------------------------------------------------
// Minimax LLM fallback — chat completion via api.minimaxi.com/v1/text/chatcompletion_v2
//
// Probed Apr 2026 against the user's sk-cp-… plan:
//   MiniMax-M2          ✅ returns real completions
//   MiniMax-M1 / Text-01 ❌ choices:null (no quota)
//   abab6.5*-chat        ❌ choices:null (no quota)
//
// We translate the ai-sdk options shape (system / prompt / maxOutputTokens /
// temperature) into Minimax's OpenAI-compatible message array and parse the
// first choice's content. Sticky-dead flag avoids repeat retries.
// ---------------------------------------------------------------------------
let minimaxLlmDead = false;

async function tryMinimaxFallback(
  kind: LLMTimeoutKind,
  options: Parameters<typeof generateText>[0],
): Promise<LLMCallResult | null> {
  if (minimaxLlmDead || options.abortSignal?.aborted) return null;
  const key = process.env.MINIMAX_API_KEY ?? '';
  if (!key) return null;

  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
  // ai-sdk lets `system` be a string OR an array of message-content blocks.
  const systemStr = typeof options.system === 'string' ? options.system : '';
  if (systemStr) messages.push({ role: 'system', content: systemStr });
  // ai-sdk's `prompt` is similarly polymorphic; we only handle the string case
  // because every caller in this codebase passes a string.
  const promptStr = typeof options.prompt === 'string' ? options.prompt : '';
  if (promptStr) messages.push({ role: 'user', content: promptStr });
  if (!messages.length) return null;

  const timeoutMs = LLM_TIMEOUTS[kind];
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);

  try {
    const resp = await fetch('https://api.minimaxi.com/v1/text/chatcompletion_v2', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: options.abortSignal ? AbortSignal.any([options.abortSignal, ctl.signal]) : ctl.signal,
      body: JSON.stringify({
        model: process.env.MINIMAX_LLM_MODEL || 'MiniMax-M2',
        messages,
        // The user's plan supports MiniMax-M2 specifically; other Minimax
        // models return null choices. Override via env if their account
        // gets upgraded.
        //
        // Default raised to 512 (was 256) so longer agent speeches don't
        // truncate. The caller's hint takes priority — speech callers pass
        // 480, vote/ghost pass <=100, so the default only kicks in for
        // unmapped paths.
        max_tokens: (options as any).maxOutputTokens ?? 512,
        temperature: (options as any).temperature ?? 0.8,
      }),
    });
    if (options.abortSignal?.aborted) return null;

    if (!resp.ok) {
      console.warn(`[LLM/Minimax-M2 ${kind}] HTTP ${resp.status}`);
      if (resp.status === 401) minimaxLlmDead = true;
      return null;
    }
    const data = await resp.json() as {
      choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
      base_resp?: { status_code?: number; status_msg?: string };
    };
    if (options.abortSignal?.aborted) return null;
    if (data.base_resp && data.base_resp.status_code !== 0) {
      const code = data.base_resp.status_code ?? 0;
      console.warn(`[LLM/Minimax-M2 ${kind}] ${code}`);
      if ([1008, 2061].includes(code)) minimaxLlmDead = true;
      return null;
    }
    // v6.169.6 — MiniMax-M2 可能把思考写在正文的 <think> 段里,去掉再用
    const text = stripThinkTags(data.choices?.[0]?.message?.content ?? '').text.trim();
    if (!text) return null;
    return { ok: true, text, finishReason: data.choices?.[0]?.finish_reason };
  } catch {
    if (!options.abortSignal?.aborted) console.warn('[LLM/Minimax] request failed', kind);
    return null;
  } finally {
    clearTimeout(t);
  }
}
