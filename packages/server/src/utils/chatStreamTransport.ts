import { z } from 'zod';

// Some Chat gateways accept stream=true yet return an ordinary completion.
// Adapt only that explicit response format. Never repeat a potentially billed call.
const MAX_BYTES = 64 * 1024;
const completion = z.object({
  error: z.null().optional(),
  base_resp: z.object({ status_code: z.literal(0) }).nullish(),
  choices: z.tuple([
    z.object({
      index: z.literal(0).optional(),
      finish_reason: z.literal('stop'),
      message: z.object({
        role: z.literal('assistant'),
        content: z.string().min(1).max(16_384),
        refusal: z.null().optional(),
        function_call: z.null().optional(),
        tool_calls: z.array(z.unknown()).max(0).nullish(),
      }),
    }),
  ]),
});

async function readCompletion(response: Response, signal?: AbortSignal | null) {
  if (!response.body) throw new Error('Missing chat response');
  const reader = response.body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener('abort', cancel, { once: true });
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    signal?.throwIfAborted();
    if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error();
    for (;;) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error();
      text += decoder.decode(value, { stream: true });
    }
    const data = completion.parse(JSON.parse(text + decoder.decode()));
    return data.choices[0].message.content;
  } catch {
    cancel();
    signal?.throwIfAborted();
    // Do not relay parser diagnostics containing model text or gateway data.
    throw new Error('Invalid chat completion in streaming request');
  } finally {
    signal?.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

export function compatibleChatFetch(send: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await send(input, init);
    if (
      response.status !== 200 ||
      init?.method !== 'POST' ||
      typeof init.body !== 'string' ||
      response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
    ) {
      return response;
    }
    const url = typeof input === 'string' || input instanceof URL ? input : input.url;
    if (!new URL(url).pathname.replace(/\/+$/, '').endsWith('/chat/completions')) return response;
    try {
      if (JSON.parse(init.body)?.stream !== true) return response;
    } catch {
      return response;
    }

    const content = await readCompletion(response, init.signal);
    // The SDK consumes a single synthetic delta. Metadata, tools, reasoning
    // and untrusted response headers are intentionally excluded.
    const chunk = JSON.stringify({
      choices: [{ index: 0, delta: { role: 'assistant', content }, finish_reason: 'stop' }],
    });
    return new Response('data: ' + chunk + '\n\ndata: [DONE]\n\n', {
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  };
}
