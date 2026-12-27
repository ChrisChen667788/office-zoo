import type { NegotiationCue } from '@furball/shared';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface FiredMessage {
  id: string;
  role: 'user' | 'hr' | 'lawyer' | 'system';
  content: string;
  timestamp: number;
  cue?: NegotiationCue;
  round?: number;
  outcomeSource?: 'model' | 'round-limit' | 'unrated-limit' | null;
  scoreUnavailable?: boolean;
  scores?: FiredScores;
  keyMoment?: string;
  /** On system error messages: which action to retry (e.g., 'send:msg-id', 'init'). */
  retryAction?: 'init' | { type: 'send'; text: string };
}

export interface FiredScores {
  legalKnowledge: number;
  negotiationSkill: number;
  emotionalControl: number;
  evidenceAwareness: number;
}

export interface FiredSuggestion {
  text: string;
  style: string;
}

export interface FiredOutcome {
  compensationMonths: number;
  maxPossible: number;
  summary: string;
}

export type PersonalityId = 'rookie' | 'veteran' | 'demon';

interface FiredStore {
  // Setup
  scenarioId: string | null;
  personalityId: PersonalityId;

  // Conversation
  messages: FiredMessage[];

  draft: string;
  interrupted: 'opening' | 'reply' | null;
  saveDraft: (draft: string, interrupted?: 'opening' | 'reply') => void;
  commitReply: (reply: FiredMessage[], outcome?: FiredOutcome | null) => void;

  // State
  isLoading: boolean;
  isOver: boolean;
  currentScores: FiredScores;
  suggestions: FiredSuggestion[];

  // Result
  outcome: FiredOutcome | null;

  // Actions
  setScenario: (id: string) => void;
  setPersonality: (id: PersonalityId) => void;
  addMessage: (msg: FiredMessage) => void;
  setLoading: (loading: boolean) => void;
  setSuggestions: (suggestions: FiredSuggestion[]) => void;
  updateScores: (scores: FiredScores) => void;
  setOutcome: (outcome: FiredOutcome) => void;
  setIsOver: (over: boolean) => void;
  reset: () => void;
}

const initialScores: FiredScores = {
  legalKnowledge: 0,
  negotiationSkill: 0,
  emotionalControl: 0,
  evidenceAwareness: 0,
};

const STORAGE_KEY = 'fired-session';

export const useFiredStore = create<FiredStore>()(
  persist(
    (set) => ({
      scenarioId: null,
      personalityId: 'veteran',
      draft: '',
      interrupted: null,
      messages: [],
      isLoading: false,
      isOver: false,
      currentScores: { ...initialScores },
      suggestions: [],
      outcome: null,

      saveDraft: (draft, interrupted) => set({ draft, interrupted: interrupted ?? null }),
      // Messages, scores and the draft change in one sessionStorage write.
      commitReply: (reply, outcome) => set((s) => ({
        messages: [...s.messages.filter(m => !m.retryAction), ...reply],
        currentScores: reply.find(m => m.role === 'hr')?.scores ?? s.currentScores,
        isOver: !!outcome,
        outcome: outcome ?? null,
        draft: '',
        interrupted: null,
      })),

      setScenario: (id) => set(s => s.scenarioId === id ? s : { scenarioId: id, draft: '', interrupted: null }),

      setPersonality: (id) => set(s => s.personalityId === id ? s : { personalityId: id, draft: '', interrupted: null }),

      addMessage: (msg) => set((s) => ({
        messages: [...s.messages, msg],
      })),

      setLoading: (loading) => set({ isLoading: loading }),

      setSuggestions: (suggestions) => set({ suggestions }),

      updateScores: (scores) => set({ currentScores: scores }),

      setOutcome: (outcome) => set({ outcome }),

      setIsOver: (over) => set({ isOver: over }),

      reset: () => {
        sessionStorage.removeItem(STORAGE_KEY);
        set({
          scenarioId: null,
          personalityId: 'veteran',
          draft: '',
          interrupted: null,
          messages: [],
          isLoading: false,
          isOver: false,
          currentScores: { ...initialScores },
          suggestions: [],
          outcome: null,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      // Persist conversation & result state; skip transient UI flags
      partialize: (state) => ({
        scenarioId: state.scenarioId,
        personalityId: state.personalityId,
        messages: state.messages,
        draft: state.draft,
        interrupted: state.interrupted,
        isOver: state.isOver,
        currentScores: state.currentScores,
        outcome: state.outcome,
      }),
    },
  ),
);
