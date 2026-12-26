/**
 * v6.169.6 — 游戏请求里关掉模型默认的「先思考」。
 *
 * 为什么:不少模型商的推荐模型默认先思考再回答。游戏里投票只给 20 个 token、短反应 60 个,
 * 思考会把这些 token 用光,正文返回空白,角色退回固定台词。
 *
 * 做法:包一层 fetch,发往已知模型商 /chat/completions 的请求体里加上这家关闭思考的参数
 * (每家写法不同,见 shared/byok.ts 的 THINKING_OFF,每条附官方出处)。所有文本模型调用
 * (发言、投票、编剧、能力检测)都从 aiClient 的同一个出口出去,包在这里就全覆盖了。
 *
 * 仅当 400 或 422 明确指向注入字段不兼容，才去掉该字段重发一次。
 * 同一地址和模型成功回退后短期内沿用原请求体，避免每次多发一个请求。
 * 调用方显式传了同名字段的,不覆盖。
 */
import { thinkingOffRule, type ByokProviderId } from '@furball/shared';

/** 记住「加了参数会被拒」的组合。键里只有模型商、地址和模型名,不含 key。 */
const rejected = new Map<string, number>();
const REJECTED_MAX = 256;

/** 测试用:清空记忆。 */
export function resetThinkingOffMemory(): void {
  rejected.clear();
}

export function ruleRejected(provider: string, baseURL: string, model: string): boolean {
  try {
    const key = [provider,new URL(baseURL).origin,model].join('|');
    return (rejected.get(key) ?? 0) > Date.now();
  } catch { return false; }
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function isChatCompletions(url: string): boolean {
  try {
    return new URL(url).pathname.replace(/\/+$/, '').endsWith('/chat/completions');
  } catch {
    return false;
  }
}

// Preserve the original response stream on unrelated errors. Limit the diagnostic read.
async function rejectsField(response: Response, field: string): Promise<boolean> {
  if (!response.body || Number(response.headers.get('content-length')) > 16384) return false;
  const reader = response.clone().body?.getReader();
  if (!reader) return false;
  let expired = false;
  const timer = setTimeout(() => { expired = true; void reader.cancel().catch(() => {}); }, 1000);
  try {
    const decoder = new TextDecoder();
    let message = '', bytes = 0;
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 16384) return false;
      message += decoder.decode(value, {stream:true});
    }
    if (expired) return false;
    message += decoder.decode();
    try {
      const json = JSON.parse(message);
      const err = json?.error ?? json;
      if (typeof err === 'object' && err !== null) {
        if (typeof err.param === 'string' && err.param.split('.')[0] !== field) return false;
        message = [err.param,err.message,err.code,err.type].filter(x=>typeof x === 'string').join(' ');
      } else if (typeof err === 'string') message = err;
    } catch { /* Plain text diagnostic. */ }
    return message.toLowerCase().split(/[^a-z0-9_]+/).includes(field.toLowerCase()) &&
      /unrecognized|unsupported|not[ _-](?:allowed|supported|permitted)|unknown|invalid|unexpected|不支持|无法识别|无效|未知参数/i.test(message);
  } catch { return false; }
  finally { clearTimeout(timer); void reader.cancel().catch(() => {}); }
}

/**
 * 给某个模型商的出站 fetch 加上「关闭思考」。provider 为 undefined(不认识的接口)时原样透传。
 * 只改 POST /chat/completions 的 JSON 请求体,其它请求(/models、语音)不动。
 */
export function thinkingOffFetch(provider: ByokProviderId | undefined, base: typeof fetch): typeof fetch {
  if (!provider) return base;
  return async (input, init) => {
    const url = urlOf(input);
    if (init?.method !== 'POST' || typeof init.body !== 'string' || !isChatCompletions(url)) return base(input, init);

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(init.body);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base(input, init);
      body = parsed as Record<string, unknown>;
    } catch {
      return base(input, init);
    }
    const model = typeof body.model === 'string' ? body.model : '';
    const rule = thinkingOffRule(provider, model);
    if (!rule || rule.field in body) return base(input, init);

    let origin = '';
    try { origin = new URL(url).origin; } catch { /* isChatCompletions 已校验过 */ }
    const memoKey = `${provider}|${origin}|${model}`;
    const until = rejected.get(memoKey);
    if (until && Date.now() < until) return base(input, init);
    rejected.delete(memoKey);

    const res = await base(input, { ...init, body: JSON.stringify({ ...body, [rule.field]: rule.value }) });
    if (res.status !== 400 && res.status !== 422) return res;

    if (init.signal?.aborted || !await rejectsField(res, rule.field) || init.signal?.aborted) return res;

    // 不带参数重发(原请求体)。重发成功才记住:请求本身别的地方错了时重发也会失败,不能因此认定是这个参数的锅。
    await res.body?.cancel().catch(() => undefined);
    const retry = await base(input, init);
    if (retry.ok) {
      if (rejected.size >= REJECTED_MAX) rejected.delete(rejected.keys().next().value!);
      rejected.set(memoKey, Date.now() + 15 * 60_000);
    }
    return retry;
  };
}

/**
 * 有些模型(MiniMax-M2 系列等)把思考过程用 <think>…</think> 直接写在正文里。去掉这些段落,
 * 返回剩下的正文和去掉的字数(算进思考字数,能力检测据此识别推理型模型)。
 * 被 max_tokens 截断、只有开头没有结尾的 <think> 段,从它开始到结尾都算思考。
 * 只有结尾没有开头的(部分模型商把开头的 <think> 吃掉了),最后一个 </think> 之前都算思考。
 */
export function stripThinkTags(text: string): { text: string; thinkChars: number } {
  if (!text.includes('<')) return { text, thinkChars: 0 };
  // Keep nested and unclosed blocks hidden. A stray closing tag means
  // the provider omitted the leading marker: discard the preceding text.
  let depth = 0;
  let last = 0;
  let thinkChars = 0;
  let out = '';
  for (const tag of text.matchAll(/<(\/?)think\s*>/gi)) {
    const segment = text.slice(last, tag.index);
    if (depth) thinkChars += segment.length;
    else out += segment;
    if (!tag[1]) depth++;
    else if (depth) depth--;
    else {
      thinkChars += out.length;
      out = '';
    }
    last = tag.index + tag[0].length;
  }
  if (depth) thinkChars += text.length - last;
  else out += text.slice(last);
  return { text: out, thinkChars };
}
