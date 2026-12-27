import { useRef, useState, useEffect, useCallback } from 'react';
import { ARCHETYPE_TO_TALKSHOW_PERSONA, type SquadAct, type SquadMember } from '@furball/shared';
import { primeAudio, playTtsFromUrl, stopTts, watchTtsCompletion } from '../utils/audioUnlock';

interface Voice {
  state: 'idle' | 'loading' | 'playing' | 'failed' | 'done';
  beat: number;
}
const idle: Voice = { state: 'idle', beat: 0 };

// A line owns exactly one source. Advancing, restarting or unmounting invalidates
// it synchronously, including during a pending play() or delayed fetch.
async function finished(url: string, signal: AbortSignal) {
  if (signal.aborted) return false;
  return new Promise<boolean>((resolve) => {
    let off: (() => void) | undefined;
    function finish(value: boolean) {
      signal.removeEventListener('abort', cancel);
      off?.();
      resolve(value);
    }
    const cancel = () => finish(false);
    signal.addEventListener('abort', cancel, { once: true });
    void playTtsFromUrl(url).then((ok) => {
      if (signal.aborted) return;
      if (!ok) return finish(false);
      off = watchTtsCompletion(url, finish);
      if (!off) finish(false);
    }, cancel);
  });
}

export function useSquadVoice(act: SquadAct, members: SquadMember[]) {
  const [voice, setVoice] = useState<Voice>(idle);
  const active = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    const job = active.current;
    if (!job) return;
    active.current = null;
    job.abort();
    stopTts();
  }, []);
  useEffect(() => cancel, [cancel]);
  function stop() {
    cancel();
    setVoice(idle);
  }
  async function start(from = 0) {
    if (active.current) return;
    const job = new AbortController();
    active.current = job;
    primeAudio();
    for (let beat = from; beat < act.beats.length; beat++) {
      if (active.current !== job) return;
      const line = act.beats[beat];
      const member = members.find((m) => m.userId === line.speakerUserId);
      const persona = member?.archetypeId
        ? (ARCHETYPE_TO_TALKSHOW_PERSONA[member.archetypeId] ?? 'qingnian')
        : 'qingnian';
      setVoice({ state: 'loading', beat });
      let url = '';
      let timer = setTimeout(() => job.abort(), 18000);
      try {
        const res = await fetch('/api/talkshow/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: line.line, persona }),
          signal: job.signal,
        });
        if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) throw Error();
        const blob = await res.blob();
        if (active.current !== job) return;
        if (!blob.size || job.signal.aborted) throw Error();
        url = URL.createObjectURL(blob);
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (active.current === job) {
            job.abort();
            stopTts();
          }
        }, 150000);
        setVoice({ state: 'playing', beat });
        if (!(await finished(url, job.signal))) throw Error();
      } catch {
        if (active.current === job) {
          cancel();
          setVoice({ state: 'failed', beat });
        }
        return;
      } finally {
        clearTimeout(timer);
        if (url) URL.revokeObjectURL(url);
      }
    }
    if (active.current === job) {
      active.current = null;
      setVoice({ state: 'done', beat: 0 });
    }
  }
  return { voice, start, stop };
}
