// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playTtsFromUrl, setTtsPlaybackSpeed, watchTtsCompletion, stopTts } from '../audioUnlock';

const audio = Object.assign(document.createElement('audio'), {
  play: vi.fn().mockResolvedValue(undefined),
  pause: vi.fn(), load: vi.fn(),
});
vi.stubGlobal('Audio', class { constructor() { return audio; } });

afterEach(() => { setTtsPlaybackSpeed(1); });

describe('single-track talkshow playback', () => {
  it('finishes when the element ends, independent of speed', async () => {
    await playTtsFromUrl('blob:part-a');
    const finish = vi.fn();
    const off = watchTtsCompletion('blob:part-a', finish);
    setTtsPlaybackSpeed(1.25);
    expect(audio.playbackRate).toBe(1.25);
    expect(finish).not.toHaveBeenCalled();
    audio.dispatchEvent(new Event('ended'));
    expect(finish).toHaveBeenCalledWith(true);
    off?.();
  });

  it('does not deliver a completion for a different program', async () => {
    await playTtsFromUrl('blob:old');
    const finish = vi.fn();
    const off = watchTtsCompletion('blob:old', finish);
    await playTtsFromUrl('blob:new');
    audio.dispatchEvent(new Event('ended'));
    expect(finish).not.toHaveBeenCalled();
    off?.();
  });

  it('reports failure and removes both listeners on cleanup', async () => {
    await playTtsFromUrl('blob:offline');
    const finish = vi.fn();
    const off = watchTtsCompletion('blob:offline', finish);
    audio.dispatchEvent(new Event('error'));
    expect(finish).toHaveBeenCalledWith(false);
    off?.();
    audio.dispatchEvent(new Event('error'));
    audio.dispatchEvent(new Event('ended'));
    expect(finish).toHaveBeenCalledTimes(1);
  });
});

it('releases the shared element before switching to another listener', async () => {
  await playTtsFromUrl('blob:private-fixture');
  stopTts();
  expect(audio.hasAttribute('src')).toBe(false);
  expect(audio.load).toHaveBeenCalled();
  const finish = vi.fn();
  expect(watchTtsCompletion('blob:private-fixture', finish)).toBeUndefined();
  await playTtsFromUrl('blob:next-fixture');
  audio.dispatchEvent(new Event('ended'));
  expect(finish).not.toHaveBeenCalled();
  stopTts();
});
