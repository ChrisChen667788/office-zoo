import { useState, useLayoutEffect, useRef } from 'react';
import { ticketCopy } from './ticketIdentity';
import './actorTicket.css';

export function ActorTicket({
  masked,
  changeSide,
}: {
  masked: boolean;
  changeSide: (stage: boolean) => void;
}) {
  const [side, choose] = useState<'stage' | 'ride'>('ride');
  const [back, turn] = useState(false);
  const target = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    target.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    target.current?.closest('section')?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }, [back, side]);
  const text = ticketCopy(side, masked);
  return (
    <section className="oz-actor-ticket" aria-label="车票与工牌">
      <div className="oz-stub">
        <span>环线　·　旧厂门口</span>
        <strong>18:04</strong>
      </div>
      <div className="oz-ticket-tabs" role="group" aria-label="同一张票的两场戏">
        {(['ride', 'stage'] as const).map((k) => (
          <button
            key={k}
            ref={k === 'ride' ? target : undefined}
            type="button"
            aria-pressed={k === side}
            onClick={() => {
              if (k !== side) {
                changeSide(k === 'stage');
                choose(k);
                turn(false);
              }
            }}
          >
            {k === 'ride' ? '在车上' : '在台上'}
          </button>
        ))}
      </div>
      <div className="oz-ticket-copy" aria-live="polite" aria-atomic="true">
        {back ? (
          <>
            {text.credit && <strong>{text.credit}</strong>}
            <p>{text.reason}</p>
            {side === 'ride' && <small>{text.ticket}</small>}
          </>
        ) : (
          <p>“{text.quote}”</p>
        )}
      </div>
      <div className="oz-ticket-foot">
        <span>{masked ? '遮名默读' : side === 'stage' ? '舞台台词 · 默读' : '车上原声'}</span>
        <button type="button" aria-expanded={back} onClick={() => turn(!back)}>
          {back ? '翻回车票' : '翻看动机'}
        </button>
      </div>
    </section>
  );
}
