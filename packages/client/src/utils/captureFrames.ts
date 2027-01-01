import { startFrameTicker } from './frameTicker';

/** One completion path for normal recording, rendering errors, unmount and cancellation. */
export function captureFrames(
  recorder: MediaRecorder,
  signal: AbortSignal | undefined,
  fps: number,
  durationMs: number,
  draw: (elapsedMs: number) => void,
  audioTime?: () => number,
) {
  return new Promise<void>((resolve, reject) => {
    let stop: (() => void) | undefined,
      timer: ReturnType<typeof setTimeout> | undefined,
      finished = false;
    function end(e?: unknown) {
      if (finished) return;
      finished = true;
      stop?.();
      clearTimeout(timer);
      recorder.removeEventListener('error', failed);
      signal?.removeEventListener('abort', abort);
      if (e) reject(e);
      else resolve();
    }
    const abort = () => end(new DOMException('Export cancelled', 'AbortError'));
    const failed = () => end(new Error('Recording failed'));
    if (signal?.aborted) {
      abort();
      return;
    }
    const start = performance.now();
    try {
      signal?.addEventListener('abort', abort, { once: true });
      recorder.addEventListener('error', failed);
      // An audio device can take longer than the first frame to start.
      // Reject a stalled recording instead of downloading an incomplete file.
      timer = setTimeout(
        () => end(audioTime && audioTime() < durationMs - 200 ? new Error('Audio clock stalled') : undefined),
        durationMs + (audioTime ? 3000 : 100),
      );
      stop = startFrameTicker(fps, () => {
        if (finished) return;
        const ms = audioTime ? Math.max(0, audioTime()) : performance.now() - start;
        if (ms >= durationMs) {
          end();
          return;
        }
        try {
          draw(ms);
        } catch (e) {
          end(e);
        }
      });
    } catch (e) {
      end(e);
    }
  });
}

export async function convertClip(
  clip: { hasAudio?: boolean; blob: Blob; mimeType: string; fileName: string; durationMs: number },
  signal: AbortSignal,
) {
  const r = await fetch('/api/share/transcode', {
    method: 'POST',
    headers: { 'Content-Type': clip.mimeType, ...(clip.hasAudio ? { 'X-Office-Zoo-Capture': 'stage' } : {}) },
    body: clip.blob,
    signal,
  });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('video/mp4'))
    throw new Error('MP4 conversion failed');
  const blob = await r.blob();
  if (!blob.size) throw new Error('Empty MP4');
  return {
    blob,
    mimeType: 'video/mp4',
    fileName: clip.fileName.replace(/\.(mp4|webm)$/i, '.mp4'),
    durationMs: clip.durationMs,
  };
}
