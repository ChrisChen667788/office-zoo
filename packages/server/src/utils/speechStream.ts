import { currentAttempt } from '../usage/meter';
import { streamText } from 'ai';
import type { LanguageModelV2 } from '@ai-sdk/provider';
import { stripThinkTags } from './thinkingOff';
import { clampTemperature } from './aiClient';

export type SpeechPreview = {
  signal: AbortSignal;
  publish: (text: string) => void;
  retract?: () => void;
  dialogue?: 'hr';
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
  const hr = preview.dialogue === 'hr';
  const transcript = (value: string, end = false) => {
    // The HR role may lead with its in-character catchphrase rather than
    // the speaker label. Hold everything else until final validation.
    if (!hr) return publicPrefix(value, end);
    const marked = stripThinkTags(value).text.trimStart().replace(/^HR[：:]\s*/i, '[[SAY]]');
    if (/^(?:是这样的|公司这边|我们先核对|这份材料|我先确认|这次面谈|我们今天|关于你提到的|那您再|您刚才说|我们可以先|您好|你好|好的我|辛苦你|咱们先)[，。！？、：…\p{Script=Han}]/u.test(marked)) {
      return publicPrefix('[[SAY]]' + marked, end);
    }
    return publicPrefix(marked, end);
  };
  const result = streamText({
    ...options,
    prompt: hr ? options.prompt + '\n以“HR：”开头，接着直接说台词。只写你自己的两句话。'
      : options.prompt + '\nBegin the spoken line with [[SAY]]. Give only dialogue, without analysis or stage directions.',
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
    const prefix = transcript(raw).slice(0, 420).replace(/[\uD800-\uDBFF]$/, '');
    if (prefix && prefix !== previous) {
      preview.publish(prefix);
      currentAttempt()?.first();
      previous = prefix;
    }
  }
  signal.throwIfAborted();
  if (!finish) throw new Error('incomplete speech');
  return transcript(raw, true);
}
