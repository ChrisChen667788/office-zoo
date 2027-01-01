import { useRef, useCallback, useState, type CSSProperties } from 'react';
import type { FortuneCard } from '@furball/shared';
import { FortuneSeal } from './FortuneSeal';
import { generateFortuneShareCard, grade, tags } from '../utils/fortuneShareCard';
import PosterSheet, { Invite } from './ui/PosterSheet';
import Glyph from './ui/Glyph';
import './fortune.css';
export function tint(card: FortuneCard) {
  return { '--halo': card.gradient[0] + '56', '--hue': card.gradient[1] + '28' } as CSSProperties;
}
function MicroAction({ stamp }: { stamp: string }) {
  const key = 'office-zoo.fortune.done';
  const [done, mark] = useState(() => {
    try {
      return localStorage.getItem(key) === stamp;
    } catch {
      return false;
    }
  });
  const [temporary, warn] = useState(false);
  return (
    <div>
      <button
        className="desk-btn"
        aria-pressed={done}
        onClick={() => {
          try {
            if (!done) localStorage.setItem(key, stamp);
            else if (localStorage.getItem(key) === stamp) localStorage.removeItem(key);
          } catch {
            warn(true);
          }
          mark(!done);
        }}
      >
        <Glyph name={done ? 'undo' : 'check'} size={17} />
        {done ? '已完成，撤销' : '标记完成'}
      </button>
      {temporary && <p role="status">仅本次打开有效</p>}
    </div>
  );
}
export default function Reading({
  card,
  date,
  today = false,
}: {
  card: FortuneCard;
  date?: string;
  today?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [poster, show] = useState(false);
  const render = useCallback(
    () => generateFortuneShareCard(card, date, host.current!.querySelector('svg')!),
    [date, card],
  );
  return (
    <div className="reading" data-daily={today}>
      <div ref={host} style={tint(card)} className="oracle">
        <span>
          {date || '牌库选摘'}　·　{tags[card.tag]}
        </span>
        <FortuneSeal card={card} />
        <h2>{card.title}</h2>
        <p>{card.subtitle}</p>
        <b>
          {grade(card.vibeScore)}　{card.vibeScore} / 100
        </b>
      </div>
      <div className="desk-stack">
        <div className="reading-note">
          <h3>
            <Glyph name="star" />
            解签
          </h3>
          <p>{card.advice}</p>
        </div>
        <div className="reading-note">
          <h3>
            <Glyph name="clock" />
            五分钟小事
          </h3>
          <p>{card.microAction}</p>
          {today && <MicroAction stamp={date + '-' + card.id} />}
        </div>
        <div className="desk-line">
          <button className="desk-btn" data-primary onClick={() => show(true)}>
            <Glyph name="share" />
            分享卡片
          </button>
          {today && <Invite path="/fortune" label="邀请朋友抽牌" />}
        </div>
      </div>
      {poster && (
        <PosterSheet
          render={render}
          title={card.title}
          kind="fortune"
          name={'office-zoo-' + (date || 'gallery') + '-' + card.id}
          onClose={() => show(false)}
        />
      )}
    </div>
  );
}
