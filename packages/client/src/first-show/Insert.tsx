import { useEffect, useLayoutEffect, useRef } from 'react';
import { clips } from './clips';

// The master is never attached to the insert. If a shot is not ready the original
// still remains visible. Late playback cannot seek, pause or restart the master.
export function Insert({
  name,
  time,
  run = true,
  speed = 1,
  prepare = false,
}: {
  name: keyof typeof clips;
  time?: number;
  run?: boolean;
  speed?: number;
  prepare?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const source = clips[name];
  const invalid = useRef(false);
  const sync = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const v = ref.current;
    if (!v || !source) return;
    invalid.current = false;
    let ended = false;
    let decoded = false;
    let lastJump = -Infinity;
    let lastTime: number | undefined;
    // A pending play() is rejected if the master buffers or pauses before
    // the first decoded frame. Ignore only rejections from obsolete starts.
    let transport = 0;
    const pause = () => {
      if (!v.paused) {
        transport++;
        v.pause();
      }
    };
    const fail = (cause?:Event) => {
      if(invalid.current) return;
      invalid.current = true;
      v.style.opacity = '0';
      v.pause();
      if (!document.hidden && cause?.type!=='pagehide' && v.isConnected)
        v.dispatchEvent(new Event('oz-insert-unavailable',{bubbles:true}));
    };
    const hide = () => {
      if (document.hidden) fail();
    };
    const finish = () => {
      ended = true;
    };
    const show = () => {
      if (invalid.current || latest.current.prepare || document.hidden || v.seeking || v.readyState < 2) return;
      decoded = true;
      const at = latest.current.at;
      if (at !== undefined && Math.abs(v.currentTime - at) > 0.14) return;
      v.style.opacity = '1';
    };
    const wait = () => {
      if (v.readyState < 2) v.style.opacity = '0';
    };
    v.addEventListener('waiting', wait);
    v.muted = true;
    v.addEventListener('error', fail);
    v.addEventListener('ended', finish);
    v.addEventListener('playing', show);
    const seeked = () => {
      if (!latest.current.play) sync.current();
      show();
    };
    v.addEventListener('seeked', seeked);
    v.addEventListener('loadeddata', show);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', fail);
    const start = performance.now();
    // A paused scrub has no moving master to catch up to. Allow a slow first
    // decode, but keep the short deadline for an actively playing scene.
    const budget = () => latest.current.play || latest.current.prepare ? 1200 : 3600;
    const late = () => {
      if (performance.now() - start > budget()) fail();
      else sync.current();
    };
    v.addEventListener('loadedmetadata', late);
    let timeout = 0;
    const checkLoad = () => {
      if (ended || decoded || invalid.current || v.readyState >= 2) return;
      const remaining = budget() - (performance.now() - start);
      if (remaining <= 0) fail();
      else timeout = window.setTimeout(checkLoad, Math.min(remaining + 20, 300));
    };
    timeout = window.setTimeout(checkLoad, 1250);
    v.src = source;
    let pending = false;
    let holding = false;
    let alive = true;
    sync.current = () => {
      if (invalid.current || document.hidden || !alive) return;
      const { play, at, rate } = latest.current;
      if (!play) pause();
      if (latest.current.prepare) {
        v.style.opacity = '0';
        return;
      }
      if (ended && (at === undefined || (play && at > 3.85))) return;
      const target = at === undefined ? 0 : Math.min(at, Math.max(0, (v.duration || 4) - 1 / 48));
      const drift = at === undefined ? 0 : target - v.currentTime;
      const now = performance.now();
      const scrub = lastTime !== undefined && at !== undefined &&
        (at < lastTime - 0.045 || at > lastTime + 0.23);
      if (v.readyState >= 1) lastTime = at;
      // Seeking on every late frame starves H.264 decoders of the next
      // keyframe. Hard-seek a real scrub; recover normal decoder latency by
      // nudging this muted clip alone. Keep the still during large misses.
      if (at !== undefined && Math.abs(drift) > 0.14) v.style.opacity = '0';
      if (
        at !== undefined && v.readyState >= 1 && !v.seeking &&
        Math.abs(drift) > (play ? 0.085 : 0.019) &&
        (!play || scrub || (Math.abs(drift) > 0.55 && now - lastJump > 800))
      ) {
        ended = false;
        lastJump = now;
        try {
          v.currentTime = target;
        } catch {
          fail();
          return;
        }
      }
      if (at !== undefined && Math.abs(drift) <= 0.14 && v.style.opacity !== '1' && v.readyState >= 2)
        show();
      // The audio clock can briefly freeze immediately after a scrub.
      // Never run ahead into a gesture while the spoken cue is pending.
      if (
        at !== undefined &&
        play &&
        !v.seeking &&
        v.currentTime - at > (holding ? 0.012 : 0.064)
      ) {
        holding = true;
        pause();
        return;
      }
      holding = false;
      const boost = !play || drift < 0.035 ? 1 : drift < 0.08 ? 1.08 : drift < 0.17 ? 1.3 : 1.6;
      const speed = rate * boost;
      if (Math.abs(v.playbackRate - speed) > 0.005) v.playbackRate = speed;
      if (play && !ended && v.paused && !pending) {
        const token = ++transport;
        pending = true;
        void v
          .play()
          .then(
            () => {
              if (!alive || !latest.current.play || invalid.current) v.pause();
            },
            () => {
              if (alive && token === transport && !holding && latest.current.play) fail();
            },
          )
          .finally(() => {
            pending = false;
          });
      }
    };
    // React may skip rendering when the media timestamp stays identical.
    let frame = 0;
    const watch = () => {
      if (!alive || invalid.current) return;
      if (latest.current.play) sync.current();
      frame = requestAnimationFrame(watch);
    };
    if (latest.current.at !== undefined) frame = requestAnimationFrame(watch);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      v.removeEventListener('waiting', wait);
      window.clearTimeout(timeout);
      v.removeEventListener('error', fail);
      v.removeEventListener('ended', finish);
      v.removeEventListener('playing', show);
      v.removeEventListener('loadeddata', show);
      v.removeEventListener('seeked', seeked);
      v.removeEventListener('loadedmetadata', late);
      window.removeEventListener('pagehide', fail);
      document.removeEventListener('visibilitychange', hide);
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [source]);
  const latest = useRef({ at: time, play: run, rate: speed, prepare });
  useLayoutEffect(() => {
    latest.current = { play: run, at: time, rate: speed, prepare };
    sync.current();
  }, [source, run, time, speed, prepare]);
  return source ? (
    <video
      ref={ref}
      muted
      playsInline
      disablePictureInPicture
      tabIndex={-1}
      preload="auto"
      style={{ visibility: prepare ? 'hidden' : 'visible' }}
      data-reel={name}
      className="ozFilm"
      aria-hidden="true"
    />
  ) : null;
}
export function useMotionPermission(change: (value: boolean) => void) {
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => change(!media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [change]);
}
