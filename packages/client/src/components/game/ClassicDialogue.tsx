import {seatLabel,seatNumber} from './ballotChoices';
import CompareQuotes from './CompareQuotes';
import {useT} from '../../utils/i18n';
import {roomText} from './relationshipModel';
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
} from 'react';
import { useLiveReader } from '../../hooks/useLiveReader';
import {
  useCurrentSpeaker,
  usePhase,
  usePlayers,
  useSpeechHistory,
  useSpeechPreview,
  type GamePlayer,
  type SpeechItem,
} from '../../stores/gameStore';
import { PERSONALITY_LABELS } from '../../constants/personalityLabels';
import { Icon } from '../../constants/icons';
import PersonaCard from '../character/PersonaCard';
import AiGeneratedBadge from '../ui/AiGeneratedBadge';
import Glyph from '../ui/Glyph';

type Evidence = NonNullable<SpeechItem['evidence']>[number];

// Evidence comes from the earlier part of this round's queue. Do not
// silently substitute a newer speech by the same player after a reconnect.
export function citedIndex(history: SpeechItem[], before: number, ref: Evidence) {
  const round = history[before]?.round;
  if (round == null || !ref.refToTextSnippet) return -1;
  const snippet = ref.refToTextSnippet;
  for (let i = before - 1; i >= 0; --i) {
    const row = history[i];
    if (row.round !== round) break;
    if (row.playerId !== ref.refToPlayerId) continue;
    if (
      row.text === snippet ||
      (snippet.endsWith('…') && snippet.length > 1 && row.text.startsWith(snippet.slice(0, -1)))
    )
      return i;
  }
  return -1;
}

export type DialogueHandle = { showQuote: (player: string, text: string) => void };
type Props = {
  trial?: boolean;
  textOnly?:boolean;
  gameId?: string;
  suspicion: Record<string, number>;
  onSuspect: (id: string) => void;
  quotes: Map<string, { byPlayerId: string; speechText: string }>;
};

const Line = memo(function Line({
  speech,
  seat,
  index,
  player,
  leak,
  highlight,
  cite,
}: {
  speech: SpeechItem;
  seat: string;
  index: number;
  player?: GamePlayer;
  leak?: string;
  highlight: boolean;
  cite: (index: number, ref: Evidence) => void;
}) {
  const personality = player?.personality && PERSONALITY_LABELS[player.personality];
  return (
    <article
      className="oz-speech-row"
      data-reader-row=""
      data-speech-index={index}
      data-speech-player={speech.playerId}
      data-highlighted={highlight || undefined}
      tabIndex={-1}
    >
      <div className="oz-speech-row-by">
        <PersonaCard asSheet playerName={speech.playerName} personality={player?.personality}>
          <span data-team={speech.team}>{seat && <span className="oz-seat-tag">{seat} · </span>}{speech.playerName}</span>
          <Glyph name="right" size={14} />
        </PersonaCard>
        {(speech.isHuman ?? (player?.controller === 'human')) && <span>真人</span>}
        {personality && (
          <span className="oz-speech-row-trait">
            <Icon src={personality.icon} emoji={personality.emoji} size={14} />
            {personality.label}
          </span>
        )}
        <span className="oz-speech-row-round">第 {speech.round} 轮</span>
      </div>
      <p>{speech.text}</p>
      {leak && (
        <span className="oz-speech-row-leak" title={leak.slice(0, 40)}>
          引用了前同事的爆料
        </span>
      )}
      {speech.evidence?.map((item, i) => (
        <span key={i}>
        <button
          type="button"
          className="oz-speech-row-cite"
          title={item.refToTextSnippet}
          onClick={() => cite(index, item)}
        >
          <Glyph name="quote" size={16} />
          引用 {item.refToPlayerName}
        </button>
        {import.meta.env.VITE_OZ_EVIDENCE === '1' && <CompareQuotes index={index} reference={i}/>}
        </span>
      ))}
    </article>
  );
});

export default forwardRef<DialogueHandle, Props>(function ClassicDialogue(
  { gameId, trial,textOnly, suspicion, onSuspect, quotes },
  handle,
) {
  const locale=useT().locale;
  const {t:dialogueT}=useMemo(()=>roomText(locale),[locale]);
  const heading=dialogueT('现场发言','Live chat','発言','실시간 발언');
  const players = usePlayers(),
    history = useSpeechHistory(),
    preview = useSpeechPreview();
  const phase = usePhase(),
    speaker = useCurrentSpeaker();
  const reader = useLiveReader('top', gameId, history.length);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [missing, setMissing] = useState('');
  const current = players.find((p) => p.id === speaker);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const { ref, reveal } = reader;
  const show = useCallback(
    (index: number, fallback: string) => {
      clearTimeout(timer.current);
      const row = ref.current?.querySelector<HTMLElement>('[data-speech-index="' + index + '"]');
      setMissing(row ? '' : fallback);
      setHighlight(row ? index : null);
      if (row) reveal(row);
      timer.current = setTimeout(
        () => {
          setHighlight(null);
          setMissing('');
        },
        row ? 2000 : 6000,
      );
    },
    [ref, reveal],
  );
  useImperativeHandle(
    handle,
    () => ({
      showQuote(player, text) {
        let at = history.length - 1;
        while (at >= 0 && (history[at].playerId !== player || history[at].text !== text)) at--;
        show(at, '本机缺少这条发言记录。');
      },
    }),
    [history, show],
  );
  const latest = useRef(history);
  useLayoutEffect(() => {
    latest.current = history;
  }, [history]);
  const cite = useCallback(
    (index: number, ev: Evidence) => {
      show(
        citedIndex(latest.current, index, ev),
        '本机仅有摘录 · ' + ev.refToPlayerName + '「' + ev.refToTextSnippet + '」',
      );
    },
    [show],
  );
  const lines = useMemo(() => {
    const leaks = Array.from(quotes);
    return history
      .slice()
      .reverse()
      .map((s, i) => {
        const index = history.length - 1 - i;
        return (
          <Line
            key={index}
            speech={s}
            seat={seatLabel(dialogueT,seatNumber(players,s.playerId))}
            index={index}
            player={players.find((p) => p.id === s.playerId)}
            highlight={index === highlight}
            cite={cite}
            leak={leaks.find(([, q]) => q.byPlayerId === s.playerId && q.speechText === s.text)?.[0]}
          />
        );
      });
  }, [history, players, highlight, cite, quotes, dialogueT]);
  return (
    <section className="oz-dialogue" aria-label={heading}>
      <div className="oz-reader-bar">
        <h2>{textOnly?dialogueT('发言 · 仅字幕','Captions only','字幕のみ','자막만'):heading}</h2>
        <AiGeneratedBadge />
        {trial && <span className="oz-trial-badge">{dialogueT('预设台词','Scripted','台本あり','대본')}</span>}
        {reader.paused ? (
          <button type="button" className="oz-reader-jump" onClick={reader.resume}>
            <Glyph name="jumpUp" size={16} />
            {reader.unread > 0 ? reader.unread + ' 条新发言' : '回到现场'}
          </button>
        ) : (
          current &&
          phase === 'discussion' && (
            <button
              type="button"
              className="oz-suspect"
              aria-label={'觉得' + current.name + '在演，已标记' + (suspicion[current.id] ?? 0) + '次'}
              title="觉得当前发言人在演？标记后计入本轮热度"
              onClick={() => onSuspect(current.id)}
            >
              <Glyph name="search" size={16} />
              在演{suspicion[current.id] ? ' · ' + suspicion[current.id] : ''}
            </button>
          )
        )}
      </div>
      {missing && (
        <div role="status" className="oz-speech-row-note">
          {missing}
        </div>
      )}
      <div
        role="region"
        aria-label="发言记录，最新在前"
        className="oz-speech-list"
        tabIndex={0}
        ref={reader.ref}
        onScroll={reader.onScroll}
        onKeyDown={reader.onKeyDown}
      >
        {preview && (
          <div data-testid="live-speech" className="oz-live-line">
            <div role="status" aria-atomic="true">{seatLabel(dialogueT,seatNumber(players,preview.playerId))} {players.find((p) => p.id === preview.playerId)?.name} · {dialogueT('正在发言','Speaking','発言中','발언 중')}</div>
            <span aria-live="off">{preview.text}</span>
          </div>
        )}
        {lines}
        {!preview && !history.length && (
          <div className="oz-wait">{phase === 'discussion' ? '正在准备发言…' : '等待全员大会…'}</div>
        )}
      </div>
    </section>
  );
});
