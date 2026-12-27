import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserId } from '../utils/userId';
import type { SquadMember, SquadRecap } from '@furball/shared';
import { Desk, Heading, Cover, useDeskData, LoadState } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Glyph from '../components/ui/Glyph';
import './history.css';
interface HistoryEntry {
  roomId: string;
  round?: number;
  source?: 'model' | 'preset' | 'fallback';
  endedAt: number;
  members: Array<
    Pick<SquadMember, 'userId' | 'displayName' | 'archetypeId' | 'archetypeName' | 'archetypeEmoji'>
  >;
  recap?: SquadRecap;
  actCount: number;
  scenarioBrief?: string;
}

type Member = HistoryEntry['members'][number];
interface Stats {
  totalSessions: number;
  cappedAt50: boolean;
  last7Days: number;
  last30Days: number;
  topCoMembers: { displayName: string; sharedSessions: number }[];
}
function decodeHistory(d: { history: HistoryEntry[] }) {
  if (
    !Array.isArray(d.history) ||
    !d.history.every(
      (h) =>
        h?.roomId &&
        Number.isFinite(h.endedAt) &&
        Array.isArray(h.members) &&
        h.members.every((m: Member) => m?.userId),
    )
  )
    throw Error();
  return d.history;
}
function decodeStats(d: { stats: Stats | null }) {
  if (d.stats !== null && (!Number.isFinite(d.stats.totalSessions) || !Array.isArray(d.stats.topCoMembers)))
    throw Error();
  return d.stats;
}
function groupHistory(history: HistoryEntry[]) {
  const groups = new Map<string, { members: Member[]; plays: number; roles: Map<string, number> }>();
  for (const { members } of history) {
    const key = JSON.stringify(members.map((m) => m.userId).sort());
    const g = groups.get(key) ?? { members, plays: 0, roles: new Map<string, number>() };
    g.plays++;
    for (const m of members) {
      const name = m.archetypeName || '自由人';
      g.roles.set(name, (g.roles.get(name) ?? 0) + 1);
    }
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => g.plays > 1).sort((a, b) => b.plays - a.plays);
}
const date = (ts: number) =>
  new Date(ts).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export function MemberStats({ member }: { member: Member }) {
  const { value: s, ...state } = useDeskData(
    '/api/squad/stats/of/' + encodeURIComponent(member.userId),
    decodeStats,
  );
  if (s === undefined) return <LoadState label="成员记录" {...state} />;
  if (!s?.totalSessions) return <p>还没有攒局记录。</p>;
  return (
    <>
      <p className="desk-detail">{s.cappedAt50 ? '按最近 50 局统计' : '共参加 ' + s.totalSessions + ' 局'}</p>
      <div className="desk-caption">
        <b>近 7 天 · {s.last7Days} 局</b>
        <b>近 30 天 · {s.last30Days} 局</b>
      </div>
      {!!s.topCoMembers.length && (
        <div>
          <Heading icon="people">常遇见的伙伴</Heading>
          {s.topCoMembers.map((m, i) => (
            <div className="history-row" key={i}>
              {m.displayName}
              <span>{m.sharedSessions} 局</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function Recap({ entry, latest }: { entry: HistoryEntry; latest: HistoryEntry }) {
  const navigate = useNavigate();
  const [now, tick] = useState(Date.now);
  const expires = latest.endedAt + 30 * 60 * 1000;
  useEffect(() => {
    if (now >= expires) return;
    const id = setTimeout(() => tick(Date.now()), Math.min(60000, expires - now + 1));
    return () => clearTimeout(id);
  }, [now, expires]);
  return (
    <>
      <div className="desk-detail">
        {date(entry.endedAt)} · {entry.actCount} 幕
        {entry.round && entry.round > 1 ? ' · 第 ' + entry.round + ' 场' : ''}
      </div>
      {entry.scenarioBrief && <p>{entry.scenarioBrief}</p>}
      <h3>{entry.recap?.headline || '这一局没有生成总结'}</h3>
      {!!entry.recap?.awards?.length && (
        <div>
          {entry.recap.awards.map((a, i) => (
            <div className="history-award" key={i}>
              <b>
                {entry.members.find((m) => m.userId === a.userId)?.displayName || '成员'} · {a.label}
              </b>
              <p>{a.line}</p>
            </div>
          ))}
        </div>
      )}
      {entry.recap?.closer && <p>{entry.recap.closer}</p>}
      {latest !== entry && now < expires && (
        <p className="desk-detail">房间会打开同桌最新的一场。这份回顾会保留。</p>
      )}
      {now < expires ? (
        <button
          className="desk-btn"
          onClick={() => {
            if (Date.now() < expires) navigate('/squad/' + encodeURIComponent(entry.roomId));
            else tick(Date.now());
          }}
        >
          回到房间 · 约剩 {Math.ceil((expires - now) / 60000)} 分钟
        </button>
      ) : (
        <p className="desk-detail">房间已到期，仍可查看这份回顾。</p>
      )}
      <button className="desk-btn" data-primary onClick={() => navigate('/squad/new')}>
        <Glyph name="plus" />
        再攒一局
      </button>
    </>
  );
}
export default function SquadHistory() {
  const myId = getUserId();
  const navigate = useNavigate();
  const { value: history, ...state } = useDeskData('/api/squad/history/me', decodeHistory, myId);
  const groups = useMemo(() => groupHistory(history ?? []), [history]);
  const [selected, select] = useState<Member | HistoryEntry>();
  const start = (
    <button className="desk-btn" data-primary onClick={() => navigate('/squad/new')}>
      <Glyph name="plus" />
      发起攒局
    </button>
  );
  function cast(members: Member[]) {
    return (
      <div className="desk-line">
        {members.map((m) => (
          <button
            className="desk-btn"
            key={m.userId}
            onClick={() => select(m)}
            aria-label={'查看成员 ' + m.displayName}
          >
            {m.displayName}
            {m.userId === myId && '（你）'}
            {m.archetypeName && <small>{m.archetypeName}</small>}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Desk back="回大厅" to="/" tone="team">
      <Cover label="好友攒局" title="我的攒局">
        <p>翻翻老搭档的名场面。</p>
      </Cover>
      {!history ? (
        <LoadState label="攒局记录" {...state} />
      ) : !history.length ? (
        <section className="desk-empty">
          <h2>还没和朋友演过一场</h2>
          <p>发起一局，把房间链接发给朋友。散场后，这里会留下你们的故事。</p>
          {start}
        </section>
      ) : (
        <div className="desk-grid">
          <section className="desk-stack">
            <div className="desk-caption">
              <h2>最近 {history.length} 局</h2>
              {start}
            </div>
            {history.map((e) => {
              const mine = e.recap?.awards?.find((a) => a.userId === myId);
              return (
                <article
                  className="desk-panel desk-stack"
                  key={e.roomId + '-' + (e.round ?? 1) + '-' + e.endedAt}
                >
                  <div className="desk-caption">
                    <span>{date(e.endedAt)}</span>
                    <span>
                      {e.round && e.round > 1 ? '第 ' + e.round + ' 场 · ' : ''}
                      {e.members.length} 人 · {e.actCount} 幕
                    </span>
                  </div>
                  <h3 className="history-title">{e.recap?.headline || e.scenarioBrief || '即兴攒局'}</h3>
                  {e.source && (
                    <div className="desk-detail">
                      {e.source === 'model'
                        ? 'AI 编剧'
                        : e.source === 'preset'
                          ? '预设剧本'
                          : '编剧未完成，改用预设'}
                    </div>
                  )}
                  {cast(e.members)}
                  <div className="desk-caption">
                    {mine && (
                      <b className="desk-line history-prize">
                        <Glyph name="medal" />
                        你获得了{mine.label}
                      </b>
                    )}
                    <button className="desk-btn" onClick={() => select(e)}>
                      查看回顾
                      <Glyph name="next" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
          <aside className="desk-panel">
            <Heading icon="people">老搭档</Heading>
            {!groups.length ? (
              <p className="desk-detail">和同一组朋友再玩一局，就能看到你们最常演的角色。</p>
            ) : (
              groups.map((g, i) => (
                <section className="history-team" key={i}>
                  <h3>一起演过 {g.plays} 局</h3>
                  {cast(g.members)}
                  <p className="desk-detail">
                    常演角色　
                    {[...g.roles]
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 3)
                      .map(([role, n]) => role + ' × ' + n)
                      .join('、')}
                  </p>
                </section>
              ))
            )}
          </aside>
        </div>
      )}
      {selected && (
        <Sheet
          title={'members' in selected ? '本局回顾' : selected.displayName + ' · 攒局记录'}
          onClose={() => select(undefined)}
        >
          <div className="desk-confirm">
            {'members' in selected ? (
              <Recap
                entry={selected}
                latest={history?.find((item) => item.roomId === selected.roomId) ?? selected}
              />
            ) : (
              <MemberStats member={selected} />
            )}
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
