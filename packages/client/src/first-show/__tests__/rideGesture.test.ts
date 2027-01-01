// @vitest-environment jsdom
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { gestureFor, gestureLine } from '../rideGesture';
import { useRideGesture } from '../useRideGesture';
import { PauseChannel } from '../privacy';

let root: Root, bus: EventTarget;
function Sample({ page, visible, frames }: { page: string; visible: boolean; frames: boolean }) {
  const g = useRideGesture(page, true, frames, visible);
  return createElement(
    'section',
    null,
    g.shot && visible && frames ? createElement('video', { key: g.shot, ref: g.video }) : null,
    createElement('button', { onClick: g.toggle }, g.state),
    createElement('span', null, g.note),
  );
}
function draw(page = 'sheet', visible = true, frames = true) {
  act(() =>
    root.render(
      createElement(
        PauseChannel.Provider,
        { value: bus },
        createElement(Sample, { page, visible, frames }),
      ),
    ),
  );
}
const video = () => document.querySelector('video')!;
const state = () => document.querySelector('button')!.textContent;
const click = () => act(() => document.querySelector('button')!.click());
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  document.body.replaceChildren(document.createElement('div'));
  bus = new EventTarget();
  root = createRoot(document.body.firstElementChild!);
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it('maps only physical shots and changes captions exactly at each frame boundary', () => {
  expect(gestureFor('split')).toBe('give');
  expect(gestureFor('sheet')).toBe('sheet');
  for (const p of ['quiet', 'seat', 'exit', 'count', '__proto__'])
    expect(gestureFor(p)).toBeUndefined();
  for (const [name, frames] of [
    ['sheet', [14, 35, 68]],
    ['give', [21, 46]],
  ] as const) {
    for (const f of frames)
      expect(gestureLine(name, (f - 1) / 24)).not.toBe(gestureLine(name, f / 24));
    expect(gestureLine(name, NaN)).toBe(gestureLine(name, 0));
  }
});
it.each([0.12, 1.45, 3.79])(
  'releases and restores the paused position %s without a new play call',
  (t) => {
    draw();
    const old = video();
    old.currentTime = t;
    act(() => {
      bus.dispatchEvent(new Event('stop'));
    });
    expect(state()).toBe('held');
    draw('sheet', false);
    expect(old.hasAttribute('src')).toBe(false);
    expect(video()).toBeNull();
    draw();
    const next = video();
    Object.defineProperty(next, 'duration', { value: 4 });
    act(() => {
      next.dispatchEvent(new Event('loadedmetadata'));
    });
    expect(next.currentTime).toBe(t);
    expect(next.play).toHaveBeenCalledTimes(1);
    expect(state()).toBe('held');
    Object.defineProperty(next, 'readyState', { value: 4 });
    act(() => {
      next.dispatchEvent(new Event('seeked'));
    });
    click();
    expect(next.play).toHaveBeenCalledTimes(2);
  },
);
it('ignores a stale rejection after a switch, and an old element cannot affect the new one', async () => {
  let reject!: () => void;
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = () => fail(Error('late'));
      }),
  );
  draw();
  const old = video();
  draw('split');
  await act(async () => {
    reject();
    await Promise.resolve();
  });
  act(() => {
    old.dispatchEvent(new Event('error'));
  });
  expect(state()).toBe('running');
  expect(video()).not.toBe(old);
  expect(video().currentTime).toBe(0);
  draw('quiet');
  expect(video()).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});
it('an ended shot stays ended through cover and toggle', () => {
  draw();
  Object.defineProperty(video(), 'ended', { value: true });
  act(() => {
    video().dispatchEvent(new Event('ended'));
  });
  draw('sheet', false);
  draw();
  click();
  expect(state()).toBe('ended');
  expect(video().play).toHaveBeenCalledTimes(1);
});
it('falls back once on a stalled shot and keeps the restored video still', () => {
  const report = vi.fn();
  document.body.addEventListener('oz-insert-unavailable', report, { once: true });
  draw();
  act(() => vi.advanceTimersByTime(1401));
  expect(state()).toBe('failed');
  expect(report).toHaveBeenCalledTimes(1);
  draw('sheet', false, false);
  draw();
  expect(state()).toBe('held');
  expect(video().play).toHaveBeenCalledTimes(1);
});
it('does not load motion in a still trial or start playing when it is enabled later', () => {
  draw('sheet', false, false);
  expect(video()).toBeNull();
  draw();
  expect(state()).toBe('held');
  expect(video().play).not.toHaveBeenCalled();
});
