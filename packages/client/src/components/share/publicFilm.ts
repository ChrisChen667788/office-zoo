import { type PublicRecap } from '@furball/shared';
import { drawAiWatermark, AI_VIDEO_END_LABEL } from '../../utils/aiLabel';
import { captureFrames } from '../../utils/captureFrames';
import { stopRecorder, triggerDownload } from '../../utils/videoExport';
import { boardCopy, cardCopy, type Scorecard } from './scorecard';

// The serializer has no access to the player store, names, submissions, voices
// or images. Both the accessible shot list and the renderer consume these pages.
export function publicFilm(data: Scorecard, recap?: PublicRecap) {
  if (data.kind !== 'classic') throw Error('Classic result required');
  const card = cardCopy(data),
    board = boardCopy(data, recap);
  if (!board) throw Error('No verified outcome');
  return [
    { eyebrow: '01    /    公开表决', title: board.heading, lines: [board.tally] },
    { eyebrow: '02    /    最近记录', title: '表决之后', lines: board.events },
    {
      eyebrow: '03    /    终局',
      title: card.title,
      lines: [card.stats.map(([v, k]) => k + ' ' + v).join('    '), AI_VIDEO_END_LABEL],
    },
  ];
}
const period = 2000;
export const filmLength = period * 3;
type Pages = ReturnType<typeof publicFilm>;
export function filmFrame(index: number, wide: boolean) {
  if (!Number.isInteger(index) || index < 0 || index > 2) throw Error('Unknown shot');
  return {
    ms: index * period + period / 2,
    width: wide ? 1280 : 720,
    height: wide ? 720 : 960,
    filename: 'office-zoo-public-' + (wide ? 'wide' : 'portrait') + '-0' + (index + 1) + '.png',
  };
}
export function paintPage(c: CanvasRenderingContext2D, pages: Pages, ms: number, still: boolean) {
  const w = c.canvas.width,
    h = c.canvas.height;
  const i = Math.min(2, Math.floor(ms / period)),
    page = pages[i];
  const progress = still ? 1 : Math.min(1, (ms % period) / 320);
  const x = w * 0.085,
    size = Math.min(w, h);
  const font = ' -apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const text = (label: string, y: number, px: number, color: string, weight = 550) => {
    c.fillStyle = color;
    c.font = weight + ' ' + px * size + 'px' + font;
    c.fillText(label, x, y * h, w - x * 2);
  };
  c.save();
  c.fillStyle = '#0c1423';
  c.fillRect(0, 0, w, h);
  const light = c.createRadialGradient(w * 0.88, h * 0.4, 0, w * 0.88, h * 0.4, w * 0.68);
  light.addColorStop(0, '#214258');
  light.addColorStop(1, '#0c142300');
  c.fillStyle = light;
  c.fillRect(0, 0, w, h);
  text('OFFICE ZOO', 0.102, 0.034, '#f4faff', 760);
  c.translate(0, (1 - progress) ** 3 * size * 0.038);
  text(page.eyebrow, 0.297, 0.034, '#88defa', 640);
  text(page.title, 0.443, 0.083, '#ffffff', 760);
  page.lines.forEach((line, j) => text(line, 0.567 + j * 0.091, 0.042, '#d9ecfb'));
  c.restore();
  for (let k = 0; k < 3; k++) {
    const width = (w - 2 * x) / 3 - 8,
      left = x + k * (width + 8);
    c.fillStyle = '#405167';
    c.fillRect(left, 0.866 * h, width, 5);
    c.fillStyle = '#8ce3ff';
    c.fillRect(
      left,
      0.866 * h,
      width * (k < i ? 1 : k === i ? (still ? 1 : Math.min(1, ms / period - i)) : 0),
      5,
    );
  }
  text('公开结算   /   无声字幕   ·   不含个人发言', 0.942, 0.029, '#c0d6e8');
  drawAiWatermark(c, { w, h });
}
// Recording can start late even when all the canvas callbacks ran. Inspect
// the encoded file before offering it. Streaming WebM may require an end seek.
export function completeFilm(seconds: number) {
  return Number.isFinite(seconds) && Math.abs(seconds * 1000 - filmLength) <= 350;
}
export function inspectFilm(blob: Blob, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(blob);
    let done = false;
    const fail = () => finish(new Error('Incomplete recording'));
    const abort = () => finish(new DOMException('Export cancelled', 'AbortError'));
    const timer = setTimeout(fail, 8000);
    function finish(error?: Error) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      video.onloadedmetadata = video.onseeked = video.onerror = null;
      video.removeAttribute('src');
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    }
    const inspect = () => (completeFilm(video.duration) ? finish() : fail());
    video.onerror = fail;
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) return inspect();
      video.onseeked = inspect;
      try {
        video.currentTime = 60;
      } catch {
        fail();
      }
    };
    signal.addEventListener('abort', abort, { once: true });
    video.preload = 'metadata';
    video.muted = true;
    try {
      video.src = url;
    } catch {
      fail();
    }
  });
}

export async function savePublicFilm(
  pages: Pages,
  wide: boolean,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  signal.throwIfAborted();
  const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
    MediaRecorder.isTypeSupported(m),
  );
  if (!mime) throw Error('Recorder unavailable');
  const cv = document.createElement('canvas');
  const size = filmFrame(0, wide);
  cv.width = size.width;
  cv.height = size.height;
  const ctx = cv.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  paintPage(ctx, pages, 0, still);
  const stream = cv.captureStream(24);
  let recorder: MediaRecorder | undefined;
  try {
    const chunks: BlobPart[] = [];
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2000000 });
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.start();
    const exposure = [0, 0, 0];
    let last = 0;
    await captureFrames(recorder, signal, 24, filmLength, (ms) => {
      if (document.hidden || recorder?.state !== 'recording') throw Error('Interrupted');
      const index = Math.floor(ms / period);
      exposure[index] += Math.min(ms - last, 250);
      last = ms;
      paintPage(ctx, pages, ms, still);
      progress(Math.floor(ms / 1000));
    });
    await stopRecorder(recorder);
    signal.throwIfAborted();
    if (exposure.some((n) => n < 1200) || !chunks.length) throw Error('Incomplete recording');
    const blob = new Blob(chunks, { type: mime });
    await inspectFilm(blob, signal);
    signal.throwIfAborted();
    if (document.hidden) throw Error('Interrupted');
    triggerDownload({
      fileName:
        'office-zoo-public-' +
        (wide ? 'wide' : 'portrait') +
        (mime.startsWith('video/mp4') ? '.mp4' : '.webm'),
      blob,
      mimeType: mime,
      durationMs: filmLength,
    });
  } finally {
    try {
      if (recorder?.state === 'recording') recorder.stop();
    } finally {
      stream.getTracks().forEach((t) => t.stop());
    }
  }
}
