import { PublicFilmButton } from './PublicFilmButton';
import { useRef, useState, useLayoutEffect, useId } from 'react';
import { parseRecap, type PublicRecap } from '@furball/shared';
import Glyph from '../ui/Glyph';
import Sheet from '../ui/Sheet';
import { triggerDownload } from '../../utils/videoExport';
import { boardCopy, cardCopy, drawCard, type Scorecard } from './scorecard';
import './export.css';

type Props = { data: Scorecard; replayId?: string | null };
type State = 'off' | 'loading' | 'missing' | 'failed' | PublicRecap;

export function ScorecardButton({ data, replayId }: Props) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="oz-card-open"
        aria-haspopup="dialog"
        onClick={() => {
          opener.current?.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <Glyph name="card" />
        {data.kind === 'stage' ? '节目卡' : '结算卡'}
      </button>
      {open && (
        <Sheet
          title={data.kind === 'classic' && replayId ? '保存结算' : '保存图片'}
          actionKeys
          className="oz-export"
          onClose={() => setOpen(false)}
        >
          <Preview
            key={JSON.stringify([replayId, data.kind, data.kind === 'classic' ? data.rounds : null])}
            data={data}
            replayId={replayId}
          />
        </Sheet>
      )}
    </>
  );
}

function Preview({ data, replayId }: Props) {
  const [wide, setWide] = useState(false);
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [recap, setRecap] = useState<State>('off');
  const [redraw, retry] = useState(0);
  const rounds = data.kind === 'classic' ? data.rounds : null;
  const noteId = useId();
  const enabled = !!replayId && rounds !== null;
  const loading = recap === 'loading';
  const selected = typeof recap === 'object' ? recap : undefined;
  const board = boardCopy(data, selected);
  const card = cardCopy(data);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fingerprint = JSON.stringify(data);
  const generation = useRef(0);
  useLayoutEffect(() => {
    if (!loading || !replayId || rounds === null) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => {
      active = false;
      controller.abort();
      setRecap('failed');
    }, 7000);
    fetch('/api/replay/' + encodeURIComponent(replayId) + '/recap', {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unavailable');
        const body = await response.json();
        if (!active) return;
        if (body?.recap === null) {
          setRecap('missing');
          return;
        }
        setRecap(parseRecap(body?.recap, rounds) ?? 'failed');
      })
      .catch(() => {
        if (active) setRecap('failed');
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [loading, rounds, replayId]);
  useLayoutEffect(() => {
    if (!canvas.current) return;
    try {
      drawCard(canvas.current, JSON.parse(fingerprint), wide, selected);
      setStatus('idle');
    } catch {
      setStatus('error');
    }
    return () => {
      generation.current++;
    };
  }, [wide, fingerprint, selected, redraw]);
  const save = () => {
    if (status === 'error') {
      retry((n) => n + 1);
      return;
    }
    if (!canvas.current || loading || status === 'working') return;
    const task = ++generation.current;
    setStatus('working');
    try {
      canvas.current.toBlob((blob) => {
        if (task !== generation.current) return;
        if (!blob) {
          setStatus('error');
          return;
        }
        try {
          triggerDownload({
            blob,
            fileName:
              'office-zoo-' + data.kind + (board ? '-recap' : '') + (wide ? '-wide' : '-portrait') + '.png',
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
  const reading = loading
    ? '正在读取公开表决，可取消。'
    : recap === 'missing'
      ? '没有公开表决记录，仍可保存基础卡。'
      : recap === 'failed'
        ? '暂时读不到复盘，可重试或保存基础卡。'
        : board
          ? board.tally + ' · 附最近 ' + board.events.length + ' 组'
          : '添加表决统计及最近三组结果。';
  return (
    <div className="oz-export-body">
      <div className="oz-card-media">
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
          <canvas
            ref={canvas}
            hidden={status === 'error'}
            aria-label={[
              card.title,
              ...card.stats.map(([v, label]) => label + ' ' + v),
              ...(board ? [board.heading, board.tally, ...board.events] : []),
              'AI 生成',
            ].join('，')}
            role="img"
          />
          {status === 'error' && <p>暂时无法生成图片。请重试或切换比例。</p>}
        </div>
      </div>
      <div className="oz-card-options">
        {enabled && (
          <div className="oz-recap">
            <button
              type="button"
              className="oz-recap-pick"
              aria-pressed={!!board}
              aria-describedby={noteId}
              disabled={status === 'working'}
              onClick={() => {
                setRecap(loading || selected ? 'off' : 'loading');
                if (status === 'error') retry((n) => n + 1);
                else setStatus('idle');
              }}
            >
              <Glyph name="vote" size={21} /> 公告板复盘
              <strong>
                {loading
                  ? '取消读取'
                  : board
                    ? '移除'
                    : recap === 'failed' || recap === 'missing'
                      ? '重试'
                      : '添加'}
              </strong>
            </button>
            <p id={noteId} role="status">
              {reading}
            </p>
          </div>
        )}
        {board && selected && (
          <PublicFilmButton
            key={JSON.stringify([wide, board, card])}
            data={data}
            selected={selected}
            wide={wide}
            blocked={status === 'working'}
          />
        )}
        <p>{board ? '仅含胜方、天数、人数和公开表决。' : card.scope}</p>
        <span role="status">
          {status === 'error'
            ? '未下载，请重新生成。'
            : status === 'done'
              ? '已请求下载，请在浏览器中查看。'
              : '只在本机生成，不自动发布。'}
        </span>
        <button type="button" className="oz-save" onClick={save} disabled={status === 'working' || loading}>
          <Glyph name={status === 'error' ? 'card' : 'download'} />
          {status === 'error' ? '重新生成' : status === 'working' ? '正在生成…' : '保存 PNG'}
        </button>
      </div>
    </div>
  );
}
