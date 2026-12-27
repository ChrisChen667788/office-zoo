import type { groupReplayByRound } from '@furball/shared';
import Glyph, { type GlyphName } from '../ui/Glyph';
import AiGeneratedBadge from '../ui/AiGeneratedBadge';
import './ReplayLog.css';

const eventIcons = new Map<string, GlyphName>([
  ['vote_out', 'vote'],
  ['vote_skip', 'vote'],
  ['ghost_vote', 'vote'],
  ['grudge_vote', 'vote'],
  ['human_speech', 'mic'],
  ['game_over', 'medal'],
  ['body_found', 'search'],
  ['protect', 'lock'],
  ['dual_start', 'office'],
]);

interface Props {
  rounds: ReturnType<typeof groupReplayByRound>;
  speechCount: number;
  eventCount: number;
}

export default function ReplayLog({ rounds, speechCount, eventCount }: Props) {
  const hasAI = rounds.some((r) => r.speeches.some((s) => s.byHuman === false && s.text));
  const hidden = rounds.reduce((n, g) => n + g.speeches.filter((s) => !s.text).length, 0);
  return (
    <section className="oz-recap" aria-labelledby="recap-title">
      <header>
        <h2 id="recap-title">对局记录</h2>
        {!!rounds.length && (
          <span>
            {eventCount} 个事件 · {speechCount} 条发言
          </span>
        )}
        {hasAI && <AiGeneratedBadge />}
      </header>
      {!rounds.length && <p className="oz-recap-note">这场只记录了结局和在场同事。</p>}
      {hidden > 0 && (
        <p className="oz-recap-note">
          <Glyph name="lock" size={16} />
          已隐藏 {hidden} 条原文，保留发言人和轮次。
        </p>
      )}
      {rounds.map((g) => (
        <article key={g.round}>
          <h3>{g.round === 0 ? '赛前' : '第 ' + g.round + ' 个工作日'}</h3>
          <ul>
            {g.events.map((event, i) => (
              <li key={'e' + i} className="oz-recap-event">
                <Glyph name={eventIcons.get(event.type) ?? 'clock'} size={17} />
                <span>{event.description}</span>
              </li>
            ))}
            {g.speeches.map((line, i) => (
              <li key={'s' + i} data-replay-speech="">
                <div className="oz-recap-who">
                  <strong>{line.playerName}</strong>
                  <span>
                    {line.byHuman === true ? '真人' : line.byHuman === false ? 'AI' : '来源未记录'}
                  </span>
                </div>
                {line.text ? (
                  <p>{line.text}</p>
                ) : (
                  <span className="oz-recap-hidden">
                    <Glyph name="lock" size={14} />
                    原文已隐藏
                  </span>
                )}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
