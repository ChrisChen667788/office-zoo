import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useCurtainStop } from './privacy';
import { cueFor, rideLook } from './rideLook';
import './rideLook.css';

// Completion and skip may cue a response, but neither can choose one.
// Stopping a shot is final, including when the curtain or motion settings change.
export function useRideLook(page: string, enabled: boolean, moving: boolean) {
  const scene = enabled && cueFor(page) ? page : '';
  const [sample, render] = useState({ scene: '', ms: 0 });
  const done = useRef(false);
  const timer = useRef<number>();
  const finish = useCallback(() => {
    if (!scene || done.current) return;
    done.current = true;
    window.clearTimeout(timer.current);
    render({ scene, ms: Infinity });
  }, [scene]);
  useCurtainStop(finish);
  useLayoutEffect(() => {
    done.current = false;
    if (!scene) return;
    let live = true;
    const start = performance.now();
    function step() {
      if (!live || done.current) return;
      if (document.hidden) return finish();
      const ms = performance.now() - start;
      const current = rideLook(scene, ms, true);
      if (!current?.next) return finish();
      render({ scene, ms });
      timer.current = window.setTimeout(step, Math.ceil(current.next));
    }
    function hide() {
      if (document.hidden) finish();
    }
    step();
    window.addEventListener('pagehide', finish);
    document.addEventListener('visibilitychange', hide);
    return () => {
      live = false;
      window.clearTimeout(timer.current);
      window.removeEventListener('pagehide', finish);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [finish, scene]);
  useLayoutEffect(() => {
    if (!moving) finish();
  }, [moving, finish]);
  const pose = rideLook(scene, sample.scene === scene ? sample.ms : 0, moving);
  return { pose, finish };
}
