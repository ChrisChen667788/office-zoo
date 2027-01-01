import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { clips } from './clips';
import { gestureFor, gestureLine } from './rideGesture';
import { useCurtainStop } from './privacy';
import './rideGesture.css';

type Transport = 'running' | 'held' | 'ended' | 'failed';
type Control = { stop: () => void; toggle: () => void };
const idle: Control = { stop() {}, toggle() {} };

// The privacy cover and lighter views release the decoder. Keep only a
// per-scene cursor in memory. WebKit may seek a hidden player to a keyframe.
export function useRideGesture(page: string, enabled: boolean, frames: boolean, visible: boolean) {
  const shot = enabled ? gestureFor(page) : undefined;
  const video = useRef<HTMLVideoElement>(null);
  const control = useRef<Control>(idle);
  const cursor = useRef({ at: 0, state: 'running' as Transport });
  const [state, show] = useState<Transport>('running');
  const [note, describe] = useState('');
  const hold = useCallback(() => control.current.stop(), []);
  useCurtainStop(hold);
  useLayoutEffect(() => {
    const first = frames && visible && !document.hidden ? 'running' : 'held';
    cursor.current = { at: 0, state: first };
    describe(shot ? gestureLine(shot, 0) : '');
    show(first);
  }, [shot]);
  useLayoutEffect(() => {
    if (!shot || !frames || !visible || !video.current) return;
    const v = video.current;
    const reel = shot;
    const point = cursor.current;
    let alive = true,
      token = 0,
      watch = 0,
      hydrating = point.at > 0,
      loaded = false;
    function update(next: Transport) {
      point.state = next;
      show(next);
    }
    const mark = () => {
      if (!alive || hydrating || !Number.isFinite(v.currentTime)) return;
      point.at = Math.max(point.at, v.currentTime);
      describe(gestureLine(shot, point.at));
    };
    // Use the decoder's presentation timestamp where available. Avoid
    // timer-driven captions that drift while the video stalls.
    let frame: number | undefined;
    function unsample() {
      if (frame !== undefined) v.cancelVideoFrameCallback?.(frame);
      frame = undefined;
    }
    function sample() {
      if (!v.requestVideoFrameCallback || frame !== undefined) return;
      frame = v.requestVideoFrameCallback((_, metadata) => {
        frame = undefined;
        if (!alive || point.state !== 'running' || document.hidden || hydrating) return;
        if (Number.isFinite(metadata.mediaTime)) describe(gestureLine(reel, metadata.mediaTime));
        sample();
      });
    }
    const freeze = () => {
      if (!alive || point.state !== 'running') return;
      token++;
      unsample();
      window.clearTimeout(watch);
      v.pause();
      mark();
      update(v.ended ? 'ended' : 'held');
    };
    function fail() {
      if (!alive || point.state === 'failed' || point.state === 'ended') return;
      freeze();
      update('failed');
      v.style.opacity = '0';
      if (v.isConnected && !document.hidden)
        v.dispatchEvent(new Event('oz-insert-unavailable', { bubbles: true }));
    }
    function play() {
      if (!alive || document.hidden || (point.state !== 'held' && point.state !== 'running'))
        return;
      if (hydrating) {
        update('running');
        window.clearTimeout(watch);
        watch = window.setTimeout(() => {
          if (alive && hydrating && point.state === 'running') fail();
        }, 1600);
        return;
      }
      const request = ++token;
      update('running');
      watch = window.setTimeout(() => {
        if (request === token && v.readyState < 2) fail();
      }, 1400);
      try {
        void v.play().then(
          () => {
            if (!alive || point.state !== 'running' || document.hidden) v.pause();
          },
          () => {
            if (alive && request === token && point.state === 'running') fail();
          },
        );
      } catch {
        fail();
      }
    }
    const reveal = () => {
      if (!alive || v.seeking || v.readyState < 2 || document.hidden || point.state === 'failed')
        return;
      if (hydrating && v.currentTime + 0.04 < point.at) return;
      const resume = hydrating && point.state === 'running';
      hydrating = false;
      if (resume) {
        window.clearTimeout(watch);
        play();
      }
      v.style.opacity = '1';
      mark();
    };
    function restore() {
      if (!alive || loaded) return;
      loaded = true;
      if (!hydrating) return;
      try {
        v.currentTime = Math.min(point.at, Math.max(0, v.duration - 1 / 48));
      } catch {
        fail();
      }
    }
    function ended() {
      if (!alive || !v.ended || point.state === 'failed') return;
      mark();
      token++;
      unsample();
      window.clearTimeout(watch);
      update('ended');
    }
    function visibility() {
      if (document.hidden) freeze();
      else reveal();
    }
    const playing = () => {
      if (point.state !== 'running' || document.hidden) v.pause();
      else sample();
      reveal();
    };
    const events = {
      loadedmetadata: restore,
      loadeddata: reveal,
      seeked: reveal,
      playing,
      timeupdate: () => {
        if (frame === undefined) mark();
      },
      ended,
      error: fail,
    };
    control.current = {
      stop: freeze,
      toggle() {
        if (point.state === 'running') freeze();
        else if (point.state === 'held') play();
      },
    };
    for (const [event, fn] of Object.entries(events)) v.addEventListener(event, fn);
    window.addEventListener('pagehide', freeze);
    document.addEventListener('visibilitychange', visibility);
    v.muted = true;
    v.style.opacity = '0';
    const url = clips[shot];
    if (!url) fail();
    else {
      if (point.state === 'failed') update('held');
      v.src = url;
      if (point.state === 'running') play();
    }
    return () => {
      mark();
      if (point.state === 'running') point.state = 'held';
      alive = false;
      token++;
      unsample();
      window.clearTimeout(watch);
      control.current = idle;
      for (const [event, fn] of Object.entries(events)) v.removeEventListener(event, fn);
      window.removeEventListener('pagehide', freeze);
      document.removeEventListener('visibilitychange', visibility);
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [shot, frames, visible]);
  useLayoutEffect(() => {
    if (!visible) hold();
    if (!frames || !visible) show(cursor.current.state);
  }, [visible, frames, hold]);
  return { shot, video, state, note, hold, toggle: () => control.current.toggle() };
}
