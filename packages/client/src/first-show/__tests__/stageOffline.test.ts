// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { captions } from '../performance';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});
it('drops active tracks and discards a late renewal even if cancellation is ignored', async () => {
  vi.stubEnv('VITE_OZ_STAGE_REVIEW', '1');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('crypto', { subtle: { digest: async () => new ArrayBuffer(32) } });
  const { useStageTracks, fingerprint } = await import('../stageTracks');
  const source = await fingerprint(
    new TextEncoder().encode(
      JSON.stringify(captions.map(({ index, at, end, text }) => [index, at, end, text])),
    ),
  );
  const voice = 'a'.repeat(64);
  const response = () =>
    Response.json({ format: 'oz-tracks-1', duration: 5000, source, voice, en: captions.map(() => 'line') });
  let finish!: (r: Response) => void;
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(response())
    .mockImplementationOnce(
      () =>
        new Promise<Response>((r) => {
          finish = r;
        }),
    )
    .mockResolvedValue(response());
  vi.stubGlobal('fetch', fetcher);
  const loss = vi.fn();
  let tracks!: ReturnType<typeof useStageTracks>;
  function Host() {
    tracks = useStageTracks(false, loss);
    return null;
  }
  const root = createRoot(document.createElement('div'));
  try {
    await act(async () => {
      root.render(createElement(Host));
    });
    await act(async () => {
      await vi.waitFor(() => expect(tracks.permits(voice)).toBe(true));
    });
    let renewal!: ReturnType<typeof tracks.refresh>;
    act(() => {
      renewal = tracks.refresh();
      window.dispatchEvent(new Event('offline'));
    });
    expect(loss).toHaveBeenCalledOnce();
    expect(tracks.current).toBeUndefined();
    await act(async () => {
      finish(response());
      await renewal;
    });
    expect(tracks.permits(voice)).toBe(false);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.waitFor(() => expect(tracks.permits(voice)).toBe(true));
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(tracks.current).toBeUndefined();
  } finally {
    act(() => root.unmount());
  }
  window.dispatchEvent(new Event('online'));
  expect(fetcher).toHaveBeenCalledTimes(3);
});
