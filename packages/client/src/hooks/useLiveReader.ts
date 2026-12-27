import { type KeyboardEvent, useCallback, useLayoutEffect, useRef, useState } from 'react';

// Events grow at the bottom. New speeches and their temporary transcript
// arrive at the top. Anchor to a specific visible row, not a percentage.
type Edge = 'top' | 'bottom';
type Anchor = { row: HTMLElement; offset: number };
const tolerance = 3;

function offset(panel: HTMLElement, row: HTMLElement) {
  return row.getBoundingClientRect().top - panel.getBoundingClientRect().top;
}

function visibleRow(panel: HTMLElement): Anchor | null {
  const top = panel.getBoundingClientRect().top;
  for (const row of panel.children) {
    if (!(row instanceof HTMLElement) || !row.hasAttribute('data-reader-row')) continue;
    const rect = row.getBoundingClientRect();
    if (rect.bottom > top + tolerance && rect.top < top + panel.clientHeight) {
      return { row, offset: rect.top - top };
    }
  }
  return null;
}

// A compact layout may itself scroll inside the area between the match
// header and the dock. Only a deliberate jump may reveal that region.
// Keep any already visible content in place, including the page itself.
function expose(panel: HTMLElement, target: HTMLElement, edge: Edge) {
  for (let parent = panel.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (
      parent.scrollHeight <= parent.clientHeight ||
      !/^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)
    )
      continue;
    const top = parent.getBoundingClientRect().top + parent.clientTop;
    const bottom = top + parent.clientHeight;
    const rect = target.getBoundingClientRect();
    if (rect.height > parent.clientHeight) {
      parent.scrollTop += edge === 'top' ? rect.top - top : rect.bottom - bottom;
    } else if (rect.top < top) parent.scrollTop += rect.top - top;
    else if (rect.bottom > bottom) parent.scrollTop += rect.bottom - bottom;
  }
}

export function useLiveReader(edge: Edge, room: string | undefined, count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const anchor = useRef<Anchor | null>(null);
  const following = useRef(true);
  const [readThrough, setReadThrough] = useState<number | null>(null);
  const seen = useRef(count);

  const remember = useCallback(() => {
    const panel = ref.current;
    if (!panel) return;
    const gap = edge === 'top' ? panel.scrollTop : panel.scrollHeight - panel.clientHeight - panel.scrollTop;
    const live = gap <= tolerance;
    anchor.current = live ? null : visibleRow(panel);
    if (following.current === live) return;
    following.current = live;
    setReadThrough(live ? null : seen.current);
  }, [edge]);

  const restore = useCallback(() => {
    const panel = ref.current;
    if (!panel) return;
    if (following.current) {
      const target = edge === 'top' ? 0 : Math.max(0, panel.scrollHeight - panel.clientHeight);
      if (Math.abs(panel.scrollTop - target) > 0.5) panel.scrollTop = target;
      return;
    }
    const saved = anchor.current;
    if (saved && saved.row.parentElement === panel) {
      const diff = offset(panel, saved.row) - saved.offset;
      if (Math.abs(diff) > 0.5) panel.scrollTop += diff;
      // No need to walk a long history for every streaming update. The
      // normal scroll handler captures a fresh anchor when the user moves.
      const gap =
        edge === 'top' ? panel.scrollTop : panel.scrollHeight - panel.clientHeight - panel.scrollTop;
      if (gap > tolerance && Math.abs(offset(panel, saved.row) - saved.offset) <= 0.5) return;
    }
    remember();
  }, [edge, remember]);

  useLayoutEffect(() => {
    following.current = true;
    anchor.current = null;
    setReadThrough(null);
    const panel = ref.current;
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(restore);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [room, restore]);

  // Reconcile before paint, including changes to a preview with the same
  // message count. The normal scroll event then records the final offset.
  useLayoutEffect(() => {
    seen.current = count;
    restore();
  });

  const resume = () => {
    following.current = true;
    anchor.current = null;
    setReadThrough(null);
    restore();
    const panel = ref.current;
    if (panel) {
      expose(panel, panel, edge);
      panel.focus({ preventScroll: true });
    }
  };

  // Browser End may scroll a surrounding column instead when a compact
  // panel has just received focus. Handle only the region's own keypress.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target !== event.currentTarget ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const panel = event.currentTarget;
    const target = event.key === 'Home' ? 'top' : 'bottom';
    panel.scrollTop = target === 'top' ? 0 : Math.max(0, panel.scrollHeight - panel.clientHeight);
    expose(panel, panel, target);
    remember();
  };

  const reveal = useCallback(
    (row: HTMLElement) => {
      const panel = ref.current;
      if (!panel || row.parentElement !== panel) return;
      panel.scrollTop += offset(panel, row) - 6;
      expose(panel, row, 'top');
      row.focus({ preventScroll: true });
      remember();
    },
    [remember],
  );

  return {
    ref,
    onScroll: remember,
    onKeyDown,
    resume,
    reveal,
    paused: readThrough !== null,
    unread: readThrough === null ? 0 : Math.max(0, count - readThrough),
  };
}
