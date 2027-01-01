// Keep voice untouched. Some mobile engines silently ignore volume changes.
// In that case mute just the bed while the line plays, never the dialogue.
export function mixRain(el: HTMLAudioElement, speaking: boolean) {
  const target = speaking ? 0.32 : 1;
  try {
    el.volume = target;
  } catch {
    // The player's device may control hardware volume exclusively.
  }
  el.muted = speaking && Math.abs(el.volume - target) > 0.01;
  return el.muted ? 0 : el.volume;
}
