import { streamText } from 'ai';
import type { LanguageModelV2 } from '@ai-sdk/provider';
import { stripThinkTags } from './thinkingOff';
import { clampTemperature } from './aiClient';

export type SpeechPreview = {
  signal: AbortSignal;
  publish: (text: string) => void;
};

// Only show speech following an explicit marker. Unmarked replies still
// participate in normal playback once they have been fully sanitized.
const marker = '[[SAY]]';
export function publicPrefix(raw: string, final = false): string {
  const clean = stripThinkTags(raw).text.trimStart();
  if (!clean.startsWith(marker)) return final ? clean.trim() : '';
  const body = clean.slice(marker.length).trim();
  // Buffer partial opening/closing tags across arbitrary SSE boundaries.
  const visible = body.replace(/<[^>]*$/, '').trimEnd();
  return visible.length && /[\uD800-\uDBFF]$/.test(visible) ? visible.slice(0,-1) : visible;
}

export async function streamOpening(
  options: {model: LanguageModelV2; system: string; prompt: string; maxOutputTokens: number; temperature: number},
  preview: SpeechPreview, timeoutMs: number,
) {
  const signal = AbortSignal.any([preview.signal, AbortSignal.timeout(timeoutMs)]);
  signal.throwIfAborted();
  const result = streamText({
    ...options,
    prompt: options.prompt + '\nBegin the spoken line with [[SAY]]. Give only dialogue, without analysis or stage directions.',
    temperature: clampTemperature(options.temperature),
    maxRetries: 0, abortSignal: signal,
    onError: () => {}, // fullStream handles errors below without logging payloads.
  });
  let raw = '';
  let previous = '';
  let finish = false;
  for await (const part of result.fullStream) {
    signal.throwIfAborted();
    if (part.type === 'error') throw part.error;
    if (part.type === 'finish') {
      finish = part.finishReason === 'stop' || part.finishReason === 'length';
    }
    if (part.type !== 'text-delta') continue;
    raw += part.text;
    if (raw.length > 16384) throw new Error('speech too large');
    const prefix = publicPrefix(raw).slice(0, 420).replace(/[\uD800-\uDBFF]$/, '');
    if (prefix && prefix !== previous) {
      preview.publish(prefix);
      previous = prefix;
    }
  }
  signal.throwIfAborted();
  if (!finish) throw new Error('incomplete speech');
  return publicPrefix(raw, true);
}
