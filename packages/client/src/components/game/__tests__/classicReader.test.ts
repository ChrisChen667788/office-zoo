// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { useGameStore, type SpeechItem } from '../../../stores/gameStore';
import { useLiveReader } from '../../../hooks/useLiveReader';
import { citedIndex } from '../ClassicDialogue';

const actions = useGameStore.getState().actions;
afterEach(() => {
  actions.reset();
  vi.unstubAllGlobals();
});

const candidate = (text: string, round = 1, playerId = 'a'): SpeechItem => ({
  round,
  playerId,
  playerName: '甲',
  text,
});
const link = {
  refToPlayerId: 'a',
  refToTextSnippet: '散会…',
  refToPlayerName: '甲',
  kind: 'mention' as const,
};

it('matches only a preceding line with the same speaker, round and quoted prefix', () => {
  const lines = [
    candidate('散会啦'),
    candidate('散会了'),
    candidate('散会了吗', 1, 'b'),
    candidate('另一句'),
    candidate('引用', 1, 'c'),
    candidate('散会吧'),
  ];
  expect(citedIndex(lines, 4, link)).toBe(1);
  expect(citedIndex(lines, 4, { ...link, refToTextSnippet: '散会啦' })).toBe(0);
  expect(citedIndex(lines, 4, { ...link, refToTextSnippet: '散会吧' })).toBe(-1);
  expect(citedIndex(lines, 4, { ...link, refToTextSnippet: '…' })).toBe(-1);
  expect(citedIndex(lines, 0, link)).toBe(-1);
  expect(citedIndex([...lines, candidate('跨轮', 2)], 6, link)).toBe(-1);
});

it('records the delivered round locally without mutating the socket message or importing an old round', () => {
  const msg = candidate('第一条', 90);
  actions.updateState({ phase: 'discussion', round: 1, players: [] });
  actions.addSpeech(msg);
  actions.updateState({ phase: 'discussion', round: 2, players: [] });
  actions.addSpeech(candidate('第二条'));
  expect(useGameStore.getState().speechHistory.map((x) => x.round)).toEqual([1, 2]);
  expect(msg.round).toBe(90);
  actions.reset();
  expect(useGameStore.getState().speechHistory).toEqual([]);
});

it.each(['top', 'bottom'] as const)(
  'keeps a reader attached to a message, then follows the live %s edge',
  (edge) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let reader!: ReturnType<typeof useLiveReader>;
    let height = 400;
    let start = 100;
    function Pane({ room, count }: { room: string; count: number }) {
      reader = useLiveReader(edge, room, count);
      return createElement(
        'div',
        { onScroll: reader.onScroll, onKeyDown: reader.onKeyDown, ref: reader.ref, tabIndex: 0 },
        createElement('article', { 'data-reader-row': '' }),
      );
    }
    const draw = (count: number, room = 'a') =>
      act(() => root.render(createElement(StrictMode, {}, createElement(Pane, { count, room }))));
    try {
      draw(5);
      const panel = reader.ref.current!;
      Object.defineProperties(panel, { scrollHeight: { get: () => height }, clientHeight: { value: 120 } });
      const row = panel.firstElementChild!;
      row.getBoundingClientRect = () => new DOMRect(0, start - panel.scrollTop, 360, 90);
      draw(5);
      expect(panel.scrollTop).toBe(edge === 'bottom' ? 280 : 0);
      act(() => {
        panel.scrollTop = 119;
        reader.onScroll();
      });
      expect(reader.paused).toBe(true);
      start += 42;
      height += 42;
      draw(5);
      expect(panel.scrollTop).toBe(161);
      expect(reader.unread).toBe(0);
      start -= 24;
      height += 90;
      draw(7);
      expect(panel.scrollTop).toBe(137);
      expect(reader.unread).toBe(2);
      act(() => {
        reader.resume();
      });
      expect(panel.scrollTop).toBe(edge === 'bottom' ? 412 : 0);
      expect(document.activeElement).toBe(panel);
      expect(reader.paused).toBe(false);
      const press = (key: string, el: Element = panel) =>
        act(() => {
          el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        });
      const away = edge === 'top' ? 'End' : 'Home';
      press(away, row);
      expect(reader.paused).toBe(false);
      press(away);
      expect(reader.paused).toBe(true);
      expect(panel.scrollTop).toBe(edge === 'top' ? 412 : 0);
      press(edge === 'top' ? 'Home' : 'End');
      expect(reader.paused).toBe(false);
      height += 20;
      draw(8);
      expect(panel.scrollTop).toBe(edge === 'bottom' ? 432 : 0);
      act(() => {
        panel.scrollTop = 91;
        reader.onScroll();
      });
      draw(2, 'next');
      expect(reader.unread).toBe(0);
      expect(reader.paused).toBe(false);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  },
);
