// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import AchievementUnlockToast from '../AchievementUnlockToast';

it('keeps the newest announcement until its own deadline and supports dismissal', () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  const award = (label:string) => act(()=> {
    window.dispatchEvent(new CustomEvent('achievement:unlocked',{ detail:{ id:label, label, desc:'完成' } }));
  });
  try {
    act(()=>root.render(React.createElement(AchievementUnlockToast)));
    award('first');
    act(()=>{vi.advanceTimersByTime(3500)});
    award('second');
    act(()=>{vi.advanceTimersByTime(800)});
    expect(host.querySelector('[role=status]')?.textContent).toContain('second');
    act(()=>{vi.advanceTimersByTime(3400)});
    expect(host.textContent).toBe('');
    award('third');
    act(()=>host.querySelector('button')!.click());
    expect(host.textContent).toBe('');
  } finally {
    act(()=>root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
