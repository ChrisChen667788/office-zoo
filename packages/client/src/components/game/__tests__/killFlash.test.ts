// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import KillFlashOverlay from '../KillFlashOverlay';

const flags = vi.hoisted(() => ({reduce:false, play:vi.fn()}));
vi.mock('framer-motion', () => ({ motion:{div:'div'}, useReducedMotion:()=>flags.reduce }));
vi.mock('../../../utils/sfx', () => ({ sfx: {playKill:flags.play} }));
afterEach(()=>{ vi.useRealTimers(); vi.unstubAllGlobals(); flags.play.mockClear(); });

it.each([false,true])('React owns flash removal and successive rounds, reduced=%s', reduced => {
  flags.reduce=reduced;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  vi.useFakeTimers();
  const el=document.createElement('div'), root=createRoot(el);
  const draw=(id:number)=>act(()=>root.render(createElement(StrictMode,{},createElement(KillFlashOverlay,{triggerId:id}))));
  const visible=()=>!!el.querySelector('[data-testid="kill-flash"]');
  try {
    draw(1);draw(1);expect(visible()).toBe(!reduced);
    act(()=>{vi.advanceTimersByTime(300)});
    draw(2);
    act(()=>{vi.advanceTimersByTime(200)});
    expect(visible()).toBe(!reduced);
    act(()=>{vi.advanceTimersByTime(251)});
    expect(visible()).toBe(false);
    draw(0);draw(3);draw(0);
    expect(flags.play).toHaveBeenCalledTimes(3);
    expect(visible()).toBe(false);
  } finally { act(()=>root.unmount()); }
});
