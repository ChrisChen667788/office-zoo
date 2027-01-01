import { useEffect, useState, useRef } from 'react';
import Glyph from '../ui/Glyph';
import { triggerDownload, type ExportResult, type VideoAspect } from '../../utils/videoExport';
import { convertClip } from '../../utils/captureFrames';
import './export.css';

type Output = ExportResult & { hasAudio?: boolean };
type Props = {
  preview: string;
  render: (aspect: VideoAspect, signal: AbortSignal, progress: (p: number) => void) => Promise<Output>;
  poster?: boolean;
  shareText: string;
  children?: React.ReactNode;
};

export default function FilmActions({ preview, render, poster, shareText, children }: Props) {
  const [aspect, setAspect] = useState<VideoAspect>('vertical');
  const [busy, setBusy] = useState<'' | 'local' | 'server'>('');
  const [canConvert, setCanConvert] = useState(false);
  const [result, setResult] = useState<Output | null>(null);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const cap = new AbortController();
    if (!poster)
      fetch('/api/share/capabilities', { signal: cap.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => {
          if (!cap.signal.aborted) setCanConvert(x?.transcode === true);
        })
        .catch(() => {});
    return () => {
      cap.abort();
      active.current?.abort();
      active.current = null;
    };
  }, [poster]);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy('');
    setNote('已取消。不会下载未完成的文件。');
  }
  async function start(server = false) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    setBusy(server ? 'server' : 'local');
    setNote('');
    setProgress(0);
    try {
      const file: Output =
        server && result
          ? { ...result, ...(await convertClip(result, request.signal)) }
          : await render(aspect, request.signal, (p) => {
              if (!request.signal.aborted) setProgress(p);
            });
      if (request.signal.aborted) return;
      triggerDownload(file);
      setResult(file);
      setNote(
        (file.hasAudio === false ? '已生成无声字幕版。' : file.hasAudio ? '含配音。' : '') +
          '已请求下载，可再次保存。',
      );
    } catch {
      if (!request.signal.aborted)
        setNote(server ? '转码失败，原文件仍可保存。' : '生成失败。可以重试或先保存图片。');
    } finally {
      if (active.current === request) {
        active.current = null;
        setBusy('');
      }
    }
  }
  let share: File | null = null;
  if (result && typeof navigator.share === 'function') {
    try {
      const file = new File([result.blob], result.fileName, { type: result.blob.type });
      if (navigator.canShare?.({ files: [file] })) share = file;
    } catch {
      /* local download remains available */
    }
  }
  return (
    <div className="oz-film">
      <p>{preview}</p>
      {!poster && (
        <div role="group" className="oz-format" aria-label="视频画幅">
          {(['vertical', 'horizontal'] as const).map((value) => (
            <button
              key={value}
              type="button"
              disabled={!!busy}
              aria-pressed={value === aspect}
              onClick={() => {
                if (value !== aspect) {
                  setAspect(value);
                  setResult(null);
                  setNote('');
                }
              }}
            >
              {value === 'vertical' ? '竖版 9∶16' : '横版 16∶9'}
            </button>
          ))}
        </div>
      )}
      {busy && (
        <progress
          aria-label={busy === 'server' ? '转换 MP4' : '录制视频'}
          max={1}
          value={busy === 'server' ? undefined : progress}
        />
      )}
      <div className="oz-film-row">
        {busy ? (
          <button type="button" onClick={cancel}>
            <Glyph name="stop" />
            取消{busy === 'server' ? '转码' : '生成'}
          </button>
        ) : (
          <>
            <button type="button" className="oz-save" onClick={() => start()}>
              <Glyph name="download" />
              {result ? '重新生成' : poster ? '保存海报' : '生成视频'}
            </button>
            {children}
            {result && (
              <button type="button" onClick={() => triggerDownload(result)}>
                再次保存
              </button>
            )}
            {share && (
              <button
                type="button"
                onClick={() =>
                  navigator.share({ files: [share!], text: shareText }).catch((e) => {
                    if (e?.name !== 'AbortError') setNote('无法分享，请先保存文件。');
                  })
                }
              >
                <Glyph name="share" />
                系统分享
              </button>
            )}
          </>
        )}
      </div>
      {!busy && result?.mimeType.startsWith('video/webm') && canConvert && (
        <button type="button" onClick={() => start(true)}>
          上传到本站转 MP4（可选）
        </button>
      )}
      <div role="status">
        {busy === 'server'
          ? '正在转换，原文件仍在本机。'
          : busy
            ? poster
              ? '正在生成…'
              : '录制中 · ' + Math.floor(progress * 100) + '% · 请留在本页'
            : note || '本机生成，完成后请求下载。不会自动发布。'}
      </div>
    </div>
  );
}
