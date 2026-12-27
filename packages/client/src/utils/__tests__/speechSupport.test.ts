// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([undefined, null, {}, { cancel: vi.fn(), getVoices: vi.fn() }])(
  'loads even with a partial speech bridge (%j)',
  async (bridge) => {
    vi.stubGlobal('speechSynthesis', bridge);
    const api = await import('../audioUnlock');
    expect(api.hasBrowserTTS()).toBe(false);
    await expect(api.speakViaBrowserTTS('静默')).resolves.toBeUndefined();
    await expect(api.speakViaBrowserTTS('缺失', { reportFailure: true })).rejects.toThrow(
      'Device speech unavailable',
    );
    expect(await api.playTtsWithFallback(null, '没有朗读')).toBe('failed');
  },
);

it('does not lose playback when enumeration throws, fails or temporarily disappears', async () => {
  const bridge = {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: vi.fn(() => {
      throw new Error('blocked');
    }),
  };
  vi.stubGlobal('speechSynthesis', bridge);
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  const api = await import('../audioUnlock');
  expect(api.hasBrowserTTS()).toBe(true);
  bridge.speak.mockImplementationOnce((u) => u.onerror());
  expect(await api.playTtsWithFallback(null, '不可用')).toBe('failed');
  expect(api.isAudioUnlocked()).toBe(false);
  bridge.speak.mockImplementationOnce((u) => u.onend());
  expect(await api.playTtsWithFallback(null, '恢复')).toBe('browser');
  expect(api.isAudioUnlocked()).toBe(true);
  vi.stubGlobal('speechSynthesis', null);
  expect(api.hasBrowserTTS()).toBe(false);
  api.stopTts();
  expect(bridge.speak).toHaveBeenCalledTimes(2);
});
