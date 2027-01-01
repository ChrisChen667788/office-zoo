import { Link } from 'react-router-dom';
import { useState } from 'react';
import type { FortuneCard } from '@furball/shared';
import { Desk, LoadState, useDeskData, Notice } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Glyph from '../components/ui/Glyph';
import Reading from '../components/FortuneShareCardModal';
import { grade, readDeck, tags } from '../utils/fortuneShareCard';
import { getUserId } from '../utils/userId';
type Draw = Pick<FortuneCard, 'title' | 'tag' | 'vibeScore'> & { cardId: string; date: string };
function decode(d: { history: Draw[] }) {
  if (
    !Array.isArray(d.history) ||
    d.history.some(
      (c) =>
        !c.cardId ||
        !c.title ||
        !Number.isFinite(c.vibeScore) ||
        !Object.hasOwn(tags, c.tag) ||
        !/^\d{4}-\d\d-\d\d$/.test(c.date),
    )
  )
    throw Error();
  return d.history;
}
function common(items: string[]) {
  const counts = new Map<string, number>();
  items.forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
export default function FortuneHistory() {
  const { value: list, ...state } = useDeskData('/api/fortune/history?limit=7', decode, getUserId());
  const [draw, open] = useState<Draw>();
  const { value: deck, ...cards } = useDeskData(draw ? '/api/fortune/deck' : null, readDeck);
  const card = deck?.find((c) => c.id === draw?.cardId);
  return (
    <Desk tone="deal" back="今日签" to="/fortune">
      <div className="oracle-top">
        <h1>占卜历史</h1>
        <Link className="desk-btn" to="/fortune/gallery">
          <Glyph name="layers" />
          牌库
        </Link>
      </div>
      {!list ? (
        <LoadState label="抽签记录" {...state} />
      ) : !list.length ? (
        <div className="desk-empty">
          <h2>还没有抽过签</h2>
          <Link className="desk-btn" to="/fortune">
            抽今日签
          </Link>
        </div>
      ) : (
        <div className="desk-panel">
          <div className="desk-caption">
            <b>
              最近 {list.length} 次 · 平均{' '}
              {Math.round(list.reduce((n, c) => n + c.vibeScore, 0) / list.length)} 分
            </b>
            最常抽到 {common(list.map((c) => grade(c.vibeScore)))} · {common(list.map((c) => tags[c.tag]))}
          </div>
          {list.map((d) => (
            <button
              className="oracle-log"
              key={d.date}
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                open(d);
              }}
              aria-haspopup="dialog"
            >
              <span>
                <time dateTime={d.date}>
                  {d.date} · 周{'日一二三四五六'[new Date(d.date).getUTCDay()]}
                </time>
                <strong>{d.title}</strong>
              </span>
              <span>
                {grade(d.vibeScore)} · {d.vibeScore}
              </span>
              <Glyph name="right" />
            </button>
          ))}
          <p className="desk-detail">按 UTC 日期显示，仅记录抽过签的日子。</p>
        </div>
      )}
      {draw && (
        <Sheet title="回看这一天" onClose={() => open(undefined)}>
          <div className="desk-confirm">
            {!deck ? (
              <LoadState label="签文" {...cards} />
            ) : card ? (
              <Reading
                card={{ ...card, title: draw.title, tag: draw.tag, vibeScore: draw.vibeScore }}
                date={draw.date}
              />
            ) : (
              <Notice error>牌库已更新，暂无这张牌的签文。</Notice>
            )}
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
