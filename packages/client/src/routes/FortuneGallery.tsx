import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Desk, LoadState, useDeskData, Notice } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Reading, { tint } from '../components/FortuneShareCardModal';
import { FortuneSeal } from '../components/FortuneSeal';
import { grade, tags, readDeck } from '../utils/fortuneShareCard';
export default function FortuneGallery() {
  const { value: deck, ...state } = useDeskData('/api/fortune/deck', readDeck);
  const [query, update] = useState(''),
    [tier, filter] = useState('');
  const [params, set] = useSearchParams();
  const selected = deck?.find((c) => c.id === params.get('card'));
  const shown = deck?.filter(
    (c) =>
      (!tier || grade(c.vibeScore) === tier) &&
      (c.title + tags[c.tag]).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Desk tone="deal" back="今日签" to="/fortune">
      <div className="oracle-top">
        <h1>班味牌库</h1>
        <input
          className="desk-field"
          type="search"
          aria-label="搜索牌名或主题"
          placeholder="搜索牌名或主题"
          value={query}
          onChange={(e) => update(e.target.value)}
        />
      </div>
      {!deck ? (
        <LoadState label="牌库" {...state} />
      ) : (
        <>
          <div className="desk-line oracle-filters" role="group" aria-label="按运势筛选">
            {['', '大吉', '小吉', '中平', '小凶', '大凶'].map((t) => (
              <button
                key={t}
                className="desk-btn"

                aria-pressed={tier === t}
                onClick={() => filter(t)}
              >
                {t || '全部'} {deck.filter((c) => !t || grade(c.vibeScore) === t).length}
              </button>
            ))}
          </div>
          <div className="desk-detail" role="status">
            共 {shown?.length} 张 · 看牌不会改变今日签
          </div>
          {!shown?.length && (
            <div className="desk-empty">
              没有找到匹配的牌
              <button
                className="desk-btn"
                onClick={() => {
                  update('');
                  filter('');
                }}
              >
                清空筛选
              </button>
            </div>
          )}
          <div className="oracle-grid">
            {shown?.map((card) => (
              <button
                className="oracle"
                key={card.id}
                style={tint(card)}
                onClick={(e) => {
                  e.currentTarget.focus({ preventScroll: true });
                  set({ card: card.id }, { replace: true });
                }}
                aria-haspopup="dialog"
              >
                <FortuneSeal card={card} />
                <strong>{card.title}</strong>
                <span>
                  {grade(card.vibeScore)} · {card.vibeScore}
                </span>
              </button>
            ))}
          </div>
          {selected ? (
            <Sheet title="牌库选摘" onClose={() => set({}, { replace: true })}>
              <div className="desk-confirm">
                <Reading card={selected} />
              </div>
            </Sheet>
          ) : (
            params.has('card') && <Notice error>这张牌已不在牌库中。</Notice>
          )}
        </>
      )}
    </Desk>
  );
}
