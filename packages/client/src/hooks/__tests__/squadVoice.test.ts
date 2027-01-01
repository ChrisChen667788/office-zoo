// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useSquadVoice } from '../useSquadVoice';

const audio = vi.hoisted(() => ({
  playTtsFromUrl: vi.fn(),
  primeAudio: vi.fn(),
  stopTts: vi.fn(),
  watchTtsCompletion: vi.fn(),
}));
vi.mock('../../utils/audioUnlock', () => audio);

let root: ReturnType<typeof createRoot>;
let api: ReturnType<typeof useSquadVoice>;
const track = {
  index: 1,
  title: '试演',
  beats: ['第一句', '第二句'].map((line) => ({ speakerUserId: 'narrator', speakerLabel: '旁白', line })),
};
function Stage() {
  api = useSquadVoice(track, []);
  return null;
}
const request = vi.fn();
const dispose = vi.fn();
const clip = () => ({
  ok: true,
  headers: new Headers({ 'content-type': 'audio/mpeg' }),
  blob: async () => new Blob(['example']),
});
let notify: (value: boolean) => void;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:fixture', revokeObjectURL: dispose });
  vi.stubGlobal(
    'fetch',
    request.mockImplementation(async () => clip()),
  );
  audio.playTtsFromUrl.mockResolvedValue(true);
  audio.watchTtsCompletion.mockImplementation((_: string, callback: typeof notify) => {
    notify = callback;
    return () => {};
  });
  root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(Stage)));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it('waits for the end event, retries only the failed line and releases each URL', async () => {
  await act(async () => {
    void api.start();
    void api.start();
    await vi.advanceTimersByTimeAsync(6000);
  });
  expect(request).toHaveBeenCalledOnce();
  expect(api.voice).toEqual({ state: 'playing', beat: 0 });
  request.mockResolvedValueOnce({ ok: false });
  await act(async () => notify(true));
  expect(api.voice).toEqual({ state: 'failed', beat: 1 });
  await act(async () => {
    void api.start(api.voice.beat);
  });
  expect(request.mock.calls.map(([, init]) => JSON.parse(init.body).text)).toEqual([
    '第一句',
    '第二句',
    '第二句',
  ]);
  await act(async () => notify(true));
  expect(api.voice.state).toBe('done');
  expect(dispose).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});
it('cancels a pending play promise even if the browser never resolves it', async () => {
  audio.playTtsFromUrl.mockReturnValueOnce(new Promise(() => {}));
  await act(async () => {
    void api.start();
  });
  expect(api.voice.state).toBe('playing');
  await act(async () => api.stop());
  expect(api.voice.state).toBe('idle');
  expect(dispose).toHaveBeenCalledOnce();
  expect(audio.stopTts).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
it('returns to retry after a stalled response and ignores the previous beat on unmount', async () => {
  request.mockImplementationOnce(
    (_, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Error()))),
  );
  await act(async () => {
    void api.start();
    await vi.advanceTimersByTimeAsync(18001);
  });
  expect(api.voice).toEqual({ state: 'failed', beat: 0 });
  await act(async () => {
    void api.start();
  });
  await act(async () => root.render(null));
  await act(async () => notify(true));
  expect(request).toHaveBeenCalledTimes(2);
  expect(dispose).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
