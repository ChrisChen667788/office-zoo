import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Desk, Cover, Heading, LoadState, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import { getUserId } from '../utils/userId';
import { decodePrefs, styles, names, palette, trend } from '../utils/weeklyDraft';
import TrendShareCardModal from '../components/TrendShareCardModal';
import type { TrendShareCardData } from '../utils/trendShareCard';
import './reports.css';

function Trend({ events }: { events: TrendShareCardData['events'] }) {
  const days = useMemo(() => trend(events), [events]);
  const [idx, select] = useState(days.length - 1);
  const current = days[idx];
  if (!current) return <p className="desk-detail">还没有可绘制的点赞日期。</p>;
  const max = Math.max(1, ...Object.values(days[days.length - 1].values));
  const x = (i: number) => (days.length === 1 ? 180 : 12 + (336 * i) / (days.length - 1));
  const y = (v: number) => 133 - (118 * v) / max;
  return (
    <>
      <div className="desk-caption">
        <span>累计次数 · 按有记录的日期排列</span>
        <span>UTC</span>
      </div>
      <svg
        className="pref-plot"
        viewBox="0 0 360 146"
        role="img"
        aria-label="各风格累计点赞，日期和精确次数见下方"
      >
        {[0, 0.5, 1].map((v) => (
          <path key={v} d={'M12 ' + y(max * v) + 'h336'} stroke="#455063" />
        ))}
        <path d={'M' + x(idx) + ' 6v134'} stroke="#8794b2" strokeDasharray="3 4" />
        {styles.map((s, k) => (
          <g key={s} stroke={palette[s]}>
            <polyline
              fill="none"
              strokeWidth="2"
              strokeDasharray={['', '7 3', '2 2', '10 3 2 3'][k]}
              points={days.map((d, i) => x(i) + ',' + y(d.values[s])).join(' ')}
            />
            <circle cx={x(idx)} cy={y(current.values[s])} r="4" fill={palette[s]} />
          </g>
        ))}
      </svg>
      {days.length > 1 && (
        <input
          type="range"
          className="pref-range"
          aria-label="选择记录日期"
          aria-valuetext={current.date}
          min={0}
          max={days.length - 1}
          value={idx}
          onChange={(e) => select(Number(e.target.value))}
        />
      )}
      <div className="desk-caption">
        <button className="desk-btn" disabled={!idx} aria-label="上个记录日" onClick={() => select(idx - 1)}>
          <Glyph name="back" />
        </button>
        <b>{current.date}</b>
        <button
          className="desk-btn"
          disabled={idx === days.length - 1}
          aria-label="下个记录日"
          onClick={() => select(idx + 1)}
        >
          <Glyph name="next" />
        </button>
      </div>
      <div className="desk-pair" aria-live="polite" aria-atomic>
        {styles.map((s) => (
          <span key={s} style={{ color: palette[s] }}>
            {names[s]} · {current.values[s]}
          </span>
        ))}
      </div>
    </>
  );
}
export default function WeeklyMe() {
  const navigate = useNavigate();
  const [share, setShare] = useState(false);
  const { value: p, ...load } = useDeskData('/api/weekly/preferences', decodePrefs, getUserId());
  return (
    <Desk tone="report" back="写周报" to="/weekly">
      <Cover label="周报　/　我的偏好" title={p?.dominantLabel ? '偏爱' + p.dominantLabel : '我的周报偏好'}>
        <p>根据你给不同写法的点赞统计。</p>
      </Cover>
      {!p ? (
        <LoadState label="偏好记录" {...load} />
      ) : !p.total ? (
        <section className="desk-empty">
          <h2>还没有点过赞</h2>
          <p>生成周报后，给喜欢的写法点个赞。这里会记录你的选择。</p>
          <button className="desk-btn" data-primary onClick={() => navigate('/weekly')}>
            写第一份周报
            <Glyph name="next" />
          </button>
        </section>
      ) : (
        <>
          <div className="desk-grid">
            <section className="desk-panel">
              <Heading icon="heart" aside={<span>共 {p.total} 次</span>}>
                点赞分布
              </Heading>
              {styles.map((s) => (
                <div key={s} className="pref-meter">
                  <div className="desk-caption">
                    <b>
                      {names[s]} {p.dominantStyle === s && '· 最常选'}
                    </b>
                    {p.counts[s]} 次
                  </div>
                  <div>
                    <i style={{ background: palette[s], width: (100 * p.counts[s]) / p.total + '%' }} />
                  </div>
                </div>
              ))}
              <p className="desk-detail">累计至少 3 次点赞，且第一名没有并列时，生成器会加强该风格。</p>
              {p.recent && (
                <p className="report-hint">
                  近 {p.recent.windowDays} 天 · {p.recent.total} 次点赞 ·{' '}
                  {p.recent.dominantLabel || '暂无明显偏好'}
                  {p.recent.differsFromAllTime && '，与长期偏好不同'}
                </p>
              )}
            </section>
            <section className="desk-panel">
              <Heading icon="chart">偏好曲线</Heading>
              <Trend events={p.events} />
            </section>
          </div>
          <div className="desk-line">
            <button className="desk-btn" data-primary onClick={() => setShare(true)}>
              <Glyph name="share" />
              导出偏好曲线
            </button>
            <button className="desk-btn" onClick={() => navigate('/settings')}>
              管理偏好
            </button>
          </div>
          <TrendShareCardModal open={share} data={p} onClose={() => setShare(false)} />
        </>
      )}
    </Desk>
  );
}
