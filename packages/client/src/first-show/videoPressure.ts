type Frame = { totalVideoFrames: number; droppedVideoFrames: number };
// Only two successive bad windows on the same, visible, playing insert.
// Unreliable counters, an actual seek or a pause break the streak.
export function createPressureCheck() {
  let base: Frame | undefined;
  let streak = 0;
  function reset() {
    base = undefined;
    streak = 0;
  }
  function sample(frame?: Frame) {
    if (
      !frame ||
      !Number.isSafeInteger(frame.totalVideoFrames) ||
      !Number.isSafeInteger(frame.droppedVideoFrames) ||
      frame.droppedVideoFrames < 0 ||
      frame.droppedVideoFrames > frame.totalVideoFrames
    ) {
      reset();
      return false;
    }
    if (
      !base ||
      frame.totalVideoFrames < base.totalVideoFrames ||
      frame.droppedVideoFrames < base.droppedVideoFrames
    ) {
      reset();
      base = { ...frame };
      return false;
    }
    const frames = frame.totalVideoFrames - base.totalVideoFrames;
    const drops = frame.droppedVideoFrames - base.droppedVideoFrames;
    if (drops > frames) {
      reset();
      return false;
    }
    if (frames < 12) return false;
    base = { ...frame };
    streak = drops * 4 >= frames ? streak + 1 : 0;
    return streak >= 2;
  }
  return { reset, sample };
}
export function watchPressure(host: HTMLElement, onSlow: () => void) {
  const meter = createPressureCheck();
  let last: WeakRef<HTMLVideoElement> | undefined;
  let fired = false;
  function read(e: Event) {
    const el = e.target;
    if (!(el instanceof HTMLVideoElement) || !el.matches("main video.ozFilm"))
      return;
    if (el !== last?.deref()) {
      last = new WeakRef(el);
      meter.reset();
    }
    if (
      e.type !== "timeupdate" ||
      el.paused ||
      el.seeking ||
      el.ended ||
      document.hidden ||
      el.style.visibility === "hidden" ||
      !el.isConnected ||
      host.hidden
    ) {
      meter.reset();
      return;
    }
    if (fired) return;
    try {
      if (!meter.sample(el.getVideoPlaybackQuality?.())) return;
    } catch {
      meter.reset();
      return;
    }
    fired = true;
    onSlow();
  }
  const types = ["timeupdate", "pause", "seeking", "emptied", "ended"];
  types.forEach((t) => host.addEventListener(t, read, true));
  document.addEventListener("visibilitychange", meter.reset);
  return () => {
    types.forEach((t) => host.removeEventListener(t, read, true));
    document.removeEventListener("visibilitychange", meter.reset);
  };
}
