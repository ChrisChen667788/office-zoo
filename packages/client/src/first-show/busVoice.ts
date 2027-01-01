// Never assign the next line to an element that may still have queued events.
// The live generation token follows the element, including during retries.
export type VoiceState = 'listening' | 'waiting' | 'speaking' | 'interrupted';
export function busVoice() {
  let current: HTMLAudioElement | undefined;
  let generation = 0;
  let deadline: number | undefined;
  function cancelTimer() {
    window.clearTimeout(deadline);
    deadline = undefined;
  }
  function stop() {
    ++generation;
    cancelTimer();
    const el = current;
    current = undefined;
    if (!el) return;
    el.onplaying = el.onended = el.onerror = el.onpause = el.onwaiting = null;
    el.pause();
    el.removeAttribute('src');
    el.load();
  }
  function play(
    host: HTMLElement,
    src: string | undefined,
    report: (next: VoiceState | 'failed') => void,
  ) {
    stop();
    if (!src || document.hidden) {
      report('failed');
      return;
    }
    const id = generation;
    const el = document.createElement('audio');
    el.preload = 'none';
    host.replaceChildren(el);
    current = el;
    const active = () => current === el && id === generation;
    function guard() {
      if (active()) return true;
      if (!el.paused) el.pause();
      return false;
    }
    function finish(result: 'listening' | 'interrupted' | 'failed') {
      if (!active()) return;
      stop();
      report(result);
    }
    const fail = () => finish('failed');
    const waiting = () => {
      if (!active()) return;
      report('waiting');
      if (deadline === undefined) deadline = window.setTimeout(fail, 8000);
    };
    el.onplaying = () => {
      if (!guard()) return;
      if (document.hidden || el.paused) {
        finish('interrupted');
        return;
      }
      cancelTimer();
      report('speaking');
    };
    el.onwaiting = waiting;
    el.onpause = () => {
      if (el.paused && !el.ended) finish(el.error ? 'failed' : 'interrupted');
    };
    el.onerror = fail;
    el.onended = () => {
      if (el.ended) finish('listening');
    };
    waiting();
    try {
      el.src = src;
      void el.play().then(() => {
        if (guard() && document.hidden) finish('interrupted');
      }, fail);
    } catch {
      fail();
    }
  }
  return { play, stop };
}
