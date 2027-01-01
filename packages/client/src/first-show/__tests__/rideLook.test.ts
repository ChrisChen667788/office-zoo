// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect, beforeEach, afterEach, it, vi } from 'vitest';
import { PauseChannel } from '../privacy';
import { cueFor, rideLook } from '../rideLook';
import { useRideLook } from '../useRideLook';
import { story } from '../story';

let root: Root, bus: EventTarget;
function Shot({ page, moving, enabled }: { page: string; moving: boolean; enabled: boolean }) {
  const { pose, finish } = useRideLook(page, enabled, moving);
  return createElement('button', { onClick: finish }, pose?.phase ?? 'none');
}
function mount(page: string, moving = true, enabled = true) {
  act(() =>
    root.render(
      createElement(
        PauseChannel.Provider,
        { value: bus },
        createElement(Shot, { page, moving, enabled }),
      ),
    ),
  );
}
function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.replaceChildren(document.createElement('div'));
  root = createRoot(document.body.firstElementChild!);
  bus = new EventTarget();
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it.each(['doubt', 'count', 'choice'])(
  'shows the look before offering the answer cue for %s',
  (page) => {
    const cue = cueFor(page)!;
    expect(rideLook(page, -2, true)?.next).toBe(cue.at);
    expect(rideLook(page, NaN, true)?.phase).toBe('reply');
    expect(rideLook(page, 0, false)?.phase).toBe('reply');
    mount(page);
    tick(cue.at - 1);
    expect(document.body.textContent).toBe('paper');
    tick(1);
    expect(document.body.textContent).toBe('eyes');
    tick(cue.ready - cue.at);
    expect(document.body.textContent).toBe('reply');
    expect(vi.getTimerCount()).toBe(0);
  },
);
it.each(['skip', 'curtain', 'background', 'still'])('does not replay eyes after %s', (kind) => {
  mount('doubt');
  tick(180);
  if (kind === 'still') mount('doubt', false);
  else
    act(() => {
      if (kind === 'skip') for (let n = 0; n < 3; n++) document.querySelector('button')!.click();
      if (kind === 'curtain') bus.dispatchEvent(new Event('stop'));
      if (kind === 'background') window.dispatchEvent(new Event('pagehide'));
    });
  expect(vi.getTimerCount()).toBe(0);
  expect(document.body.textContent).toBe('reply');
  mount('doubt');
  tick(310);
  expect(document.body.textContent).toBe('reply');
});
it('a quiet or exit decision clears pending ticks, and a new question has its own clock', () => {
  mount('doubt');
  tick(450);
  mount('count');
  tick(32);
  expect(document.body.textContent).toBe('paper');
  for (const stop of ['quiet', 'exit']) {
    mount('choice');
    tick(625);
    mount(stop);
    expect(vi.getTimerCount()).toBe(0);
    tick(5000);
    expect(document.body.textContent).toBe('none');
  }
});
it('does not infer a target from identifiers or data outside the public beat', () => {
  for (const page of [...Object.keys(story), 'constructor', '__proto__', 'zhou-yu', '']) {
    if (['doubt', 'count', 'choice'].includes(page)) continue;
    expect(rideLook(page, 0, true)).toBeNull();
  }
  mount('doubt', true, false);
  expect(document.body.textContent).toBe('none');
  expect(vi.getTimerCount()).toBe(0);
});
