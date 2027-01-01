// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { busVoice } from '../busVoice';

function setup() {
  const host = document.createElement('span');
  const report = vi.fn();
  const voice = busVoice();
  function start(src = 'line.mp3') {
    voice.play(host, src, report);
    return host.querySelector('audio')!;
  }
  return { host, report, voice, start };
}
function playing(el: HTMLAudioElement) {
  Object.defineProperty(el, 'paused', { configurable: true, value: false });
  el.dispatchEvent(new Event('playing'));
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    Object.defineProperty(this, 'paused', { configurable: true, value: true });
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('ignores even already queued callbacks from twenty replaced lines', () => {
  const { voice, report, start } = setup();
  let a = start();
  for (let i = 0; i < 20; i++) {
    playing(a);
    const notify = [a.onerror, a.onplaying, a.onended, a.onwaiting];
    const b = start('next.mp3');
    expect(a.paused).toBe(true);
    expect(a.hasAttribute('src')).toBe(false);
    playing(b);
    report.mockClear();
    Object.defineProperty(a, 'ended', { value: true });
    for (const fn of notify) Reflect.apply(fn!, a, [new Event('stale')]);
    expect(report).not.toHaveBeenCalled();
    expect(b.paused).toBe(false);
    a = b;
  }
  voice.stop();
  expect(vi.getTimerCount()).toBe(0);
});
it('does not let repeated stalls extend the wait and supports immediate retry', () => {
  const { report, voice, start } = setup();
  const a = start();
  vi.advanceTimersByTime(7999);
  a.dispatchEvent(new Event('waiting'));
  expect(report).toHaveBeenLastCalledWith('waiting');
  vi.advanceTimersByTime(1);
  expect(report).toHaveBeenLastCalledWith('failed');
  expect(a.hasAttribute('src')).toBe(false);
  const retry = start();
  playing(retry);
  vi.advanceTimersByTime(12000);
  expect(report).toHaveBeenLastCalledWith('speaking');
  retry.dispatchEvent(new Event('waiting'));
  vi.advanceTimersByTime(8000);
  expect(report).toHaveBeenLastCalledWith('failed');
  voice.stop();
});
it('accepts a natural ending only once and ignores a pause at the same boundary', () => {
  const { report, start } = setup();
  const a = start();
  playing(a);
  a.dispatchEvent(new Event('ended'));
  expect(report).toHaveBeenLastCalledWith('speaking');
  Object.defineProperty(a, 'ended', { value: true });
  a.pause();
  for (const e of ['pause', 'ended', 'ended']) a.dispatchEvent(new Event(e));
  expect(report.mock.calls.flat()).toEqual(['waiting', 'speaking', 'listening']);
  expect(a.hasAttribute('src')).toBe(false);
});
it('leaves the new line playing on late rejection or completion after stop', async () => {
  const { voice, report, start } = setup();
  for (const rejected of [false, true]) {
    let settle!: () => void;
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(
      () =>
        new Promise<void>((ok, fail) => {
          settle = rejected ? () => fail(new Error('old')) : ok;
        }),
    );
    const a = start();
    voice.stop();
    expect(vi.getTimerCount()).toBe(0);
    const b = start();
    playing(b);
    report.mockClear();
    settle();
    await Promise.resolve();
    expect(report).not.toHaveBeenCalled();
    expect(a.paused).toBe(true);
    expect(b.paused).toBe(false);
    voice.stop();
  }
});
it('never requests audio in a hidden document or without a take', () => {
  const { report, host, voice, start } = setup();
  voice.play(host, undefined, report);
  vi.mocked(Object.getOwnPropertyDescriptor(document, 'hidden')!.get!).mockReturnValue(true);
  start();
  expect(report.mock.calls.flat()).toEqual(['failed', 'failed']);
  expect(host.childElementCount).toBe(0);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});
it('recovers from device pause, media failure and synchronous playback denial', () => {
  const { report, start } = setup();
  const a = start();
  playing(a);
  a.pause();
  a.dispatchEvent(new Event('pause'));
  expect(report).toHaveBeenLastCalledWith('interrupted');
  const b = start();
  b.dispatchEvent(new Event('error'));
  expect(report).toHaveBeenLastCalledWith('failed');
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => {
    throw new Error('blocked');
  });
  const c = start();
  expect(report).toHaveBeenLastCalledWith('failed');
  expect([a, b, c].every((el) => !el.hasAttribute('src'))).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
