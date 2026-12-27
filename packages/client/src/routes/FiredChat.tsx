import Glyph from '../components/ui/Glyph';
import { readChatResponse, type ChatTurn } from '../utils/negotiationTurn';
import { LiveTurn, PracticeHint } from '../components/NegotiationReview';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useFiredStore, type FiredMessage, type FiredScores } from '../stores/firedStore';
import { SCENARIOS as SHARED_SCENARIOS } from '@furball/shared';
import { uid as genId } from '../utils/uid';
import { getUserId } from '../utils/userId';
import { trackEvent } from '../utils/analytics';
import Sheet from '../components/ui/Sheet';
import AiGeneratedBadge from '../components/ui/AiGeneratedBadge';
import { useT } from '../utils/i18n';
import { autostartLevel, isAutostart } from '../utils/firedAutostart';
import { firedChatErrorFrom, firedChatErrorText } from '../utils/firedChatError';

const PERSONALITY_LABELS: Record<string, string> = {
  rookie: '菜鸟HR',
  veteran: '老油条HR',
  demon: '魔鬼HR',
};

/* ------------------------------------------------------------------ */
/*  Score dimension labels                                             */
/* ------------------------------------------------------------------ */

const SCORE_DIMENSIONS: Array<{ key: keyof FiredScores; label: string; shortLabel: string; color: string }> = [
  { key: 'legalKnowledge', label: '法律知识', shortLabel: '法律', color: '#4c9eff' },
  { key: 'negotiationSkill', label: '谈判技巧', shortLabel: '谈判', color: '#ff8a4c' },
  { key: 'emotionalControl', label: '情绪控制', shortLabel: '情绪', color: '#9cff57' },
  { key: 'evidenceAwareness', label: '证据意识', shortLabel: '证据', color: '#c493ff' },
];

/* ------------------------------------------------------------------ */
/*  API helpers                                                        */
/* ------------------------------------------------------------------ */

// Relative URL — Vite proxies /api → :3100 in dev (vite.config.ts), and
// in prod the server serves the static client from the same origin so no
// cross-port traffic happens. Was previously hardcoded to
// `http://${hostname}:3100/api/fired` which broke HTTPS deploys (mixed
// content) and any reverse-proxied setup that doesn't expose port 3100.
const API_BASE = '/api/fired';
const REQUEST_TIMEOUT_MS = 30000;
const MAX_ROUNDS = 10;

/** Filter to only user/hr messages for the server API */
function toChatMessages(msgs: FiredMessage[]) {
  return msgs
    .filter((m) => m.role === 'user' || m.role === 'hr')
    .map((m) => ({ role: m.role, content: m.content }));
}

/** Keep the deadline active until the response body is consumed. */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  externalSignal?: AbortSignal,
  turn?: ChatTurn,
) {
  const controller = new AbortController();
  const timeout = new DOMException('Request timed out', 'TimeoutError');
  const timer = setTimeout(() => controller.abort(timeout), REQUEST_TIMEOUT_MS);
  const cancel = () => controller.abort();
  if (externalSignal?.aborted) cancel();
  else externalSignal?.addEventListener('abort', cancel, { once: true });
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw await firedChatErrorFrom(res);
    return turn ? await readChatResponse(res, turn, controller.signal) : await res.json();
  } catch (err) {
    if (controller.signal.reason === timeout) throw timeout;
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', cancel);
  }
}

async function sendChat(
  body: {
    scenarioId: string;
    personalityId: string;
    messages: FiredMessage[];
  },
  signal: AbortSignal,
  preview: ChatTurn['preview'],
): Promise<Awaited<ReturnType<typeof readChatResponse>>> {
  const turnId = genId();
  return fetchWithTimeout(
    `${API_BASE}/chat`,
    {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream, application/json',
        'Content-Type': 'application/json',
        // v0.8.2 — pseudonymous id so the server can pull this user's
        // PRIOR scenario memories and inject them into the HR system
        // prompt for pre-empting repeated tactics.
        'X-User-Id': getUserId(),
      },
      body: JSON.stringify({
        turnId,
        scenarioId: body.scenarioId,
        personalityId: body.personalityId,
        messages: toChatMessages(body.messages),
      }),
    },
    signal,
    { id: turnId, round: body.messages.filter(m => m.role === 'user').length, preview },
  );
}

async function fetchSuggestions(
  body: {
    scenarioId: string;
    personalityId: string;
    messages: FiredMessage[];
  },
  signal?: AbortSignal,
) {
  return fetchWithTimeout(
    `${API_BASE}/suggest`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // v0.8.2 — same memory id as /chat. Suggestions are colocated
        // server-side so eventually we'll want them memory-aware too.
        'X-User-Id': getUserId(),
      },
      body: JSON.stringify({
        scenarioId: body.scenarioId,
        messages: toChatMessages(body.messages),
      }),
    },
    signal,
  );
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function FiredChat() {
  const navigate = useNavigate();
  const {
    scenarioId,
    personalityId,
    messages,
    isLoading,
    isOver,
    currentScores,
    suggestions,
    addMessage,
    setLoading,
    setSuggestions,
    setScenario,
    setPersonality,
    reset: resetFired,
  } = useFiredStore();
  const location = useLocation();

  const { draft, interrupted, saveDraft, commitReply } = useFiredStore();
  const [preview, setPreview] = useState('');
  const inputText = isLoading ? '' : draft;
  const publishFor = (controller: AbortController) => (text: string) => {
    if (inflightRef.current === controller && !controller.signal.aborted) setPreview(text);
  };
  const [keyMomentFlash, setKeyMomentFlash] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const resize = () => { if (desktop.matches) setShowPanel(false); };
    desktop.addEventListener('change', resize);
    return () => desktop.removeEventListener('change', resize);
  }, []);
  /** v1.3.2 — when the user has a quiz profile, the server returns
   *  archetypeContext on every /chat response. We surface it as a one-shot
   *  banner under the header so the user knows the HR is reading their
   *  archetype. Set on first /chat response, persists for the round. */
  const [archetypeNotice, setArchetypeNotice] = useState<{
    name: string; emoji: string; aggressiveness: 'subtle' | 'medium' | 'full';
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const greetingSent = useRef(false);
  const inflightRef = useRef<AbortController | null>(null);

  const suggestionsRef = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<FiredMessage | null>(null);
  const [resumePrompt, setResumePrompt] = useState(false);
  const [notice, setNotice] = useState(() => {
    // Safari may report a failed fetch before pagehide on reload.
    const retry = messages.at(-1)?.retryAction;
    return !isAutostart(location.search) && draft && retry && retry !== 'init' && retry.text === draft
      ? '已找回上次的草稿。本轮未计分，请确认后再发送。' : '';
  });
  const resultTimer = useRef<number | undefined>(undefined);
  const flashTimer = useRef<number | undefined>(undefined);

  /** How many user messages have been sent — drives the round counter. */
  const userTurnCount = useMemo(
    () => messages.filter((m) => m.role === 'user').length,
    [messages],
  );

  // v6.169 — 首页「5 分钟速通」:?autostart=true 直接装上第一关并开聊(跳过选关)。
  // 必须排在下面的「没选场景就回列表」之前,且那条判断要放过 autostart。
  const autostart = isAutostart(location.search);
  useEffect(() => {
    if (!autostart) return;
    const level = autostartLevel();
    resetFired();
    setScenario(level.scenarioId);
    setPersonality(level.personalityId);
    try { sessionStorage.setItem('office-zoo.active-level', String(level.level)); } catch { /* noop */ }
    // 去掉查询参数:刷新页面不会再次重置进行中的对话。
    navigate('/fired/chat', { replace: true });
  }, [autostart, navigate, resetFired, setScenario, setPersonality]);

  // Redirect if no scenario selected
  useEffect(() => {
    if (!scenarioId && !autostart) {
      navigate('/fired');
    }
  }, [scenarioId, autostart, navigate]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [messages, pending, isLoading, suggestions]);

  const following = useRef(true);
  useEffect(() => {
    if (preview && following.current) messagesEndRef.current?.scrollIntoView({ block: 'end', behavior: 'instant' });
  }, [preview]);

  // Abort any inflight request when navigating away
  useEffect(() => {
    const leave = () => {
      const active = inflightRef.current;
      if (!active) return;
      inflightRef.current = null;
      active.abort();
      suggestionsRef.current?.abort();
      setPreview('');
      setPending(null);
      setLoading(false);
    };
    // An interrupted document can receive a fetch rejection before React
    // unmounts. Preserve its receipt and do not replay on history restore.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && useFiredStore.getState().interrupted) {
        window.location.reload();
      }
    };
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', restore);
      const active = inflightRef.current;
      inflightRef.current = null;
      active?.abort();
      suggestionsRef.current?.abort();
      clearTimeout(resultTimer.current);
      clearTimeout(flashTimer.current);
      greetingSent.current = false;
      if (active) setLoading(false);
    };
  }, [setLoading]);

  // Initial HR greeting (guard against StrictMode double-fire)
  // v6.169 — autostart 那一帧先不发(场景马上会被换成第一关);依赖里加上 messages.length,
  // 这样 autostart 清掉旧对话后、场景 id 没变的情况下也会补发开场白。
  useEffect(() => {
    if (autostart) return;
    if (interrupted && !inflightRef.current && useFiredStore.getState().interrupted) {
      saveDraft(draft);
      if (interrupted === 'opening') {
        greetingSent.current = true;
        addMessage({ id: genId(), role: 'system', content: '上次开场中断，可重新开场或直接发言。',
          timestamp: Date.now(), retryAction: 'init' });
      } else {
        setNotice('已找回上次的草稿。本轮未计分，请确认后再发送。');
      }
      return;
    }
    if (scenarioId && messages.length === 0 && !greetingSent.current && !interrupted) {
      greetingSent.current = true;
      // React's development mount probe must not submit a second paid request.
      let disposed = false;
      queueMicrotask(() => {
        if (disposed) return;
        trackEvent('game_start', { mode: 'fired', scenario: scenarioId });
        void handleInitialGreeting();
      });
      return () => { disposed = true; };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, messages.length, autostart]);

  const handleInitialGreeting = async () => {
    if (inflightRef.current || messages.some(m => m.role !== 'system')) return;
    setNotice('');
    setPreview('');
    inputRef.current?.blur();
    saveDraft(draft, 'opening');
    setLoading(true);
    const controller = new AbortController();
    inflightRef.current = controller;
    try {
      const data = await sendChat(
        {
          scenarioId: scenarioId!,
          personalityId,
          messages: [],
        },
        controller.signal, publishFor(controller),
      );
      if (controller.signal.aborted || inflightRef.current !== controller) return;
      if (!data.hrMessage?.trim()) throw new Error('Empty HR greeting');
      {
        const hrMsg: FiredMessage = {
          id: genId(),
          role: 'hr',
          content: data.hrMessage,
          timestamp: Date.now(),
          round: 0,
          keyMoment: data.keyMoment ?? undefined,
        };
        addMessage(hrMsg);
        if (data.keyMoment) flashKeyMoment(data.keyMoment);
      }
      // v1.3.2 — surface archetype notice on first turn so the user knows
      // HR is using their personality profile. Skipped silently for
      // anonymous users (no profile = no archetypeContext on response).
      if (data.archetypeContext && !archetypeNotice) {
        setArchetypeNotice(data.archetypeContext);
      }
      if (data.lawyerTip) {
        addMessage({ id: genId(), role: 'lawyer', content: data.lawyerTip, timestamp: Date.now() });
      }
    } catch (err) {
      if (!controller.signal.aborted && inflightRef.current === controller) {
        const isTimeout = (err as Error)?.name === 'TimeoutError';
        addMessage({
          id: genId(),
          role: 'system',
          content: isTimeout
            ? '请求超时(30秒),可能网络不佳或服务器繁忙。'
            : firedChatErrorText(err, '连接服务器失败,请检查后端是否运行。'),
          timestamp: Date.now(),
          retryAction: 'init',
        });
        // Allow greeting to fire again on manual retry
        greetingSent.current = false;
      }
    }
    if (inflightRef.current === controller) {
      inflightRef.current = null;
      setPreview('');
      saveDraft(draft);
      setLoading(false);
    }
  };

  const flashKeyMoment = (text: string) => {
    setKeyMomentFlash(text);
    clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setKeyMomentFlash(null), 3000);
  };

  const stopReply = () => {
    const active = inflightRef.current;
    if (!active) return;
    inflightRef.current = null;
    active.abort();
    setPreview('');
    saveDraft(draft);
    setPending(null);
    setLoading(false);
    if (pending) {
      setResumePrompt(true);
      setNotice('已停止。草稿已恢复，本轮不计分。');
    } else {
      addMessage({ id: genId(), role: 'system', content: '开场已停止，可以重新开场或直接发言。',
        retryAction: 'init', timestamp: Date.now() });
    }
    requestAnimationFrame(() => {
      // A fast Enter can start the next turn before this frame. A late
      // focus would otherwise interrupt the new turn on WebKit.
      if (!inflightRef.current && !document.querySelector('dialog[open]')) inputRef.current?.focus();
    });
  };

  const handleSend = useCallback(
    async (text?: string) => {
      const msg = text || inputText.trim();
      if (!msg || isLoading || isOver || inflightRef.current) return;
      suggestionsRef.current?.abort();
      setNotice('');

      setResumePrompt(false);
      const userMsg: FiredMessage = {
        id: genId(),
        role: 'user',
        content: msg,
        timestamp: Date.now(),
      };
      // Optimistic UI only. Cancelled messages never enter history or round counts.
      setPending(userMsg);
      inputRef.current?.blur();
      following.current = true;
      setPreview('');
      saveDraft(msg, 'reply');
      setLoading(true);
      setSuggestions([]);

      const controller = new AbortController();
      inflightRef.current = controller;

      try {
        const data = await sendChat(
          {
            scenarioId: scenarioId!,
            personalityId,
            messages: [...messages, userMsg],
          },
          controller.signal, publishFor(controller),
        );

        if (controller.signal.aborted || inflightRef.current !== controller) return;
        if (!data.hrMessage?.trim()) throw new Error('Empty HR reply');
        const hrMsg: FiredMessage = {
          id: genId(),
          role: 'hr',
          content: data.hrMessage,
          timestamp: Date.now(),
          scoreUnavailable: data.scoreSource === 'default',
          scores: data.scoreSource === 'default' ? undefined : data.scores,
          keyMoment: data.keyMoment ?? undefined,
          cue: data.cue,
          round: data.round,
          outcomeSource: data.outcomeSource,
        };
        const reply = [userMsg, hrMsg];
        if (data.lawyerTip) {
          reply.push({ id: genId(), role: 'lawyer', content: data.lawyerTip, timestamp: Date.now() });
        }
        commitReply(reply, data.outcome);
        if (data.keyMoment) flashKeyMoment(data.keyMoment);

        if (data.isOver) {
          if (data.outcomeSource !== 'unrated-limit') {
            trackEvent('fired_chapter_complete', {
              scenario: scenarioId, outcome: data.outcomeSource ?? 'unknown', turns: userTurnCount + 1,
            });
          }
          resultTimer.current = window.setTimeout(() => navigate('/fired/result'), 2000);
        } else {
          // Optional suggestions never lock the composer or overwrite a newer turn.
          const task = new AbortController();
          suggestionsRef.current = task;
          void fetchSuggestions({
            scenarioId: scenarioId!,
            personalityId,
            messages: [...messages, userMsg, {
              id: genId(), role: 'hr', content: data.hrMessage, timestamp: Date.now(),
            }],
          }, task.signal).then((result) => {
            if (!task.signal.aborted && suggestionsRef.current === task && Array.isArray(result.suggestions)) {
              setSuggestions(result.suggestions);
            }
          }).catch(() => {}).finally(() => {
            if (suggestionsRef.current === task) suggestionsRef.current = null;
          });
        }
      } catch (err) {
        if (controller.signal.aborted || inflightRef.current !== controller) return;
        saveDraft(msg);
        const isTimeout = (err as Error)?.name === 'TimeoutError';
        addMessage({
          id: genId(),
          role: 'system',
          content: isTimeout ? '等待超过 30 秒，草稿已恢复。' : firedChatErrorText(err, '发送失败，草稿已恢复。'),
          timestamp: Date.now(),
          retryAction: { type: 'send', text: msg },
        });
      } finally {
        if (inflightRef.current === controller) {
          inflightRef.current = null;
          setPreview('');
          setPending(null);
          setLoading(false);
          if (!useFiredStore.getState().isOver) {
            requestAnimationFrame(() => {
              if (!inflightRef.current && !document.querySelector('dialog[open]')) inputRef.current?.focus();
            });
          }
        }
      }
    },
    [
      inputText, isLoading, isOver, scenarioId, personalityId, messages, userTurnCount,
      addMessage, setLoading, setSuggestions, navigate, saveDraft, commitReply,
    ],
  );

  /** Retry a failed request. Called by the retry button on system error messages. */
  const handleRetry = useCallback(
    (action: FiredMessage['retryAction']) => {
      if (!action || isLoading || isOver || inflightRef.current) return;
      if (action === 'init') {
        greetingSent.current = true;
        handleInitialGreeting();
      } else if (typeof action === 'object' && action.type === 'send') {
        handleSend(action.text);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLoading, isOver, handleSend],
  );

  useEffect(() => {
    if (!isLoading || showPanel) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault();
        stopReply();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [isLoading, pending, showPanel]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const scenarioInfo = useMemo(() => {
    if (!scenarioId) return null;
    const s = SHARED_SCENARIOS.find((sc) => sc.id === scenarioId);
    return s ? { title: s.title, emoji: s.emoji, description: s.description } : null;
  }, [scenarioId]);

  /* ---- Shared right-panel content (desktop panel + mobile drawer) ---- */
  const lastScored = messages.filter(m => m.role === 'hr' && m.scores && m.round).at(-1);
  const hasScore = !!lastScored || (userTurnCount > 0 && messages.some(m => m.role === 'hr' && m.round === undefined && m.scores && !m.scoreUnavailable));
  const insertSuggestion = (text: string) => {
    setShowPanel(false);
    setNotice('');
    const next = inputText ? inputText.trimEnd() + ' ' + text : text;
    if (next.length > 2000) { setNotice('草稿超过 2000 字，删减后再插入。'); return; }
    saveDraft(next);
    requestAnimationFrame(() => {
      // A fast Enter can start the next turn before this frame. A late
      // focus would otherwise interrupt the new turn on WebKit.
      if (!inflightRef.current && !document.querySelector('dialog[open]')) inputRef.current?.focus();
    });
  };
  const panelContent = (
    <>
      {/* Scenario info card */}
      {scenarioInfo && (
        <div
          className="mx-4 mt-4 p-4 rounded-2xl"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,68,68,0.15)',
            backdropFilter: 'blur(20px)',
          }}
        >
          {/* v6.99 — HR 反派立绘:一眼看清你在跟哪档黑心 HR 谈(菜鸟/老油条/魔鬼)。
              直接 <img>,立绘未生成/404 时 onError 隐藏 → 露出 emoji 兜底。 */}
          <div className="flex items-center gap-3 mb-3 pb-3" style={{ borderBottom: '1px solid rgba(255,68,68,0.12)' }}>
            <div className="relative w-14 h-14 rounded-2xl overflow-hidden flex-shrink-0"
              style={{ border: '1px solid rgba(255,68,68,0.4)', boxShadow: '0 0 18px rgba(255,68,68,0.28)' }}>
              <span className="absolute inset-0 flex items-center justify-center text-2xl" aria-hidden>🧑‍💼</span>
              <img
                src={`/fired-hr-portraits/${personalityId}.png`}
                alt={PERSONALITY_LABELS[personalityId]}
                loading="lazy" // v6.149 — 侧栏立绘懒加载,聊天首屏优先
                className="absolute inset-0 w-full h-full object-cover"
                draggable={false}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            </div>
            <div>
              <div className="text-[9px] tracking-[0.22em] uppercase" style={{ color: '#ffab98' }}>本场对手</div>
              <div className="text-sm font-black" style={{ color: '#ffa58c' }}>{PERSONALITY_LABELS[personalityId]}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{scenarioInfo.emoji}</span>
            <div>
              <h3 className="text-sm font-bold" style={{ color: '#ffa58c' }}>
                {scenarioInfo.title}
              </h3>

            </div>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: '#bbb8c6' }}>
            {scenarioInfo.description}
          </p>
        </div>
      )}

      {/* Score bars */}
      <div
        className="mx-4 mt-4 p-4 rounded-2xl"
        style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <h4
          className="text-xs font-bold tracking-wider uppercase mb-4"
          style={{ color: '#bbb8c6' }}
        >
          {lastScored ? 'AI 评分 · 第 ' + lastScored.round + ' 轮' : hasScore ? 'AI 评分' : '等待有效评分'}
        </h4>
        <div className="space-y-3">
          {SCORE_DIMENSIONS.map((dim) => (
            <div key={dim.key}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs" style={{ color: '#c6c4d0' }}>
                  {dim.label}
                </span>
                <span className="text-xs font-bold" style={{ color: dim.color }}>
                  {hasScore ? currentScores[dim.key] : '—'}
                </span>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: dim.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${hasScore ? currentScores[dim.key] : 0}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suggestions panel */}
      <div
        className="mx-4 mt-4 mb-4 p-4 rounded-2xl"
        style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <h4
          className="text-xs font-bold tracking-wider uppercase mb-3"
          style={{ color: '#bbb8c6' }}
        >
          参考回复 · 点击加入草稿
        </h4>
        {suggestions.length === 0 && !isLoading && !isOver && (
          <p className="text-xs" style={{ color: '#bbb8c6' }}>
            {userTurnCount ? '可以直接输入下一句。' : '先说出你的想法，回复建议会出现在这里。'}
          </p>
        )}
        <div className="space-y-2">
          {suggestions.map((sug, idx) => {
            const label = sug.style === 'aggressive' ? '直接回应' : sug.style === 'calm' ? '协商' : '询问依据';
            return (
              <button type="button" key={idx}
                className="block w-full text-left p-3 rounded-xl border border-white/10 bg-white/[.03] hover:bg-white/[.08] focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-50"
                disabled={isLoading || isOver} onClick={() => insertSuggestion(sug.text)}>
                <span className="block text-xs font-semibold mb-1 text-amber-200">{label}</span>
                <span className="block text-sm leading-relaxed text-slate-200 [overflow-wrap:anywhere]">{sug.text}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  return (
    <div
      className="relative h-screen flex overflow-hidden noise"
      style={{ background: '#080912', height: '100dvh' }}
    >
      {/* Ambient heat aurora — very subtle, just tints the page. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="aurora"
          style={{
            top: '-30%',
            left: '-15%',
            width: '60vmax',
            height: '60vmax',
            ['--c' as never]: 'rgba(255, 51, 85, 0.28)',
            opacity: 0.35,
          }}
        />
        <div
          className="aurora"
          style={{
            bottom: '-25%',
            right: '-10%',
            width: '50vmax',
            height: '50vmax',
            ['--c' as never]: 'rgba(255, 138, 76, 0.22)',
            opacity: 0.3,
          }}
        />
      </div>

      {/* Key moment flash banner */}
      <AnimatePresence>
        {keyMomentFlash && (
          <motion.div
            className="absolute top-0 left-0 right-0 z-50 py-3 px-6 text-center text-sm font-bold"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(255,200,0,0.15), transparent)',
              color: '#fbbf24',
              borderBottom: '1px solid rgba(255,200,0,0.3)',
            }}
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
            transition={{ duration: 0.4 }}
          >
            <span className="mr-2">&#9888;</span> 关键时刻: {keyMomentFlash}
          </motion.div>
        )}
      </AnimatePresence>

      {/* LEFT: Chat area (full width on mobile, 60% on desktop) */}
      <div className="relative z-10 flex-1 md:flex-[3] flex flex-col min-w-0 min-h-0">
        {/* Chat header */}
        <div
          className="flex items-center gap-3 px-4 md:px-6 py-2.5 shrink-0 backdrop-blur-xl"
          style={{
            background: 'rgba(6,6,18,0.55)',
            borderBottom: '1px solid rgba(255,51,85,0.14)',
          }}
        >
          <motion.button
            onClick={() => {
              const active = inflightRef.current;
              inflightRef.current = null;
              active?.abort();
              suggestionsRef.current?.abort();
              saveDraft('');
              setLoading(false);
              navigate('/fired');
            }}
            className="min-h-[44px] inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-xl"
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: 'rgba(255,255,255,0.65)',
            }}
            whileHover={{ scale: 1.04, borderColor: 'rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.95)' }}
            whileTap={{ scale: 0.96 }}
          >
            <Glyph name="back" size={16} /> 退出
          </motion.button>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate tracking-tight" style={{ color: 'rgba(255,255,255,0.92)' }}>
              {scenarioInfo?.emoji} {scenarioInfo?.title}
            </h2>
            <p className="text-xs tracking-wide flex items-center gap-1.5 flex-wrap" style={{ color: '#bbb8c6' }}>
              <span>对手 · {PERSONALITY_LABELS[personalityId]}</span>
              {/* v1.3.2 — archetype recognition pill. Pink = full PUA
                  (demon), purple = medium (veteran), grey = subtle (rookie). */}
              {archetypeNotice && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold tracking-wide"
                  title={archetypeNotice.aggressiveness === 'full'
                    ? 'HR 已读取你的人事档案,会针对性 PUA'
                    : archetypeNotice.aggressiveness === 'medium'
                      ? 'HR 看过你的档案,可能利用你的性格'
                      : 'HR 大概看了一眼你的档案'}
                  style={{
                    color: archetypeNotice.aggressiveness === 'full' ? '#ff5588'
                         : archetypeNotice.aggressiveness === 'medium' ? '#a855f7'
                         : 'rgba(255,255,255,0.65)',
                    background: archetypeNotice.aggressiveness === 'full' ? 'rgba(255,85,136,0.14)'
                              : archetypeNotice.aggressiveness === 'medium' ? 'rgba(168,85,247,0.14)'
                              : 'rgba(255,255,255,0.06)',
                    border: `1px solid ${archetypeNotice.aggressiveness === 'full' ? 'rgba(255,85,136,0.45)'
                            : archetypeNotice.aggressiveness === 'medium' ? 'rgba(168,85,247,0.40)'
                            : 'rgba(255,255,255,0.10)'}`,
                  }}
                >
                  🧠 HR 看了你 · {archetypeNotice.emoji}{archetypeNotice.name}
                </span>
              )}
            </p>
          </div>

          {/* Round counter chip */}
          <div
            className="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider tabular-nums"
            style={{
              background: userTurnCount >= MAX_ROUNDS - 2
                ? 'rgba(255,51,85,0.14)'
                : 'rgba(255,255,255,0.04)',
              border: `1px solid ${
                userTurnCount >= MAX_ROUNDS - 2
                  ? 'rgba(255,51,85,0.4)'
                  : 'rgba(255,255,255,0.08)'
              }`,
              color: userTurnCount >= MAX_ROUNDS - 2
                ? '#ff8a4c'
                : 'rgba(255,255,255,0.7)',
            }}
            title={`已进行 ${userTurnCount} 轮 / 共 ${MAX_ROUNDS} 轮`}
          >
            第 {Math.min(userTurnCount, MAX_ROUNDS)} / {MAX_ROUNDS} 轮
          </div>
        </div>

        <button type="button" aria-label="打开场景与评分" aria-haspopup="dialog"
          className="md:hidden shrink-0 flex items-center justify-between gap-1 px-3 min-h-[44px] w-full text-xs bg-black/20 border-b border-white/10 focus-visible:outline-amber-300"
          onClick={(event) => { event.currentTarget.focus({ preventScroll: true }); setShowPanel(true); }}>
          {SCORE_DIMENSIONS.map(dim => (
            <span key={dim.key} className="text-slate-300 tabular-nums">
              {dim.shortLabel} <b style={{ color: dim.color }}>{hasScore ? currentScores[dim.key] : '—'}</b>
            </span>
          ))}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
            <path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Messages */}
        <div role="log" aria-label="谈判记录"
          onScroll={({currentTarget: el}) => { following.current = el.scrollHeight - el.clientHeight - el.scrollTop < 88; }} className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-4">
          <AnimatePresence initial={false}>
            {messages.filter((msg) => !msg.retryAction ||
              (msg === messages.at(-1) && !pending && !isLoading && !notice)).map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onRetry={msg === messages[messages.length - 1] && !isOver &&
                  (msg.retryAction === 'init' || msg.retryAction?.text === inputText)
                  ? handleRetry : undefined}
                isLoading={isLoading}
              />
            ))}
          </AnimatePresence>

          {pending && <MessageBubble key={pending.id} message={pending} />}
          {isLoading && <LiveTurn text={preview} opening={!pending} />}

          {/* Game over message */}
          {isOver && (
            <motion.div
              className="text-center py-4"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <p className="text-lg font-bold" style={{ color: '#ffa58c' }}>
                谈判结束
              </p>
              <p className="text-xs mt-1" style={{ color: '#bbb8c6' }}>
                正在生成结果...
              </p>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div
          className="shrink-0 px-4 md:px-6 py-4 backdrop-blur-xl"
          style={{
            background: 'rgba(6,6,18,0.55)',
            borderTop: '1px solid rgba(255,51,85,0.14)',
            paddingBottom: 'max(34px, env(safe-area-inset-bottom))',
          }}
        >
          {suggestions.length > 0 && !isLoading && !isOver && (
            <div className="md:hidden flex gap-2 mb-2 items-center overflow-x-auto" aria-label="选一句放入草稿">
              {suggestions.map((sug, idx) => (
                <button key={idx} type="button" onClick={() => insertSuggestion(sug.text)}
                  aria-label={'放入草稿，' + sug.text}
                  className="text-left shrink-0 max-w-[78%] min-h-[44px] truncate rounded-xl px-3 text-sm text-slate-200 border border-white/15 bg-white/5 focus-visible:outline-amber-300">
                  <span className="text-amber-200 mr-1.5" aria-hidden="true">＋</span>{sug.text}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite" className="text-xs text-emerald-200">
            {notice && <p className="mb-2">{notice}</p>}
          </div>
          {resumePrompt && notice && !isLoading && !isOver && (
            <button className="oz-hr-resume" type="button" onClick={() => {
              insertSuggestion('先核对时间和安排。');
              setResumePrompt(false);
            }}>
              <Glyph name="pen" size={16} />
              <span>补一句「先核对时间和安排」</span>
            </button>
          )}
          {/* Text input */}
          <div className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => { saveDraft(e.target.value); setNotice(''); }}
              onKeyDown={handleKeyDown}
              disabled={isOver}
              maxLength={2000}
              readOnly={isLoading}
              onFocus={() => { if (isLoading && !showPanel) stopReply(); }}
              aria-label="你的回应"
              placeholder={isOver ? '谈判已结束' : isLoading ? '点此改口，停止生成' : '输入你的回应…'}
              className="min-w-0 flex-1 px-4 py-3 rounded-xl text-base md:text-sm transition disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'rgba(255,255,255,0.92)',
                backdropFilter: 'blur(12px)',
              }}
            />
            {isLoading ? (
              <button type="button" onClick={stopReply} aria-keyshortcuts="Escape" title="停止生成 (Esc)"
                className="inline-flex items-center justify-center gap-2 shrink-0 min-h-[46px] px-4 rounded-xl text-sm font-semibold border border-[#fdac9a]/50 bg-[#ff8064]/10 text-[#ffd4c7] hover:bg-[#ff8064]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/></svg>
                停止生成
              </button>
            ) : (
              <motion.button
                onClick={() => handleSend()}
                disabled={isLoading || isOver || !inputText.trim()}
                className="px-5 min-h-[46px] shrink-0 py-3 rounded-xl text-sm font-semibold tracking-wide disabled:opacity-55 disabled:cursor-not-allowed"
                style={{
                  background: inputText.trim() ? 'linear-gradient(120deg, #ff927f, #ffbd86)' : '#3f4051',
                  color: inputText.trim() ? '#230f12' : '#f2f2fa',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
                }}
                whileHover={
                  !isLoading && !isOver && inputText.trim()
                    ? { scale: 1.03, y: -1 }
                    : {}
                }
                whileTap={
                  !isLoading && !isOver && inputText.trim()
                    ? { scale: 0.97 }
                    : {}
                }
              >
                发送
              </motion.button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Info panel (40%) — desktop only */}
      <div
        className="relative z-10 hidden md:flex flex-[2] flex-col border-l min-w-0 overflow-y-auto"
        style={{
          borderColor: 'rgba(255,51,85,0.12)',
          background: 'rgba(6,6,18,0.35)',
          backdropFilter: 'blur(16px)',
        }}
      >
        {panelContent}
      </div>
      {showPanel && (
        <Sheet title="场景与评分" onClose={() => setShowPanel(false)}>
          {panelContent}
        </Sheet>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Message Bubble                                                     */
/* ------------------------------------------------------------------ */

interface MessageBubbleProps {
  message: FiredMessage;
  onRetry?: (action: FiredMessage['retryAction']) => void;
  isLoading?: boolean;
}

function MessageBubble({ message, onRetry, isLoading }: MessageBubbleProps) {
  const { t } = useT();
  const isUser = message.role === 'user';
  const isHR = message.role === 'hr';
  const isLawyer = message.role === 'lawyer';
  const isSystem = message.role === 'system';

  let borderColor = 'rgba(255,255,255,0.06)';
  let bgColor = 'rgba(255,255,255,0.02)';
  let textColor = 'rgba(255,255,255,0.7)';
  let label = '';

  if (isUser) {
    borderColor = 'rgba(59,130,246,0.3)';
    bgColor = 'linear-gradient(120deg,#192539,#152037)';
    textColor = 'rgba(255,255,255,0.9)';
    label = '你';
  } else if (isHR) {
    borderColor = '#ffb28947';
    bgColor = 'linear-gradient(125deg,#271f2b,#1e1c29)';
    textColor = 'rgba(255,255,255,0.85)';
    label = 'HR';
  } else if (isLawyer) {
    borderColor = 'rgba(34,197,94,0.3)';
    bgColor = 'rgba(34,197,94,0.04)';
    textColor = '#abebc5';
    label = '律师提示';
  } else if (isSystem) {
    borderColor = 'rgba(255,200,0,0.2)';
    bgColor = 'rgba(255,200,0,0.04)';
    textColor = '#ffe2a0';
    label = '系统';
  }

  return (
    <motion.div
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 ${isLawyer ? 'text-xs italic' : 'text-sm'}`}
        style={{
          background: bgColor,
          borderRadius: isHR ? '20px 20px 20px 6px' : isUser ? '20px 20px 6px 20px' : undefined,
          border: `1px solid ${borderColor}`,
          color: textColor,
          backdropFilter: 'blur(10px)',
        }}
      >
        {label && (
          <div
            className="text-xs font-bold uppercase tracking-wider mb-1"
            style={{
              color: isHR
                ? '#ffab98'
                : isUser
                  ? '#94c5ff'
                  : isLawyer
                    ? '#8de0b1'
                    : '#ffdb89',
            }}
          >
            {label}
            {(isHR || isLawyer) && <AiGeneratedBadge className="ml-1.5" />}
          </div>
        )}
        <p className="leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p>
        {/* v6.164 — AI 输出下方的法律免责(防止截图被当成法律意见)。 */}
        {(isHR || isLawyer) && (
          <p className="mt-1.5 text-xs not-italic leading-snug" style={{ color: '#b3abba' }} data-ai-label="legal">
            {t('ai.legalDisclaimer')}
          </p>
        )}

        {message.cue && <PracticeHint cue={message.cue} />}

        {/* Key moment badge */}
        {message.scoreUnavailable && (
          <p role="status" className="mt-2 text-xs text-amber-200">这轮评分不可用，保留上次得分。</p>
        )}
        {message.keyMoment && (
          <motion.div
            className="mt-2 px-2 py-1 rounded-lg text-[10px] inline-block"
            style={{
              background: 'rgba(255,200,0,0.1)',
              border: '1px solid rgba(255,200,0,0.3)',
              color: '#fbbf24',
            }}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
          >
            <span className="mr-1">&#9733;</span>
            {message.keyMoment}
          </motion.div>
        )}

        {/* Retry button on system error messages */}
        {isSystem && message.retryAction && onRetry && (
          <motion.button
            onClick={() => onRetry(message.retryAction)}
            disabled={isLoading}
            className="mt-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-60"
            style={{
              background: 'rgba(255,200,0,0.12)',
              border: '1px solid rgba(255,200,0,0.4)',
              color: '#fbbf24',
            }}
            whileHover={!isLoading ? { scale: 1.04, background: 'rgba(255,200,0,0.2)' } : {}}
            whileTap={!isLoading ? { scale: 0.96 } : {}}
          >
            <svg aria-hidden="true" className="inline mr-1.5" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3v4h4M2 7a6 6 0 1 1 1 4" />
            </svg>
            重试
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
