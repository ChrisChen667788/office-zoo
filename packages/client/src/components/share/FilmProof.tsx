import { useLayoutEffect, useRef, useState } from 'react';
import { triggerDownload } from '../../utils/videoExport';
import { filmFrame, paintPage, type publicFilm } from './publicFilm';
import Glyph from '../ui/Glyph';

type Props = { pages: ReturnType<typeof publicFilm>; wide: boolean; blocked: boolean };
export function FilmProof({ pages, wide, blocked }: Props) {
  const [index, choose] = useState(0);
  const [state, setState] = useState<'ready' | 'paintFailed' | 'writing' | 'saved' | 'failed'>('ready');
  const [attempt, retry] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const epoch = useRef(0);
  const pending = useRef(false);
  const frame = filmFrame(index, wide);
  const page = pages[index];
  const signature = JSON.stringify(pages);
  useLayoutEffect(() => {
    const cv = canvas.current!;
    const lost = () => {
      epoch.current++;
      pending.current = false;
      setState('paintFailed');
    };
    cv.addEventListener('contextlost', lost);
    try {
      const context = cv.getContext('2d');
      if (!context || context.isContextLost?.()) throw Error();
      paintPage(context, JSON.parse(signature), frame.ms, true);
      setState('ready');
    } catch {
      lost();
    }
    return () => {
      epoch.current++;
      pending.current = false;
      cv.removeEventListener('contextlost', lost);
    };
  }, [signature, frame.ms, wide, attempt]);
  const save = () => {
    if (blocked || pending.current || !canvas.current) return;
    if (state === 'paintFailed') {
      retry((n) => n + 1);
      return;
    }
    const task = ++epoch.current;
    pending.current = true;
    setState('writing');
    const done = (blob: Blob | null) => {
      if (task !== epoch.current || !pending.current) return;
      pending.current = false;
      try {
        if (!blob || !blob.size || blob.type !== 'image/png' || document.hidden) throw Error();
        triggerDownload({ blob, mimeType: 'image/png', durationMs: 0, fileName: frame.filename });
        setState('saved');
      } catch {
        setState('failed');
      }
    };
    try {
      canvas.current.toBlob(done, 'image/png');
    } catch {
      done(null);
    }
  };
  return (
    <section className="oz-film-proof" aria-label="逐镜预览">
      <div role="group" aria-label="选择分镜">
        {['表决', '记录', '终局'].map((label, i) => (
          <button key={label} type="button" aria-pressed={index === i} onClick={() => choose(i)}>
            {label}
          </button>
        ))}
      </div>
      <figure>
        <canvas
          key={attempt}
          hidden={state === 'paintFailed'}
          width={frame.width}
          height={frame.height}
          ref={canvas}
          role="img"
          aria-label={[page.title, ...page.lines, 'AI 生成'].join('，')}
        />
        <figcaption aria-live="polite" aria-atomic="true">
          <b>
            0{index * 2}–0{index * 2 + 2} 秒 · {page.title}
          </b>
          {page.lines.join(' · ')}
        </figcaption>
      </figure>
      <button type="button" disabled={blocked || state === 'writing'} onClick={save}>
        <Glyph name={state === 'paintFailed' ? 'retry' : 'download'} size={16} />
        {state === 'paintFailed'
          ? '重新绘制'
          : state === 'writing'
            ? '正在保存…'
            : state === 'failed'
              ? '重试保存这帧'
              : '保存这帧 PNG'}
      </button>
      <div role="status">
        {state === 'paintFailed'
          ? '画面暂不可用，仍可读分镜说明。'
          : state === 'failed'
            ? '没有下载，请重试或保存整张结算卡。'
            : state === 'saved'
              ? '已请求下载当前分镜。'
              : ''}
      </div>
    </section>
  );
}
