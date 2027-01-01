import { memo, useLayoutEffect, useRef, useState } from 'react';
import type { Language } from './translation';
import './caption.css';

// Measure the rendered font, not codepoint count. Respect the rem floor:
// when two lines cannot fit, flow below rather than hiding enlarged text.
const Cue = memo(function Cue({ lang, text, pause }: { lang: 'zh' | 'en'; text: string; pause: () => void }) {
  const [extended, wrap] = useState(false);
  const node = useRef<HTMLSpanElement>(null);
  const gauge = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = node.current!;
    let width = -1,
      alive = true;
    function fit() {
      if (!alive || !el.isConnected || el.clientWidth < 1) return;
      width = el.clientWidth;
      el.style.removeProperty('font-size');
      const current = parseFloat(getComputedStyle(el).fontSize);
      const floor = Math.min(current, parseFloat(getComputedStyle(document.documentElement).fontSize));
      function fits() {
        return (
          el.scrollHeight <= 2 * parseFloat(getComputedStyle(el).lineHeight) + 1 &&
          el.scrollWidth <= el.clientWidth + 1
        );
      }
      if (fits()) {
        wrap(false);
        return;
      }
      let lo = floor,
        hi = current;
      while (hi - lo > 0.5) {
        const size = (hi + lo) / 2;
        el.style.fontSize = size + 'px';
        if (fits()) lo = size;
        else hi = size;
      }
      el.style.fontSize = lo + 'px';
      wrap(!fits());
    }
    fit();
    // Coalesce layout writes into the next frame. Safari can report
    // undelivered observations if the caption changes height in the observer.
    let frame: number | null = null;
    function schedule() {
      if (!alive || frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        fit();
      });
    }
    const watch =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (el.clientWidth !== width) schedule();
          })
        : undefined;
    watch?.observe(el);
    // Observe the root rem as well as available width. User text size can
    // change even when a fixed-width reading column stays the same.
    const textWatch = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined;
    if (gauge.current) textWatch?.observe(gauge.current);
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(fit);
    return () => {
      alive = false;
      if (frame !== null) cancelAnimationFrame(frame);
      watch?.disconnect();
      textWatch?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [text]);
  return (
    <>
      <i
        ref={gauge}
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: '1rem',
          height: '1rem',
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
      />
      <span lang={lang} ref={node} tabIndex={extended ? -1 : undefined}>
        {text}
      </span>
      {extended && (
        <button
          type="button"
          className="ozReadCue"
          onClick={() => {
            pause();
            node.current?.focus({ preventScroll: true });
            node.current?.scrollIntoView?.({ block: 'center' });
          }}
        >
          {lang === 'zh' ? '中文' : '英文'}超过两行 · 停下来读
        </button>
      )}
    </>
  );
});
export const Caption = memo(function Caption({
  pause,
  language,
  source,
  translation,
  idle,
}: {
  pause: () => void;
  language: Language;
  source: string;
  translation: string;
  idle: boolean;
}) {
  return (
    <blockquote className="ozCue" data-track={language} aria-live="off">
      {idle && language !== 'off' ? (
        <span className="ozLead">
          {language === 'en'
            ? 'A meeting, a motion sensor and three minutes to catch the bus.'
            : '一场散不了的会，一盏感应灯，还有三分钟要赶的车。'}
        </span>
      ) : (
        <>
          {(language === 'zh' || language === 'both') && <Cue pause={pause} lang="zh" text={source} />}
          {(language === 'en' || language === 'both') && <Cue pause={pause} lang="en" text={translation} />}
        </>
      )}
    </blockquote>
  );
});
