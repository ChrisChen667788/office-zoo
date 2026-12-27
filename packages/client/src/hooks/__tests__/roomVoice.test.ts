// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRoomVoice, useRoomVoice } from '../useRoomVoice';

const io = vi.hoisted(() => ({
  hasBrowserTTS: vi.fn(),
  isAudioUnlocked: vi.fn(),
  playTtsFromUrl: vi.fn(),
  speakViaBrowserTTS: vi.fn(),
  stopTts: vi.fn(),
}));
vi.mock('../../utils/audioUnlock', () => io);
const first = { playerId: 'a', role: 'medic_cat', text: '我在。' };
beforeEach(() => {
  vi.useFakeTimers();
  io.hasBrowserTTS.mockReturnValue(true);
  io.playTtsFromUrl.mockResolvedValue(true);
  io.speakViaBrowserTTS.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('reads a short line immediately when the server has no audio', async () => {
  const voice = createRoomVoice();
  voice.start('a');
  voice.queue(first);
  await voice.deliver('a');
  expect(io.speakViaBrowserTTS).toHaveBeenCalledWith(first.text, {
    genderHint: 'female',
    reportFailure: true,
  });
  await voice.deliver('a');
  await voice.deliver('a', 'late');
  await vi.advanceTimersByTimeAsync(8000);
  expect(io.speakViaBrowserTTS).toHaveBeenCalledOnce();
  expect(io.playTtsFromUrl).not.toHaveBeenCalled();
});

it('lets server audio win and ignores earlier / repeated deliveries', async () => {
  const voice = createRoomVoice();
  voice.queue(first);
  await voice.deliver('b', 'wrong');
  expect(voice.finish('b')).toBe(false);
  await voice.deliver('a', 'audio');
  await voice.deliver('a', 'duplicate');
  await vi.advanceTimersByTimeAsync(5000);
  expect(io.playTtsFromUrl.mock.calls).toEqual([['audio']]);
  expect(io.speakViaBrowserTTS).not.toHaveBeenCalled();
  expect(voice.finish('a')).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it('handles an older server without a negative acknowledgement', async () => {
  const voice = createRoomVoice();
  voice.queue(first);
  await vi.advanceTimersByTimeAsync(4499);
  expect(io.speakViaBrowserTTS).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(io.speakViaBrowserTTS).toHaveBeenCalledOnce();
});

it('does not discard late remote audio on devices without native speech', async () => {
  io.hasBrowserTTS.mockReturnValue(false);
  const voice = createRoomVoice();
  voice.queue(first);
  await vi.advanceTimersByTimeAsync(5000);
  await voice.deliver('a', 'server');
  expect(io.playTtsFromUrl).toHaveBeenCalledOnce();
  expect(io.speakViaBrowserTTS).not.toHaveBeenCalled();
});

it('accepts a late clip once after the legacy timer hits device denial', async () => {
  io.speakViaBrowserTTS.mockRejectedValueOnce(new Error('blocked'));
  const voice = createRoomVoice();
  voice.queue(first);
  await vi.advanceTimersByTimeAsync(5000);
  await voice.deliver('a');
  await voice.deliver('a', 'server');
  await voice.deliver('a', 'duplicate');
  expect(io.playTtsFromUrl.mock.calls).toEqual([['server']]);
  expect(io.speakViaBrowserTTS).toHaveBeenCalledOnce();
});

it.each(['end', 'leave', 'new line'])('ignores a rejected play() after %s', async (action) => {
  let fail!: () => void;
  io.playTtsFromUrl.mockImplementationOnce(
    () =>
      new Promise<boolean>((r) => {
        fail = () => r(false);
      }),
  );
  const blocked = vi.fn();
  const voice = createRoomVoice(blocked);
  voice.queue(first);
  const playing = voice.deliver('a', 'old');
  if (action === 'leave') voice.cancel();
  else if (action === 'end') voice.finish('a');
  else voice.queue({ ...first, text: '新的一句' });
  fail();
  await playing;
  expect(io.speakViaBrowserTTS).not.toHaveBeenCalled();
  expect(blocked).not.toHaveBeenCalled();
  voice.cancel();
  expect(vi.getTimerCount()).toBe(0);
});

it('recovers from denied playback and clears the notice on a later line', async () => {
  const blocked = vi.fn();
  io.playTtsFromUrl.mockResolvedValueOnce(false);
  io.speakViaBrowserTTS.mockRejectedValueOnce(new Error('blocked'));
  const voice = createRoomVoice(blocked);
  voice.queue(first);
  await voice.deliver('a', 'audio');
  expect(blocked).toHaveBeenCalledWith(true);
  voice.queue({ ...first, playerId: 'b' });
  await voice.deliver('b', 'new');
  expect(blocked).toHaveBeenLastCalledWith(false);
});

it('clears scheduled speech on disconnect, room change, and unmount', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let voice!: ReturnType<typeof useRoomVoice>;
  function Room({ id, connected }: { id: string; connected: boolean }) {
    voice = useRoomVoice(id, connected);
    return null;
  }
  const root = createRoot(document.createElement('div'));
  const draw = (id: string, connected = true) =>
    act(() => root.render(createElement(Room, { id, connected })));
  draw('A');
  voice.queue(first);
  draw('A', false);
  expect(vi.getTimerCount()).toBe(0);
  draw('A');
  voice.queue(first);
  draw('B');
  expect(vi.getTimerCount()).toBe(0);
  voice.queue(first);
  act(() => root.unmount());
  await vi.advanceTimersByTimeAsync(5000);
  expect(io.speakViaBrowserTTS).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
