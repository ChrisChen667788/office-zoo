import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useCurtainStop } from './privacy';
import './ridePaper.css';

export type PaperState = 'apart' | 'joined' | 'form';
export function paperAt(page: string, counted: boolean, back: boolean): PaperState | undefined {
  if (page === 'wait' && back) return counted ? 'joined' : 'form';
  if (page === 'blank') return counted ? undefined : 'form';
  if (!counted) return;
  if (page === 'count') return 'apart';
  if (page === 'choice') return 'joined';
}

type Grip = { id: number; x: number; y: number; gap: number; movable: boolean };
export function moveHalf(g: Grip, x: number, y: number) {
  const distance = x - g.x;
  const slid = Math.max(0, Math.min(distance, g.gap));
  const sideways = Math.abs(y - g.y) > Math.max(16, Math.abs(distance) * 0.7);
  return {
    slid: sideways || !g.movable ? 0 : slid,
    sideways,
    ready: g.movable && !sideways && distance >= g.gap * 0.8,
    dragged: Math.hypot(distance, y - g.y) > 6,
  };
}

function RecordFace({ state }: { state: PaperState }) {
  return (
    <>
      <span className="oz-tear-left">
        <span>前门 · 上车</span>
        {state === 'form' ? (
          <span className="oz-blank-cell" data-empty="">
            未核实
          </span>
        ) : (
          <svg data-tally="" aria-hidden="true" viewBox="0 0 24 34" width="23" height="32">
            <path
              d="M13 4 Q10 21 11 30 M14 5 L12 25"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      <span className="oz-tear-right">
        <span>后门 · 下车</span>
        <strong>0 人</strong>
      </span>
    </>
  );
}

export function RidePaper({
  state,
  join,
  motion,
}: {
  state: PaperState;
  join: () => void;
  motion: boolean;
}) {
  const grip = useRef<Grip | null>(null);
  const suppress = useRef(false);
  const strip = useRef<HTMLButtonElement>(null);
  const [shift, slide] = useState(0);
  const cancel = useCallback(() => {
    const id = grip.current?.id;
    grip.current = null;
    if (id !== undefined) {
      suppress.current = true;
      if (strip.current?.hasPointerCapture?.(id)) strip.current.releasePointerCapture(id);
    }
    slide(0);
  }, []);
  useCurtainStop(cancel);
  useLayoutEffect(cancel, [motion, state, cancel]);
  useLayoutEffect(() => {
    const hidden = () => {
      if (document.hidden) cancel();
    };
    window.addEventListener('pagehide', cancel);
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', cancel);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [cancel]);
  function start(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || grip.current) {
      cancel();
      return;
    }
    suppress.current = false;
    const b = e.currentTarget;
    const left = b.querySelector('.oz-tear-left')!.getBoundingClientRect();
    const right = b.querySelector('.oz-tear-right')!.getBoundingClientRect();
    const movable = e.clientX <= left.right && e.clientY <= left.bottom && e.clientY >= left.top;
    try {
      b.setPointerCapture(e.pointerId);
    } catch {
      return;
    }
    grip.current = {
      id: e.pointerId,
      movable,
      x: e.clientX,
      y: e.clientY,
      gap: Math.max(16, right.left - left.right + 6),
    };
  }
  function move(e: ReactPointerEvent<HTMLButtonElement>, end = false) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const step = moveHalf(g, e.clientX, e.clientY);
    if (step.dragged) suppress.current = true;
    if (step.sideways && step.dragged) {
      cancel();
      return;
    }
    if (!end) {
      slide(step.slid);
      return;
    }
    grip.current = null;
    slide(0);
    if (step.ready && !document.hidden) {
      suppress.current = true;
      join();
    }
  }
  const desc =
    state === 'form'
      ? '修订表，前门上车人数未核实，后门下车零人'
      : '车票，前门上车一人，后门下车零人';
  if (state !== 'apart')
    return (
      <div className="oz-paper" role="img" aria-label={desc} data-paper={state} data-draw={motion}>
        <RecordFace state={state} />
      </div>
    );
  return (
    <button
      type="button"
      ref={strip}
      className="oz-paper"
      data-paper="apart"
      data-draw={motion}
      aria-label="把两半拼回去"
      aria-description={desc + '。点按、按回车，或将左半张向右拖动。'}
      style={{ '--oz-pull': shift + 'px' } as React.CSSProperties}
      onPointerDown={start}
      onPointerMove={(e) => move(e)}
      onPointerUp={(e) => move(e, true)}
      onLostPointerCapture={(e) => {
        if (grip.current?.id === e.pointerId) cancel();
      }}
      onPointerCancel={cancel}
      onClick={(e) => {
        if ((e.detail === 0 || !suppress.current) && !document.hidden) join();
      }}
    >
      <RecordFace state={state} />
      <span className="oz-join-hint">
        把两半拼回去 <span>点按或向右拖动 →</span>
      </span>
    </button>
  );
}
