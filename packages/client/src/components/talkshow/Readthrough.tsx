import { useLayoutEffect, useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { publicReading, readEntry, stageActor, type ReadingId } from '@furball/shared';
import { performances } from './readings';
import Glyph from '../ui/Glyph';
import './readthrough.css';

const path = '/talkshow/read';
export default function Readthrough() {
  const { state, hash, search } = useLocation();
  // A bare deep link is safe and opens only public text.
  const entry =
    hash || search
      ? null
      : state === null
        ? publicReading('meeting-light', 'library')
        : readEntry(state);
  const navigate = useNavigate();
  function exit() {
    navigate(entry?.source === 'home' ? '/' : '/talkshow', { replace: true });
  }
  const select = (id: ReadingId) =>
    navigate(path, { replace: true, state: publicReading(id, 'curtain') });
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const endAction = useRef<HTMLButtonElement>(null);
  const [large, setLarge] = useState(false);
  const script = entry && performances[entry.publicEpisodeId];
  const actor = stageActor(entry?.actorId);
  const length = script?.lines.length ?? 0;
  const done = index >= length;
  const mainAction = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [entry?.publicEpisodeId]);
  useLayoutEffect(() => {
    if (done) endAction.current?.focus({ preventScroll: true });
    else if (document.activeElement === document.body && index > 0)
      mainAction.current?.focus({ preventScroll: true });
    if (paper.current && length) {
      const rect = paper.current.getBoundingClientRect();
      if (index > 0 || rect.top < 0)
        paper.current.scrollIntoView({ block: rect.height > innerHeight ? 'start' : 'nearest' });
    }
  }, [index, done]);
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey
      )
        return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        exit();
        return;
      }
      if (!length || (e.target as HTMLElement)?.matches?.('input,select,textarea,[contenteditable]'))
        return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setIndex((i) => Math.min(length, Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1))));
      }
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });
  const switchTo = (id: ReadingId) => {
    setIndex(0);
    select(id);
  };
  const back = entry?.source === 'home' ? '返回大厅' : '返回段子库';
  return (
    <main className="oz-reading">
      <header>
        <button onClick={exit}>
          <Glyph name="back" />
          {back}
        </button>
        {length > 0 && (
          <button aria-pressed={large} onClick={() => setLarge((v) => !v)}>
            <span aria-hidden="true">Aa</span>
            {large ? '标准字号' : '放大正文'}
          </button>
        )}
      </header>
      {!entry || !script || !length ? (
        <section role="alert">
          <h1 tabIndex={-1} ref={heading}>
            这份台本无法打开
          </h1>
          <p>链接无效或缺段。可以从第一篇读起。</p>
          <button className="go" onClick={() => switchTo('meeting-light')}>
            打开周屿的台本
          </button>
        </section>
      ) : (
        <>
          <div className="row">
            <div className="read-tag">
              <Glyph name="ticket" /> {script.label}
            </div>
            <span>AI 角色 · 仅文字</span>
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {script.title}
          </h1>
          <div className="reading-paper" ref={paper}>
            <div className="row">
              <b>{actor ? actor.name + '　/　' + actor.job : '往期单口选段'}</b>
              <span>{done ? '散场' : index + 1 + ' / ' + length}</span>
            </div>
            <div className="beats" aria-hidden="true">
              {script.lines.map((_, i) => (
                <i key={i} className={i <= index ? 'read' : ''} />
              ))}
            </div>
            <div className={large ? 'line large' : 'line'} aria-live="polite" aria-atomic>
              {done ? (
                <div>
                  <small>接下来可以读</small>
                  <strong>{performances[script.next].title}</strong>
                </div>
              ) : (
                <p>{script.lines[index]}</p>
              )}
            </div>
            <div className="read-controls">
              <button disabled={!index} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
                <Glyph name="prev" />
                上一段
              </button>
              {done ? (
                <button className="go" ref={endAction} onClick={() => switchTo(script.next)}>
                  下一篇
                  <Glyph name="right" />
                </button>
              ) : (
                <button
                  className="go"
                  ref={mainAction}
                  onClick={() => setIndex((i) => Math.min(length, i + 1))}
                >
                  {index === length - 1 ? '读完了' : '下一段'}
                  <Glyph name="next" />
                </button>
              )}
            </div>
          </div>
          <div className="row foot">
            <span>左右键翻段，Esc 退出</span>
            {done ? (
              <button
                onClick={() => {
                  setIndex(0);
                  heading.current?.focus();
                }}
              >
                <Glyph name="retry" />
                再读一次
              </button>
            ) : (
              <button onClick={() => navigate('/', { replace: true })}>
                回大厅
                <Glyph name="right" />
              </button>
            )}
          </div>
          {actor && (
            <details key={entry.publicEpisodeId}>
              <summary>
                <span>
                  <Glyph name="card" />
                  演员手册
                </span>
                <Glyph name="down" />
              </summary>
              <p>
                {actor.name}，{actor.age} 岁。{actor.prop}
              </p>
            </details>
          )}
          <nav aria-label="其他试演稿">
            {(Object.keys(performances) as ReadingId[])
              .filter((id) => id !== entry.publicEpisodeId)
              .map((id) => (
                <button key={id} onClick={() => switchTo(id)}>
                  <span>{performances[id].label}</span>
                  {performances[id].title}
                  <Glyph name="right" />
                </button>
              ))}
          </nav>
        </>
      )}
    </main>
  );
}
