import { useEffect, useState, useCallback } from 'react';
import { findArchetype } from '@furball/shared';
import { getUserId } from '../../utils/userId';
import { getProgress } from '../../utils/achievements';
import { Notice, Heading, LoadState } from '../ui/Desk';
import Glyph from '../ui/Glyph';
import PosterSheet from '../ui/PosterSheet';
import { generateBanweiShareCard } from '../../utils/banweiShareCard';
import type { UserProfile } from '../../utils/profileTypes';

interface Snapshot {
  weekKey: string;
  leaks: number;
  leakQuotes: number;
  gamesSeen: number;
  talkshowPlayed: number;
  anniversaryVisited: number;
  score: number;
}

interface Response {
  thisWeek: Snapshot;
  prior: Snapshot | null;
  delta: number | null;
}

export default function BanweiIndexCard({ profile }: { profile: UserProfile }) {
  const [data, setData] = useState<Response>();
  const [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    const a = findArchetype(profile.topArchetypes[0]);
    const userId = getUserId();
    let region: string | undefined, industry: string | undefined;
    try {
      region = localStorage.getItem('office-arena.lastRegion') || undefined;
      industry = localStorage.getItem('office-arena.lastIndustry') || undefined;
    } catch {
      /* optional */
    }
    if (a?.region && a.region !== 'generic') region = a.region;
    if (a?.industry && a.industry !== 'generic') industry = a.industry;
    const lastPackId = (() => {
      try {
        return localStorage.getItem('office-arena.lastPackId') || undefined;
      } catch {
        return undefined;
      }
    })();
    const body = {
      gamesSeen: getProgress('classic_finished'),
      talkshowPlayed: getProgress('talkshow_played'),
      anniversaryVisited: getProgress('anniversary_finished'),
      ...(region ? { region } : {}),
      ...(industry ? { industry } : {}),
      ...(lastPackId ? { lastPackId } : {}),
    };

    fetch('/api/banwei', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
      body: JSON.stringify(body),
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!Number.isFinite(d?.thisWeek?.score)) throw Error();
        if (live) setData(d);
      })
      .catch(() => {
        if (live) fail(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [attempt, profile]);
  if (!data)
    return (
      <LoadState
        label="班味指数"
        failed={failed}
        retry={() => {
          fail(false);
          retry((n) => n + 1);
        }}
      />
    );
  return <WeeklyScore {...data} />;
}
function WeeklyScore({ thisWeek, prior, delta }: Response) {
  const [poster, open] = useState(false);
  const [tierLabel, tierEmoji] =
    thisWeek.score >= 80
      ? ['班味永动机', '🔥']
      : thisWeek.score >= 60
        ? ['资深打工人', '💼']
        : thisWeek.score >= 40
          ? ['稳定输出中', '⚙️']
          : thisWeek.score >= 20
            ? ['边缘观察员', '👀']
            : ['试用期', '🌱'];
  const render = useCallback(
    () =>
      generateBanweiShareCard({
        weekKey: thisWeek.weekKey,
        score: thisWeek.score,
        tierLabel,
        tierEmoji,
        breakdown: {
          leaks: { count: thisWeek.leaks, cap: 10 },
          leakQuotes: { count: thisWeek.leakQuotes, cap: 5 },
          gamesSeen: { count: thisWeek.gamesSeen, cap: 5 },
          talkshowPlayed: { count: thisWeek.talkshowPlayed, cap: 5 },
          anniversaryVisited: { count: thisWeek.anniversaryVisited, cap: 1 },
        },
        priorScore: prior?.score ?? null,
      }),
    [prior, thisWeek, tierLabel, tierEmoji],
  );
  return (
    <section className="desk-panel desk-stack">
      <Heading icon="chart" aside={<span>{thisWeek.weekKey}</span>}>
        班味指数
      </Heading>
      <div className="desk-line">
        <strong className="text-3xl">{thisWeek.score} 分</strong>
        {tierLabel}
      </div>
      <p className="desk-detail">
        {prior && delta !== null
          ? '上周 ' + prior.score + ' 分 · ' + (delta > 0 ? '+' : '') + delta
          : '第一次班味打卡，下周回来看变化。'}
      </p>
      <div>
        <div className="desk-caption">
          本周记录<span>次数 / 上限　得分</span>
        </div>
        <BreakRow label="爆料投递" count={thisWeek.leaks} cap={10} weight={3} />
        <BreakRow label="AI 引用" count={thisWeek.leakQuotes} cap={5} weight={6} />
        <BreakRow label="经典局" count={thisWeek.gamesSeen} cap={5} weight={4} />
        <BreakRow label="听段子" count={thisWeek.talkshowPlayed} cap={5} weight={2} />
        <BreakRow label="周年回顾" count={thisWeek.anniversaryVisited} cap={1} weight={10} />
      </div>

      <button className="desk-btn" onClick={() => open(true)}>
        <Glyph name="share" />
        分享本周海报
      </button>
      {poster && (
        <PosterSheet
          render={render}
          kind="weekly"
          name={'office-zoo-' + thisWeek.weekKey}
          title="本周班味指数"
          onClose={() => open(false)}
        />
      )}
      <HotQuoteSubmit />
    </section>
  );
}
function BreakRow({
  label,
  count,
  cap,
  weight,
}: {
  label: string;
  count: number;
  cap: number;
  weight: number;
}) {
  const n = Math.min(count, cap);
  return (
    <div className="id-break">
      {label}
      <span>
        <i style={{ width: (n / cap) * 100 + '%' }} />
      </span>
      <b>
        {count}/{cap}　+{n * weight}
      </b>
    </div>
  );
}
function HotQuoteSubmit() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'cap' | 'err'>('idle');
  const [thisWeek, setThisWeek] = useState<number | null>(null);

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const r = await fetch('/api/hot-quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': getUserId() },
        body: JSON.stringify({ text: text.trim() }),
        signal: AbortSignal.timeout(12000),
      });
      if (r.status === 429) {
        setStatus('cap');
        const j = await r.json().catch(() => ({}));
        setThisWeek(j.thisWeek ?? 5);
      } else if (r.ok) {
        const j = await r.json();
        setStatus('ok');
        setThisWeek(j.userThisWeek ?? null);
        setText('');
      } else {
        setStatus('err');
      }
    } catch {
      setStatus('err');
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || !text.trim() || text.length > 80 || status === 'cap';

  return (
    <div className="desk-stack">
      <label>
        投稿本周金句
        <textarea
          className="desk-field mt-2"
          placeholder="写一句同事们的口头禅"
          rows={2}
          maxLength={80}
          value={text}
          disabled={busy || status === 'cap'}
          onChange={(e) => {
            setText(e.target.value);
            setStatus('idle');
          }}
        />
      </label>
      <p className="desk-detail">入选后，AI 鼠人可能在对局中引用。请勿填写私人信息。</p>
      <div className="desk-caption">
        <span>
          {text.length} / 80 字 {thisWeek !== null && ' · 本周已投 ' + thisWeek + '/5'}
        </span>
        <button className="desk-btn" onClick={submit} disabled={disabled}>
          {busy ? '投递中…' : '投递金句'}
          <Glyph name="send" />
        </button>
      </div>
      {status !== 'idle' && (
        <Notice error={status === 'err'}>
          {status === 'ok'
            ? '已投递'
            : status === 'cap'
              ? '本周投稿次数已用完。'
              : '未能确认结果，请稍后查看。'}
        </Notice>
      )}
    </div>
  );
}
