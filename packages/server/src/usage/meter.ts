import { AsyncLocalStorage } from 'node:async_hooks';
import { DATA_DIR } from '../utils/dataDir';
import { anonymousId, finish, reserve, safeModel, type Mode, type Result, type Ticket } from './ledger';

// Explicit opt-in. A typo after opt-in must not silently disable guarding.
export function guarded() {
  const value = process.env.OFFICE_ZOO_USAGE;
  return value !== undefined && value !== '' && value !== '0';
}
export function httpMode(path: string): Mode {
  switch (path.split('/')[2]) {
    case 'talkshow':
      return 'talkshow';
    case 'fired':
      return 'fired';
    case 'squad':
      return 'squad';
    case 'bar':
      return 'bar';
    case 'llm':
      return 'check';
    default:
      return 'other';
  }
}
const sessions = new WeakMap<object, string>();
type Context = { usageMode?: Mode };
function identify(ctx?: Context) {
  const session = (ctx && sessions.get(ctx)) || anonymousId();
  if (ctx) sessions.set(ctx, session);
  return { session, mode: ctx?.usageMode ?? ('other' as Mode) };
}
const amount = (n: unknown) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 1e9 ? n : null;
type Outcome = Result['outcome'];
export function rejection(code: number): Outcome {
  if (code === 2056) return 'quota2056';
  if (code === 429 || code === 402 || code === 1008) return 'limit';
  return [400, 401, 403, 404, 422, 2061, 2013].includes(code) ? 'rejected' : 'uncertain';
}

function begin(request: Ticket) {
  if (process.env.OFFICE_ZOO_USAGE !== '1') throw new Error('Check metering configuration');
  const ref = reserve(DATA_DIR, request);
  const start = performance.now();
  const elapsed = () => Math.max(0, Math.round(performance.now() - start));
  let closed = false;
  let first: number | null = null;
  let usage: Pick<Result, 'input' | 'output' | 'cached'> = {};
  return {
    first() {
      first ??= elapsed();
    },
    tokens(v?: { inputTokens?: number; outputTokens?: number; cachedInputTokens?: number }) {
      usage = {
        input: amount(v?.inputTokens),
        output: amount(v?.outputTokens),
        cached: amount(v?.cachedInputTokens),
      };
    },
    end(outcome: Outcome, billed?: unknown, audioMs?: unknown) {
      if (closed) return;
      closed = true;
      try {
        finish(DATA_DIR, ref, {
          outcome,
          elapsed: elapsed(),
          first,
          ...usage,
          billed: amount(billed),
          audioMs: amount(audioMs),
        });
      } catch {
        // Leave the reservation intact for manual settlement. Never retry a
        // write by repeating the upstream request, even after a disk error.
        console.warn('[usage] settlement unavailable');
      }
    },
  };
}

export function beginVoice(ctx: Context | undefined, model: string, text: string) {
  return begin({
    ...identify(ctx),
    job: anonymousId(),
    attempt: 1,
    task: 'TTS',
    chars: Array.from(text).length,
    model: safeModel(model),
  });
}

type Run = {
  scope?: ReturnType<typeof identify>;
  task: Ticket['task'];
  job: string;
  attempt: number;
  active?: ReturnType<typeof begin>;
};
const calls = new AsyncLocalStorage<Run>();
export function currentAttempt() {
  return calls.getStore()?.active;
}

// At the transport boundary so a 400/422 field compatibility retry is a
// separate reservation, even with SDK retries disabled.
export async function sendHostChat(
  ctx: Context | undefined,
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
) {
  if (!guarded()) return fetch(input, init);
  init?.signal?.throwIfAborted();
  const run = calls.getStore();
  if (!run || init?.method !== 'POST' || typeof init.body !== 'string') throw new Error('Missing call scope');
  const model = safeModel(JSON.parse(init.body).model);
  const ref = begin({
    ...(run.scope ??= identify(ctx)),
    task: run.task,
    job: run.job,
    attempt: ++run.attempt,
    model,
    chars: null,
  });
  run.active = ref;
  const res = await fetch(input, { ...init, redirect: 'error' });
  if (!res.ok) ref.end(rejection(res.status));
  return res;
}

export async function measureChat<T>(
  task: Ticket['task'],
  op: () => Promise<T>,
  nonempty: (result: T) => boolean,
) {
  if (!guarded()) return op();
  const run: Run = { task, job: anonymousId(), attempt: 0 };
  return calls.run(run, async () => {
    try {
      const result = await op();
      run.active?.end(nonempty(result) ? 'ok' : 'empty');
      return result;
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      run.active?.end(
        name === 'AbortError' ? 'cancelled' : name === 'TimeoutError' ? 'timeout' : 'uncertain',
      );
      throw error;
    }
  });
}
