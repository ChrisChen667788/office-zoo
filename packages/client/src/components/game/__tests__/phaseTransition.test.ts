// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import PhaseTransitionOverlay from '../PhaseTransitionOverlay';
import { GAME_PHASES } from '../../../constants/gamePhases';
import { useGameStore } from '../../../stores/gameStore';

const flags = vi.hoisted(() => ({ reduce: false, play: vi.fn() }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  useReducedMotion: () => flags.reduce,
}));
vi.mock('../../../utils/sfx', () => ({ sfx: { playPhaseTransition: flags.play } }));
const actions = useGameStore.getState().actions;
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  flags.play.mockClear();
  actions.reset();
});

it.each(['delta', 'final', 'speaker', 'meeting', 'reduced'])('yields before the next paint on %s', (mode) => {
  flags.reduce = mode === 'reduced';
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const el = document.createElement('div');
  const root = createRoot(el);
  actions.setGameId('desk');
  const phase = (name: string) =>
    act(() => actions.updateState({ phase: name, round: 1, players: [{ id: 'a' }] }));
  const delta = { gameId: 'desk', playerId: 'a', text: '首句', round: 1, seq: 1 };
  try {
    act(() => root.render(createElement(StrictMode, {}, createElement(PhaseTransitionOverlay))));
    expect(el.textContent).toBe('');
    phase('discussion');
    expect(flags.play).toHaveBeenCalledOnce();
    if (mode === 'reduced') {
      expect(el.textContent).toBe('');
      return;
    }
    expect(el.textContent).toContain(GAME_PHASES.discussion.label);
    expect(el.querySelector('img')?.getAttribute('src')).toBe(GAME_PHASES.discussion.icon);
    if (mode === 'delta') {
      act(() => actions.previewSpeech(delta));
      expect(el.textContent).toBe('');
      act(() => actions.retractPreview({ ...delta, seq: 2 }));
    }
    if (mode === 'final') act(() => actions.addSpeech({ playerId: 'a', playerName: 'A', text: '终稿' }));
    if (mode === 'speaker') act(() => actions.setSpeaker('a'));
    if (mode === 'meeting') phase('meeting');
    expect(el.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(el.textContent).toBe('');
    phase('voting');
    expect(el.textContent).toContain(GAME_PHASES.voting.label);
    expect(flags.play).toHaveBeenCalledTimes(2);
    phase('vote_result');
    expect(el.textContent).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    act(() => root.unmount());
  }
});
