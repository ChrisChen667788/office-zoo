import { useRef, useState, useLayoutEffect } from 'react';
import Glyph from '../ui/Glyph';
import Sheet from '../ui/Sheet';
import { triggerDownload } from '../../utils/videoExport';
import { cardCopy, drawCard, type Scorecard } from './scorecard';
import './export.css';

export function ScorecardButton({ data }: { data: Scorecard }) {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const canvas = useRef<HTMLCanvasElement>(null);
  const fingerprint = JSON.stringify(data);
  const generation = useRef(0);
  useLayoutEffect(() => {
    if (!open || !canvas.current) return;
    try {
      drawCard(canvas.current, JSON.parse(fingerprint), wide);
      setStatus('idle');
    } catch {
      setStatus('error');
    }
    return () => {
      generation.current++;
    };
  }, [wide, open, fingerprint]);
  const save = () => {
    const task = ++generation.current;
    setStatus('working');
    try {
      canvas.current?.toBlob((blob) => {
        if (task !== generation.current) return;
        if (!blob) {
          setStatus('error');
          return;
        }
        try {
          triggerDownload({
            blob,
            fileName: 'office-zoo-' + data.kind + (wide ? '-wide' : '-portrait') + '.png',
            mimeType: 'image/png',
            durationMs: 0,
          });
          setStatus('done');
        } catch {
          setStatus('error');
        }
      }, 'image/png');
    } catch {
      setStatus('error');
    }
  };
  return (
    <>
      <button type="button" className="oz-card-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Glyph name="card" />
        {data.kind === 'stage' ? '节目卡' : '结算卡'}
      </button>
      {open && (
        <Sheet title="保存图片" actionKeys className="oz-export" onClose={() => setOpen(false)}>
          <div className="oz-export-body">
            <div className="oz-format" role="group" aria-label="图片比例">
              {[false, true].map((b) => (
                <button
                  type="button"
                  key={String(b)}
                  aria-pressed={wide === b}
                  disabled={status === 'working'}
                  onClick={() => setWide(b)}
                >
                  {b ? '横版 16∶9' : '竖版 3∶4'}
                </button>
              ))}
            </div>
            <div className="oz-print">
              <canvas ref={canvas} aria-label={cardCopy(data).title + ' · AI 生成'} role="img" />
            </div>
            <p>{cardCopy(data).scope}</p>
            <span role="status">
              {status === 'error'
                ? '图片生成失败，请切换比例重试。'
                : status === 'done'
                  ? '已请求下载，请在浏览器中查看。'
                  : '只在本机生成，不自动发布。'}
            </span>
            <button
              type="button"
              className="oz-save"
              onClick={save}
              disabled={status === 'working' || status === 'error'}
            >
              <Glyph name="download" />
              {status === 'working' ? '正在生成…' : '保存 PNG'}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
