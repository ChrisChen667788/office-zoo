import { useState } from 'react';
import { getUserId } from '../../utils/userId';
import { Heading, LoadState, useDeskData } from '../ui/Desk';

interface Row {
  userIdPrefix: string;
  score: number;
  weekKey: string;
  region?: string;
  industry?: string;
}

interface Response {
  top: Row[];
  total: number;
  weekKey: string;
  filters: { region?: string; industry?: string };
}

// v6.37 P1 — must mirror banwei.KNOWN_REGIONS / KNOWN_INDUSTRIES.
// Kept in display-order so chip rows scan left-to-right.
const REGION_CHIPS: Array<{ id: string; label: string }> = [
  { id: 'beijing', label: '🌆 北漂' },
  { id: 'shanghai', label: '☕ 沪漂' },
  { id: 'shenzhen', label: '💰 深漂' },
  { id: 'hangzhou', label: '🌊 杭漂' },
  { id: 'chengdu', label: '🐼 成都' },
  { id: 'overseas', label: '✈️ 海外' },
];
const INDUSTRY_CHIPS: Array<{ id: string; label: string }> = [
  { id: 'soe', label: '🏛️ 国企' },
  { id: 'faang', label: '⚙️ 大厂' },
  { id: 'startup', label: '🤠 创业' },
  { id: 'finance', label: '💼 金融' },
  { id: 'edu', label: '📚 教培' },
  { id: 'mcn', label: '📱 MCN' },
];

function decode(d: Response) {
  if (
    !Array.isArray(d.top) ||
    d.top.some((row) => typeof row.userIdPrefix !== 'string' || !Number.isFinite(row.score)) ||
    !Number.isFinite(d.total) ||
    typeof d.weekKey !== 'string'
  )
    throw Error();
  return d;
}
export default function LeaderboardPanel() {
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [industry, setIndustry] = useState<string | undefined>(undefined);
  // v6.38 P4 — pack-scoped view ("你公司内部 Top"). Only offered when the
  // user has actually played with a pack (lastPackId in localStorage).
  const [packScope, setPackScope] = useState(false);
  const [myPackId] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem('office-arena.lastPackId') || undefined;
    } catch {
      return undefined;
    }
  });

  const prefix = getUserId().slice(0, 8);
  const qs = new URLSearchParams({ limit: '10' });
  if (region) qs.set('region', region);
  if (industry) qs.set('industry', industry);
  if (packScope && myPackId) qs.set('packId', myPackId);
  const { value: data, ...state } = useDeskData('/api/leaderboard/banwei?' + qs.toString(), decode);
  return (
    <section className="desk-panel desk-stack">
      <Heading icon="medal" aside={<span>{data?.weekKey}</span>}>
        本周班味榜 · 前十名
      </Heading>
      {myPackId && (
        <button aria-pressed={packScope} className="desk-btn" onClick={() => setPackScope((v) => !v)}>
          {packScope ? '已限定当前公司，切回全站' : '只看本公司'}
        </button>
      )}
      <Choices label="地区" value={region} onChange={setRegion} chips={REGION_CHIPS} />
      <Choices label="行业" value={industry} onChange={setIndustry} chips={INDUSTRY_CHIPS} />
      {(region || industry || packScope) && (
        <button
          className="desk-btn"
          onClick={() => {
            setRegion(undefined);
            setIndustry(undefined);
            setPackScope(false);
          }}
        >
          清空筛选
        </button>
      )}
      {!data ? (
        <LoadState label="榜单" {...state} />
      ) : (
        <>
          <p className="desk-detail" role="status">
            {data.top.length ? '共 ' + data.total + ' 人参与' : '当前筛选条件下还没人上榜。'}
          </p>
          <ol className="id-ranks">
            {data.top.map((row, i) => (
              <li className="desk-caption" key={row.userIdPrefix + i}>
                <span>第 {i + 1} 名</span>
                <span>
                  {row.userIdPrefix}
                  {row.userIdPrefix === prefix ? ' · 可能是你' : ''}
                </span>
                <b>{row.score} 分</b>
              </li>
            ))}
          </ol>
          <p className="desk-detail">榜单显示用户编号前八位，前缀相同的用户可能有多位。</p>
        </>
      )}
    </section>
  );
}
function Choices({
  label,
  chips,
  value,
  onChange,
}: {
  label: string;
  chips: typeof REGION_CHIPS;
  value?: string;
  onChange: (s?: string) => void;
}) {
  return (
    <fieldset>
      <legend className="desk-caption">{label}</legend>
      <div className="desk-line">
        {chips.map((c) => (
          <button
            className="desk-btn"
            key={c.id}
            aria-pressed={value === c.id}
            onClick={() => onChange(value === c.id ? undefined : c.id)}
          >
            {c.label.split(' ').at(-1)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
