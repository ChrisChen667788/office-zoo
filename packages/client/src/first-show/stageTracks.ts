import { useCallback, useEffect, useRef, useState } from 'react';
import { captions } from './performance';
import { cueAt } from './story';
import type { Language } from './translation';

const endpoint = '/api/media/meeting-light/';
const digestPattern = /^[a-f0-9]{64}$/;
export const reviewed = import.meta.env.VITE_OZ_STAGE_REVIEW === '1';
type Words = readonly (string | null)[];
type Tracks = { voice: string | null; en: Words; until: number };
type Phase = 'loading' | 'ready' | 'unavailable';
export async function fingerprint(data: BufferSource) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
const timings = captions.map(({ index, at, end, text }) => [index, at, end, text]);
export function acceptedTracks(input: unknown, source: string, start: number): Tracks {
  const v = input as Record<string, unknown>;
  if (
    !v ||
    v.format !== 'oz-tracks-1' ||
    !digestPattern.test(source) ||
    v.source !== source ||
    !Number.isSafeInteger(v.duration) ||
    Number(v.duration) > 5000 ||
    Number(v.duration) <= 0 ||
    (v.voice !== null && (typeof v.voice !== 'string' || !digestPattern.test(v.voice))) ||
    !Array.isArray(v.en) ||
    v.en.length !== captions.length
  )
    throw Error('edition');
  const en = v.en.map((x) =>
    typeof x === 'string' &&
    x.trim() &&
    x.length <= 400 &&
    !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(x)
      ? x
      : null,
  );
  return { voice: v.voice as string | null, en, until: start + Number(v.duration) };
}
export function translatedBeat(words: Words, at: number, final: boolean) {
  if (final) {
    const end = words.slice(-2);
    return end.length === 2 && end.every(Boolean) ? end.join(' ') : '';
  }
  return at >= captions[0].at && Number.isFinite(at) ? words[cueAt(captions, at)] || '' : '';
}
export function effectiveLanguage(request: Language, translation: string, source: string): Language {
  return (request === 'en' || request === 'both') && !translation && !!source ? 'zh' : request;
}
export async function voiceBlob(id: string, signal: AbortSignal) {
  if (!digestPattern.test(id)) throw Error('id');
  const response = await fetch(endpoint + 'voice?revision=' + id, {
    cache: 'no-store',
    signal,
    redirect: 'error',
  });
  if (
    response.status !== 200 ||
    response.headers.get('X-Stage-Revision') !== id ||
    response.headers.get('content-type')?.split(';')[0] !== 'audio/mpeg'
  )
    throw Error('unavailable');
  const buffer = await response.arrayBuffer();
  if (!buffer.byteLength || buffer.byteLength > 8 * 1024 * 1024 || (await fingerprint(buffer)) !== id)
    throw Error('changed');
  return new Blob([buffer], { type: 'audio/mpeg' });
}

// One short-lived permission for the entire original recording. Missing beats
// can fall back individually in text. Audio never splices in a second speaker.
export function useStageTracks(playing: boolean, onLoss: () => void) {
  const [phase, setPhase] = useState<Phase>(reviewed ? 'loading' : 'ready');
  const [current, set] = useState<Tracks>();
  const active = useRef<Tracks | undefined>(undefined);
  const counter = useRef(0),
    controller = useRef<AbortController | null>(null);
  const drop = useCallback(() => {
    if (active.current?.voice) onLoss();
    active.current = undefined;
    set(undefined);
    setPhase('unavailable');
  }, [onLoss]);
  const invalidate = useCallback(() => {
    // Invalidate first: even an already fulfilled response may still be parsing.
    counter.current++;
    controller.current?.abort();
    controller.current = null;
    drop();
  }, [drop]);
  const refresh = useCallback(async () => {
    if (!reviewed) return;
    if (document.hidden || navigator.onLine === false) {
      invalidate();
      return;
    }
    const seq = ++counter.current;
    controller.current?.abort();
    const job = new AbortController();
    controller.current = job;
    const start = performance.now();
    const timer = setTimeout(() => job.abort(), 3500);
    try {
      const [res, source] = await Promise.all([
        fetch(endpoint + 'availability', {
          signal: job.signal,
          cache: 'no-store',
          redirect: 'error',
        }),
        fingerprint(new TextEncoder().encode(JSON.stringify(timings))),
      ]);
      if (!res.ok) throw Error();
      const next = acceptedTracks(await res.json(), source, start);
      if (seq !== counter.current) return;
      if (next.until <= performance.now() || job.signal.aborted || document.hidden) throw Error();
      if (active.current?.voice && active.current.voice !== next.voice) onLoss();
      active.current = next;
      set(next);
      setPhase('ready');
      return next;
    } catch {
      if (seq === counter.current) drop();
    } finally {
      clearTimeout(timer);
      if (seq === counter.current) controller.current = null;
    }
  }, [drop, onLoss, invalidate]);
  useEffect(() => {
    if (!reviewed) return;
    const restore = () => {
      if (!document.hidden && !controller.current && !active.current) void refresh();
    };
    const hide = () => {
      if (document.hidden) invalidate();
      else restore();
    };
    restore();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('offline', invalidate);
    window.addEventListener('online', restore);
    window.addEventListener('pagehide', invalidate);
    window.addEventListener('pageshow', restore);
    return () => {
      counter.current++;
      controller.current?.abort();
      controller.current = null;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('offline', invalidate);
      window.removeEventListener('online', restore);
      window.removeEventListener('pagehide', invalidate);
      window.removeEventListener('pageshow', restore);
    };
  }, [refresh, invalidate]);
  useEffect(() => {
    if (!reviewed || !current) return;
    const left = current.until - performance.now();
    const expiry = setTimeout(
      () => {
        if (active.current === current) drop();
      },
      Math.max(0, left),
    );
    const renew = setTimeout(
      () => {
        if (active.current === current && !controller.current) void refresh();
      },
      Math.min(playing ? 1500 : 3500, Math.max(500, left - 900)),
    );
    return () => {
      clearTimeout(expiry);
      clearTimeout(renew);
    };
  }, [current, playing, refresh, drop]);
  const permits = (id: string) =>
    !!active.current && active.current.voice === id && active.current.until > performance.now();
  return { current, phase, refresh, permits };
}
