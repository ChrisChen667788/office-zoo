import { isHosted } from './deployProfile';
import { keyMode, currentByok, serverKeyConfigured } from './aiClient';
import type { SpeechPreview } from './speechStream';

export function canStreamTurn(accept: string | undefined, turnId: string | undefined): turnId is string {
  return (
    !!turnId &&
    !!accept?.split(',').some((a) => a.trim() === 'text/event-stream') &&
    process.env.OFFICE_ZOO_HR_STREAM === '1' &&
    !isHosted() &&
    keyMode() === 'server' &&
    !currentByok() &&
    serverKeyConfigured()
  );
}

// Keep only receipts. A replay must never re-run the model or give another
// browser the previous conversation. The caller explicitly chooses a new turn.
const receipts = new Map<string, number>();
function claim(id: string) {
  const now = Date.now();
  for (const [key, expiry] of receipts) {
    if (expiry > now) break;
    receipts.delete(key);
  }
  if (receipts.has(id) || receipts.size >= 4096) return false;
  receipts.set(id, now + 120000);
  return true;
}

export function turnStream(
  turnId: string,
  client: AbortSignal,
  run: (preview: SpeechPreview) => Promise<Response>,
): Response {
  if (client.aborted) return new Response(null, { status: 499 });
  if (!claim(turnId)) return Response.json({ error: '请检查上一轮结果再发起新一轮。' }, { status: 409 });
  const closed = new AbortController();
  const signal = AbortSignal.any([client, closed.signal]);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let seq = 0,
        done = false,
        last = 0;
      const encoder = new TextEncoder();
      const send = (event: 'delta' | 'final' | 'error' | 'cancelled', data: unknown) => {
        if (done || closed.signal.aborted) return;
        const payload = { turnId, seq: ++seq, data };
        controller.enqueue(encoder.encode('event: ' + event + '\ndata: ' + JSON.stringify(payload) + '\n\n'));
        if (event !== 'delta') {
          done = true;
          controller.close();
        }
      };
      const cancel = () => send('cancelled', null);
      client.addEventListener('abort', cancel, { once: true });
      const publish = (text: string) => {
        if (signal.aborted || done || !text) return;
        const now = Date.now();
        // Send the first word immediately. Subsequent frames replace the preview.
        if (last && now - last < 45) return;
        last = now;
        send('delta', { text });
      };
      void (async () => {
        try {
          const result = await run({ publish, signal });
          if (signal.aborted || result.status === 499) {
            cancel();
            return;
          }
          const data = await result.json();
          if (!signal.aborted) send(result.ok ? 'final' : 'error', data);
        } catch {
          if (!signal.aborted) send('error', { error: '回复中断，请重新确认。' });
        } finally {
          client.removeEventListener('abort', cancel);
          if (!done && !signal.aborted) send('error', {});
        }
      })();
    },
    cancel() {
      closed.abort();
    },
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
