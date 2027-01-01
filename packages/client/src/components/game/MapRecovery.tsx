import { useCallback, useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import GameMap from './GameMap';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import { rosterLabel, type RosterPlayer } from './rosterFocus';
import {
  mapMeter,
  preview,
  reasons,
  titles,
  type RecordEntry,
  type MapTier,
  type MapFailure,
} from './mapHealth';
import './mapRecovery.css';

type Props = ComponentProps<typeof GameMap> & {
  people: RosterPlayer[];
  live: boolean;
  children: ReactNode;
};
const tiers = ['standard', 'light', 'text'] as const;
const descriptions = {
  standard: '保留地图细节与动效',
  light: '降低分辨率与帧率，减少动效',
  text: '只看席位、位置和发言状态',
};

export default function MapRecovery({ people, live, children, ...game }: Props) {
  const [tier, setTier] = useState<MapTier>('standard');
  const [report, setReport] = useState<RecordEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState('');
  const meter = useMemo(mapMeter, [tier]);
  useEffect(() => {
    document.addEventListener('visibilitychange', meter.gap);
    return () => document.removeEventListener('visibilitychange', meter.gap);
  }, [meter]);
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open]);
  const capture = useCallback(
    (code: MapFailure | 'manual') => {
      const at = Date.now();
      setNow(at);
      setReport({ at, tier, code, reading: meter.snapshot(performance.now()) });
      setNotice('');
      setInspect(false);
    },
    [meter, tier],
  );
  const fail = useCallback(
    (code: MapFailure) => {
      capture(code);
      setTier('text');
    },
    [capture],
  );
  const error = report && report.code !== 'manual' ? reasons[report.code] : null;
  const show = () => {
    if (!error) capture('manual');
    setNow(Date.now());
    setNotice('');
    setInspect(false);
    setOpen(true);
  };
  const change = (next: MapTier) => {
    if (next !== tier) {
      setReport(null);
      setTier(next);
    }
    setOpen(false);
    setInspect(false);
  };
  const speakingSeat = live ? people.findIndex((p) => p.isAlive && p.id === game.currentSpeakerId) : -1;
  const body = report && preview(report, now);
  const download = () => {
    if (!inspect || !body || !report || body !== preview(report, Date.now())) {
      setNow(Date.now());
      setNotice('记录已过期，请重新采样');
      return;
    }
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      link.download = 'office-zoo-map.json';
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
      link.click();
      setNotice('已请求保存到本机，未上传');
    } catch {
      setNotice('保存失败，可重试或手动复制预览');
    }
  };
  return (
    <>
      <button
        type="button"
        className="oz-map-menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <Glyph name={error ? 'warning' : 'layers'} size={17} />
        {error ? '恢复地图' : '画面'}
      </button>
      {tier !== 'text' ? (
        <>
          <GameMap {...game} light={tier === 'light'} onFailure={fail} onPaint={meter.painted} />
          {children}
        </>
      ) : (
        <div className="oz-map-text">
          <div role="status">
            {error ? error + '，已切到文字席位' : '文字席位'} ·{' '}
            {!live ? '正在同步' : speakingSeat >= 0 ? speakingSeat + 1 + ' 号发言中' : '可继续本局'}
          </div>
          <ol tabIndex={0} aria-label="本局文字席位">
            {people.map((p, i) => {
              const { status, place, speaking } = rosterLabel(p, game.currentSpeakerId ?? null, live);
              return (
                <li key={p.id} aria-current={speaking || undefined} data-follow={p.id === game.focusId}>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  <bdi>{p.name}</bdi>
                  <span>{speaking || !place ? status : place}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {open && report && (
        <Sheet title="本局画面" actionKeys className="oz-map-sheet" onClose={() => setOpen(false)}>
          <div className="oz-map-body">
            <p>
              {error
                ? error + '。已保留本局，可以继续看发言和投票。'
                : '切换画面不重开本局，也不会改变声音设置。'}
            </p>
            <section aria-label="选择画面">
              {tiers.map((k) => (
                <button type="button" key={k} onClick={() => change(k)} aria-pressed={tier === k}>
                  <strong>
                    {titles[k]}
                    {tier === k ? ' · 当前' : error && report.tier === k ? ' · 重试' : ''}
                  </strong>
                  <span>{descriptions[k]}</span>
                </button>
              ))}
            </section>
            <div className="oz-map-diagnostic">
              <strong>本机诊断 · {titles[report.tier]}</strong>
              <p>
                {!body
                  ? '记录已过期，不能判断当前画面。'
                  : report.tier === 'text'
                    ? '文字席位不绘制地图。'
                    : report.reading.p95ms === null
                      ? '有效间隔不足 10 个，暂不判断流畅度。'
                      : '近 5 秒采到 ' +
                        report.reading.count +
                        ' 个绘制间隔，95% 不超过 ' +
                        report.reading.p95ms +
                        ' 毫秒。'}
              </p>
              <p>仅含绘制统计、档位、错误码和格式信息。无对话或账号，不自动上传。</p>
              <div className="oz-map-actions">
                <button type="button" onClick={() => capture('manual')}>
                  重新采样
                </button>
                {body && (
                  <button
                    type="button"
                    aria-expanded={inspect}
                    onClick={() => {
                      setInspect(!inspect);
                      setNotice('');
                    }}
                  >
                    {inspect ? '取消导出' : '预览记录'}
                  </button>
                )}
              </div>
              {inspect && body && (
                <>
                  <pre>{body}</pre>
                  <button type="button" onClick={download}>
                    保存到本机
                  </button>
                </>
              )}
              <div role="status">{notice}</div>
            </div>
            <button type="button" className="oz-map-close" onClick={() => setOpen(false)}>
              继续本局
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
