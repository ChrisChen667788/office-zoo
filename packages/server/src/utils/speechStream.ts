import { currentAttempt } from '../usage/meter';
import { streamText } from 'ai';
import type { LanguageModelV2 } from '@ai-sdk/provider';
import { stripThinkTags } from './thinkingOff';
import { clampTemperature } from './aiClient';

export type SpeechPreview = {
  signal: AbortSignal;
  publish: (text: string) => void;
  retract?: () => void;
};

// Only show speech following an explicit marker. Unmarked replies still
// participate in normal playback once they have been fully sanitized.
const marker = '[[SAY]]';
export function publicPrefix(raw: string, final = false): string {
  const clean = stripThinkTags(raw).text.trimStart();
  const marked = clean.startsWith(marker);
  if (!marked && (!final || marker.startsWith(clean.trim()))) return '';
  const body = (marked ? clean.slice(marker.length) : clean).trim();
  // Do not cut off normal comparisons such as "x < 5" or a complete
  // sentence after one. Only withhold a prefix of a reasoning tag.
  const visible = body.replace(/<\/?(?:t|th|thi|thin|think\s*)?$/i, '').trimEnd();
  return visible.replace(/[\uD800-\uDBFF]$/, '');
}

export async function streamOpening(
  options: {model: LanguageModelV2; system: string; prompt: string; maxOutputTokens: number; temperature: number},
  preview: SpeechPreview, timeoutMs: number,
) {
  const lifetime = new AbortController();
  const signal = AbortSignal.any([preview.signal, AbortSignal.timeout(timeoutMs), lifetime.signal]);
  try {
    return await readOpening(options, preview, signal);
  } catch (error) {
    lifetime.abort();
    throw error;
  }
}

async function readOpening(
  options: Parameters<typeof streamOpening>[0], preview: SpeechPreview, signal: AbortSignal,
) {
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
      currentAttempt()?.tokens(part.totalUsage);
      finish = part.finishReason === 'stop';
    }
    if (part.type !== 'text-delta') continue;
    raw += part.text;
    if (raw.length > 16384) throw new Error('speech too large');
    const prefix = publicPrefix(raw).slice(0, 420).replace(/[\uD800-\uDBFF]$/, '');
    if (prefix && prefix !== previous) {
      preview.publish(prefix);
      currentAttempt()?.first();
      previous = prefix;
    }
  }
  signal.throwIfAborted();
  if (!finish) throw new Error('incomplete speech');
  return publicPrefix(raw, true);
}
