import { useEffect, useState, useRef, useCallback, useReducer } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket, useSocketEvents } from '../hooks/useSocket';
import {
  type GhostCommentItem,
  usePhase, usePlayers, useRound, useTaskProgress,
  useSpeechHistory, useGhostComments, useAvatarUrls,
  useCurrentSpeaker, useSpeechPreview, useDiscussionProgress,
  useGhostVotes, useHotNames,
  useGameActions, useMarket, useDualMode,
} from '../stores/gameStore';
import GameMap from '../components/game/GameMap';
import GhostChatPanel from '../components/game/GhostChatPanel';
import ReactionDanmaku, { type DanmakuTrigger } from '../components/game/ReactionDanmaku';
import { pickReaction, dualBar, INTERVENE_REASON_CN, HUMAN_ROLES, type HumanRoleId } from '@furball/shared';
// v6.151 — 麦克风按钮(语音输入)
import MicButton from '../components/MicButton';
import { fetchReactionLine } from '../utils/reactionLine';
import PhaseHint from '../components/onboarding/PhaseHint';
import RoleLegend from '../components/onboarding/RoleLegend';
import BettingBar from '../components/game/BettingBar';
import { RelationNetworkButton } from '../components/game/RelationNetworkPanel';
import EliminationReveal, { type EliminationEvent } from '../components/game/EliminationReveal';
import KillFlashOverlay from '../components/game/KillFlashOverlay';
import EmergencyMeetingTransition from '../components/game/EmergencyMeetingTransition';
import PhaseTransitionOverlay from '../components/game/PhaseTransitionOverlay';
import VoteEjectAnimation from '../components/game/VoteEjectAnimation';
import HighlightReel from '../components/game/HighlightReel';
import { ROLE_LABELS, teamForRole } from '../constants/roles';
import Glyph from '../components/ui/Glyph';
import PersonaCard from '../components/character/PersonaCard';
import IdleBeat from '../components/character/IdleBeat';
import { uid } from '../utils/uid';
// v6.160 — 席位提示框状态机(挡旧轮迟到 prompt + 终局清空)
import { seatPromptReducer, initialSeatPromptState } from '../utils/seatPrompts';
import { playTtsFromUrl, stopTts, speakViaBrowserTTS, hasBrowserTTS } from '../utils/audioUnlock';
import { sfx, isSfxMuted } from '../utils/sfx';
import { recordLeakSubmit, recordLeakQuoted } from '../utils/leakStats';
import { phaseIcons, personalityIcons, glyphIcons, Icon } from '../constants/icons';
// v6.98 — 米哈游化对局视图:gradient mesh 背景 + 元素色相位胶囊 + stigma chip。
import { mihoyo, stigmaChipStyle } from '../constants/design';
// v6.106(审计视觉 F-09)— 相位标签/元素色收编到共享模块,Classic/Immersive 不再各养一份。
import { GAME_PHASES as PHASE_NAMES, PHASE_ELEMENT } from '../constants/gamePhases';

// Vite proxies /avatars and /api to :3100 — use relative URLs to keep the
// browser on the same origin (5173) and dodge cross-port image rendering quirks.
const SERVER_URL = '';

// (相位标签/元素色 → constants/gamePhases.ts,v6.106 收编)

// v6.16 P2 — promoted to shared constants/personalityLabels.ts.
// Local re-export kept as alias to minimize blast radius on call sites.
import { PERSONALITY_LABELS } from '../constants/personalityLabels';
import { trackEvent } from '../utils/analytics';
import AiGeneratedBadge from '../components/ui/AiGeneratedBadge';

/** Same gender heuristic as Immersive.tsx — kept as a separate function so
 *  Classic can be edited independently. The role->gender map is small and
 *  changes rarely; duplicating beats sharing a mid-stack util for clarity. */
function inferGenderFromRoleClassic(role?: string): 'male' | 'female' | undefined {
  if (!role) return undefined;
  const female = new Set([
    'medic_cat', 'mimic_cat', 'silencer_dog', 'lover',
    'pigeon', 'adventurer_cat',
  ]);
  if (female.has(role)) return 'female';
  return 'male';
}

interface EventLogEntry {
  id: number;
  type: 'speech' | 'vote' | 'kill' | 'phase' | 'system' | 'ghost' | 'reaction' | 'defection' | 'smear' | 'human';
  text: string;
  timestamp: number;
}

export default function Classic() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();

  // Atomic slice subscriptions — component re-renders only when the slice it
  // reads actually changes, rather than on every unrelated `set()` call.
  const phase = usePhase();
  const players = usePlayers();
  const round = useRound();
  const taskProgress = useTaskProgress();
  // v6.86 — 双公司:实时市占率 + 模式标记(单公司时 market undefined → 对撞条隐藏)
  const market = useMarket();
  const isDual = useDualMode();
  const speechHistory = useSpeechHistory();
  const preview = useSpeechPreview();
  const currentSpeaker = useCurrentSpeaker();
  const discussionProgress = useDiscussionProgress();
  const ghostComments = useGhostComments();
  const ghostVotes = useGhostVotes();
  const hotNames = useHotNames();
  const avatarUrls = useAvatarUrls();
  const { setGameId, closePreview, previewSpeech, retractPreview, updateState, applyTick, setSpeaker, addSpeech, setDiscussionProgress, clearDiscussionProgress, addGhostComment, setAvatarUrl, pushElimination, reset, setGhostVotes, mergeGhostVote, setHotNames } =
    useGameActions();

  const { socket, connected, connecting, reconnectAttempt } = useSocket();

  const [eventLog, setEventLog] = useState<EventLogEntry[]>([]);
  const [activeDanmaku, setActiveDanmaku] = useState<GhostCommentItem[]>([]);
  // v6.25 P1 — set of psy-war leak texts the server has acked. The
  // chat panel queries it to render "👂 AI 听到了" on the matching
  // bubble. Lives in component state (resets on remount).
  const [ackedLeaks, setAckedLeaks] = useState<Set<string>>(new Set());
  // v6.26 P1 — map of leak text → most recent quote info (which AI
  // quoted it, when, what speech). Upgrades the badge from 👂 to ✨
  // and also lets the SpeechHistory bubble mark "✨ 引用前同事爆料".
  const [quotedLeaks, setQuotedLeaks] = useState<Map<string, { byPlayerId: string; byPlayerName: string; speechText: string; ts: number }>>(new Map());
  // v6.30 P3 — rate-limit signals from server (v6.29 P5). lockedUntilMs
  // is a one-shot 60s window cool-down; sessionLocked is terminal for
  // this socket session. Both feed into GhostChatPanel as props.
  const [lockedUntilMs, setLockedUntilMs] = useState<number | undefined>(undefined);
  const [sessionLocked, setSessionLocked] = useState(false);
  // v6.93 — 干预道具服务端回执(itemId/accepted/reason + 单调 tick)。喂给 BettingBar:
  // 被拒就退筹码 + 给真实原因。tick 防同一回执重复处理。
  const [interveneAck, setInterveneAck] = useState<{ itemId: string; accepted: boolean; reason?: string; tick: number } | null>(null);
  const ackTickRef = useRef(0);
  // v6.163 — 埋点计时
  const mountedAtRef = useRef(Date.now());
  const firstSpeechRef = useRef(false);
  // v6.110(审计玩法 F6)— 「内部邮件」背景调查浮卡(4.5s 自动收),花 200 筹码的结果
  // 不再只躺 event log 小字。id 单调自增驱动 AnimatePresence 重触发。
  const [clueCard, setClueCard] = useState<{ targetName: string; label: string; id: number } | null>(null);
  const clueIdRef = useRef(0);
  // v6.111(审计玩法 F12)— 场上刚发生跨局恩怨 → 恩怨录按钮点红,打开即清。
  const [grudgePulse, setGrudgePulse] = useState(false);
  // v6.127 — Phase C 真人场边嘉宾:占用位图 / 我的角色 / 面板开合 / 输入框。
  const [roleTaken, setRoleTaken] = useState<Record<string, boolean>>({});
  const [myRole, setMyRole] = useState<HumanRoleId | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestInput, setGuestInput] = useState('');

  // v6.155 — 真人席位 UI 状态
  // seatTaken: 已被占的席位位图(playerId → true),来自广播 game:seat_claims
  const [seatTaken, setSeatTaken] = useState<Record<string, boolean>>({});
  // mySeatPlayerId: 我当前占的席位 playerId(null=未占)
  const [mySeatPlayerId, setMySeatPlayerId] = useState<string | null>(null);
  // mySeatInfo: 占座成功后服务端私发的身份卡
  const [mySeatInfo, setMySeatInfo] = useState<{
    playerId: string; name: string; role: string; team: string; teammates: string[];
  } | null>(null);
  // seatOpen: 席位选择面板开合
  const [seatOpen, setSeatOpen] = useState(false);
  // v6.160 — 席位发言/投票提示框 + 超时提示收进一个 reducer(utils/seatPrompts.ts):
  // 旧轮迟到的 seat_prompt 按回合号丢弃,game:over 时统一清空。
  const [seatPrompts, dispatchSeatPrompt] = useReducer(seatPromptReducer, initialSeatPromptState);
  const seatSpeechPrompt = seatPrompts.speech;
  const seatVotePrompt = seatPrompts.vote;
  const seatTimeoutMsg = seatPrompts.timeoutMsg;
  // seatSpeechInput: 席位发言输入框
  const [seatSpeechInput, setSeatSpeechInput] = useState('');
  // 换局清零回合记录;game:state 的回合号同步进来,低于当前回合的 prompt 一律丢弃。
  useEffect(() => { dispatchSeatPrompt({ type: 'reset' }); }, [gameId]);
  useEffect(() => {
    if (typeof round === 'number') dispatchSeatPrompt({ type: 'sync_round', round });
  }, [round]);
  // 新一轮发言 prompt 被接受时清空输入框(被丢弃的旧 prompt 不会改动 round,也就不会清)。
  useEffect(() => { setSeatSpeechInput(''); }, [seatSpeechPrompt?.round]);
  useEffect(() => {
    if (!clueCard) return;
    const t = setTimeout(() => setClueCard(null), 4500);
    return () => clearTimeout(t);
  }, [clueCard]);
  // v6.93 — 重连成功后短暂显示绿色「已恢复」条幅(2.5s)。
  const [justReconnected, setJustReconnected] = useState(false);
  const wasDisconnectedRef = useRef(false);
  // v6.96(审计 G)— 讨论期旁观者「存疑」本地热度(playerId→点击次数),叠加进 BettingBar
  // 回合盘赔率:你的判断实时改你看到的赔率,填满 4 分钟发言空窗。纯本地,每轮(round 变)清空。
  const [suspicion, setSuspicion] = useState<Record<string, number>>({});
  useEffect(() => { setSuspicion({}); }, [round]);
  // Elimination reveal: monotonic id + payload. Bumping id triggers the overlay.
  const [lastElim, setLastElim] = useState<EliminationEvent | null>(null);
  // v6.68 — 群众吐槽弹幕触发(被裁/出局时丢一个,飘过地图)
  const [danmaku, setDanmaku] = useState<DanmakuTrigger | null>(null);
  // v6.69 — 每只鼠在地图上的归一化坐标(GameMap 节流上报,写 ref 不触发重渲染)
  const posRef = useRef<Record<string, { x: number; y: number }>>({});
  const dmIdRef = useRef(0); // 弹幕单调 id(静态 + LLM 各占一个,确保 effect 重触发)
  // v6.26 P5 — DEV hook for Playwright probes. Registers a global
  // function that fires a synthetic elim event with realistic mock data
  // so we can visual-verify the reveal modal + 班味物件 + 新员工 frame
  // without waiting ~3 minutes for a real elimination to land.
  // Tree-shaken in prod (import.meta.env.DEV gate).
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return;
    (window as unknown as { __triggerMockElim?: (kind?: 'vote' | 'kill') => void }).__triggerMockElim = (kind = 'vote') => {
      const victim = players[0] ?? { id: 'mock', name: 'Tony', role: 'engineer_cat', personality: 'workaholic' };
      setLastElim({
        id: ++elimIdRef.current,
        type: kind,
        playerName: victim.name,
        roleLabel: '工程师',
        team: 'cat',
        location: kind === 'kill' ? '茶水间' : undefined,
        personality: victim.personality ?? 'workaholic',
      });
    };
    return () => {
      delete (window as unknown as { __triggerMockElim?: unknown }).__triggerMockElim;
    };
  }, [players]);

  // v6.32 P2 — DEV hook for the cooldown ring probe. Fires the same
  // setters as the real game:psy_war_rate_limited handler (v6.30 P3),
  // bypassing the need to throttle a real game.
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return;
    (window as unknown as { __triggerMockRateLimit?: (sec: number, session?: boolean) => void }).__triggerMockRateLimit = (sec, session = false) => {
      if (session) setSessionLocked(true);
      else setLockedUntilMs(Date.now() + sec * 1000);
    };
    return () => {
      delete (window as unknown as { __triggerMockRateLimit?: unknown }).__triggerMockRateLimit;
    };
  }, []);
  // Prediction bar resolution: separate tick so the bar only resolves on a
  // real vote_result event, not on arbitrary phase toggles.
  const [lastVoteEliminated, setLastVoteEliminated] = useState<string | null>(null);
  const [voteResultTick, setVoteResultTick] = useState(0);
  // v6.87 — 双公司终局赢家('a'/'b'),驱动下注盘公司盘口结算。
  const [companyWinner, setCompanyWinner] = useState<'a' | 'b' | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const elimIdRef = useRef(0);
  // v6.87 — 换局清掉上一局的公司赢家,确保下注盘公司盘口的结算 effect(依赖 gameWinner)
  // 在新一局能正常 null→'a'/'b' 触发(防 Router 复用 Classic 实例时残留)。
  useEffect(() => { setCompanyWinner(null); }, [gameId]);
  // Browser-TTS fallback bookkeeping — see Immersive.tsx for the rationale.
  const pendingSpeechRef = useRef<{ text: string; gender?: 'male' | 'female' } | null>(null);
  const browserTtsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Which (gameId) we've already emitted join+start for. Guards both:
  //   - React StrictMode double-invocation (dev)
  //   - Re-runs when deps churn (e.g. the `socket` or `pushEvent` identity
  //     drifting across re-renders — currently stable, but defensive).
  // Re-join IS allowed after a reconnect because `connected` flipping
  // false→true will not change this ref, but we also shouldn't double-start
  // a game that's already in progress. Server treats `game:start` on a
  // started game as a no-op; re-emitting on reconnect is therefore safe.
  const joinedRef = useRef<string | null>(null);
  const joinedSocket = useRef<string | undefined>(undefined);

  const pushEvent = useCallback((type: EventLogEntry['type'], text: string) => {
    setEventLog((prev) => [...prev, { id: nextId.current++, type, text, timestamp: Date.now() }]);
  }, []);

  // v6.69 — 一只鼠被裁/出局时点燃"群众吐槽":先即时丢静态弹幕 + 事件,再异步拉一句
  // LLM 实时吐槽(结合身份/性格)追加。弹幕都从被裁工位坐标冒出来(拿不到则横向飘)。
  const fireReactions = useCallback((
    kind: 'kill' | 'vote',
    victimId: string,
    victimName: string,
    victim?: { role?: string; personality?: string },
  ) => {
    const origin = posRef.current[victimId];
    const groupId = ++dmIdRef.current;           // 本次裁员一组
    const evId = 2_000_000 + groupId;            // 受控日志 id(不撞 pushEvent 的 nextId)
    // v6.72 — 即时:静态一条(弹幕 1 颗 + 日志 1 行),不依赖网络先有反应
    const r0 = pickReaction(kind, groupId);
    setDanmaku({ id: groupId, kind, text: r0.text, emoji: r0.emoji, origin, groupId });
    setEventLog((prev) => [...prev, { id: evId, type: 'reaction', text: `${r0.emoji} 群众:${r0.text}`, timestamp: Date.now() }]);
    // 异步:LLM 那句到了就**替换**静态(弹幕 + 日志都替,不叠加);失败则静态留着
    const victimRole = victim?.role ? ROLE_LABELS[victim.role] : undefined;
    const victimPersonality = victim?.personality ? PERSONALITY_LABELS[victim.personality]?.label : undefined;
    void fetchReactionLine({ kind, victimName, victimRole, victimPersonality }).then((line) => {
      if (!line) return;
      setDanmaku({ id: ++dmIdRef.current, kind, text: line, emoji: '🗣️', origin, groupId, replace: true });
      setEventLog((prev) => prev.map((e) => (e.id === evId ? { ...e, text: `🗣️ 群众:${line}` } : e)));
      // v6.70 — 用浏览器 TTS 把这句"群众吐槽"念出来(吃瓜路人音:略快略高);静音时不念
      if (!isSfxMuted()) void speakViaBrowserTTS(line, { rate: 1.12, pitch: 1.3 });
    });
  }, []);

  useEffect(() => {
    // Never move the viewport away from the speaker as the event log grows.
    const log = logEndRef.current?.parentElement;
    if (log) log.scrollTop = log.scrollHeight;
  }, [eventLog]);

  // Join + start once the socket is connected. `joinedRef` ensures exactly one
  // join per gameId across StrictMode double-mount and dep-identity churn.
  useEffect(() => {
    if (!gameId || !connected) return;
    if (joinedRef.current === gameId) {
      if (socket.id !== joinedSocket.current) {
        joinedSocket.current = socket.id;
        socket.emit('game:join', gameId);
      }
      return;
    }
    joinedSocket.current = socket.id;
    joinedRef.current = gameId;
    // Clear any prior-game recap data (eliminationLog/predictionLog) so
    // HighlightReel for the new game starts empty. Safe: this component owns
    // the Classic route and we've just switched to a new gameId.
    reset();
    setGameId(gameId);
    socket.emit('game:join', gameId);
    pushEvent('system', `已入职公司`);
    socket.emit('game:start', gameId);
  }, [gameId, connected, socket, pushEvent, reset, setGameId]);

  useEffect(() => {
    if (!connected) {
      closePreview();
      setSpeaker(null);
    }
  }, [connected, closePreview, setSpeaker]);

  // Stop any in-flight TTS when leaving the route so audio doesn't bleed
  // into Result / Landing. Shared audio element is owned by audioUnlock.ts.
  useEffect(() => stopTts, []);

  // Register all game-event listeners once. `useSocketEvents` handles cleanup on
  // unmount — the old code had 9 redundant `on`/`off` pairs prone to drift.
  useSocketEvents({
    'game:state': (state: any) => updateState(state),

    // v6.111 — 跨局恩怨实时事件:event log 一行(橙红背刺风)+ 恩怨录按钮点红
    'game:grudge_vote': (data: { voterName: string; foeName: string; taunt: string }) => {
      pushEvent('defection', `🗡️ ${data.voterName} 翻旧账改投 ${data.foeName}:${data.taunt}`);
      setGrudgePulse(true);
    },

    // ── v6.127 · Phase C 真人场边嘉宾 ─────────────────────────────────
    'game:role_claims': (data: { taken: Record<string, boolean> }) => setRoleTaken(data.taken ?? {}),
    'game:role_claim_result': (data: { ok: boolean; roleId: string; reason?: string }) => {
      if (data.ok) {
        setMyRole(data.roleId as HumanRoleId);
        setGuestOpen(false);
        pushEvent('system', `🎤 你已上桌:${HUMAN_ROLES.find((r) => r.id === data.roleId)?.label ?? data.roleId} —— 发言会真的进 AI 的耳朵`);
        // v6.143 — 🎤 guest_first 成就
        void import('../utils/achievements').then((m) => m.bumpProgress('guest_claimed', 1));
      } else {
        pushEvent('system', data.reason === 'role_taken' ? '这个角色刚被别人抢了' : data.reason === 'already_has_role' ? '你已经有角色了,先退下再换' : '上桌失败');
      }
    },
    'game:human_speech': (data: { role: string; label: string; emoji: string; text: string }) => {
      pushEvent('human', `🎤 ${data.emoji} ${data.label}:${data.text}`);
    },
    'game:human_speech_result': (data: { ok: boolean; reason?: string }) => {
      if (!data.ok) {
        pushEvent('system', data.reason === 'rate_limited' ? '🎤 说太快了,缓一分钟'
          : data.reason === 'round_cap' ? '🎤 本轮该角色的发言次数用完了(下轮再来)'
          : data.reason === 'no_role' ? '🎤 先上桌认领一个角色' : '🎤 发言没送出去');
      }
    },

    // ── v6.155 · Phase C 真人席位事件 ─────────────────────────────────
    // 席位占用位图广播(绝不含 userId/角色)
    'game:seat_claims': (data: { taken: Record<string, boolean> }) => setSeatTaken(data.taken ?? {}),

    // 占座回执
    'game:claim_seat_result': (data: { ok: boolean; reason?: string }) => {
      if (!data.ok) {
        const msg = data.reason === 'seats_full' ? '🪑 席位已满,换局再占'
          : data.reason === 'seat_taken' ? '🪑 这个席位刚被别人抢了'
          : data.reason === 'has_guest_role' ? '🪑 先退下嘉宾角色再占座'
          : data.reason === 'dead_player' ? '🪑 该角色已离职,换一个'
          : '🪑 占座失败';
        pushEvent('system', msg);
      }
    },

    // 占座成功后服务端私发身份卡
    'game:seat_you': (data: { playerId: string; name: string; role: string; team: string; teammates: string[] }) => {
      setMySeatPlayerId(data.playerId);
      setMySeatInfo(data);
      setSeatOpen(false);
      // v6.155 — seat_first 成就
      void import('../utils/achievements').then((m) => m.bumpProgress('seat_claimed', 1));
      // v6.160 — 讨论/投票已开始后才占座:这一轮引擎已按 AI 安排好,如实告诉用户从下一轮接手。
      const when = phase === 'discussion' ? '本轮讨论已开始,这轮由 AI 代打,下一轮起系统会提示你发言'
        : phase === 'voting' ? '本轮投票已开始,这轮由 AI 代投,下一轮起由你来'
        : '讨论时系统会提示你发言';
      pushEvent('system', `🪑 你已占座:${data.name}(${ROLE_LABELS[data.role] ?? data.role}) — ${when}`);
    },

    // seat_prompt:服务端提示真人发言或投票
    'game:seat_prompt': (data: { playerId: string; kind: string; timeoutMs: number; round: number; candidates?: string[] }) => {
      dispatchSeatPrompt({ type: 'prompt', ...data, now: Date.now() });
    },

    // seat_timeout:超时由 AI 代打/投
    'game:seat_timeout': (data: { playerId: string; kind: string }) => {
      dispatchSeatPrompt({ type: 'timeout', kind: data.kind });
    },

    // seat_timeout_public:全房公告(无身份信息)
    'game:seat_timeout_public': (data: { playerName: string; kind: string }) => {
      pushEvent('system', `👤 ${data.playerName} 超时,本轮由 AI 代打`);
    },

    // seat_speech 回执
    'game:seat_speech_result': (data: { ok: boolean; reason?: string }) => {
      if (data.ok) {
        dispatchSeatPrompt({ type: 'submitted', kind: 'speech' });
      } else {
        pushEvent('system', data.reason === 'wrong_phase' ? '🪑 当前不在发言阶段'
          : data.reason === 'already_spoken' || data.reason === 'already_spoke' ? '🪑 本轮已发过言'
          : data.reason === 'no_pending_speech' ? '🪑 本轮发言已由 AI 代打,下一轮再说'
          : '🪑 发言没送出去');
      }
    },

    // seat_vote 回执
    'game:seat_vote_result': (data: { ok: boolean; reason?: string }) => {
      if (data.ok) {
        dispatchSeatPrompt({ type: 'submitted', kind: 'vote' });
      } else {
        pushEvent('system', data.reason === 'invalid_target' ? '🪑 无效投票目标'
          : data.reason === 'wrong_phase' ? '🪑 当前不在投票阶段'
          : data.reason === 'no_pending_vote' ? '🪑 本轮投票已由 AI 代投,下一轮再说'
          : '🪑 投票没送出去');
      }
    },

    // seat_intel:私发席位持有者的角色情报
    'game:seat_intel': (data: { playerId: string; text: string }) => {
      pushEvent('system', `🔐 席位情报:${data.text}`);
    },

    // v6.110 — 内部邮件专属动线:全房弹「背景调查」浮卡 + event log 一行
    'game:intervene_clue': (data: { targetName: string; label: string }) => {
      clueIdRef.current += 1;
      setClueCard({ ...data, id: clueIdRef.current });
      pushEvent('system', `🔍 内部邮件曝出:${data.targetName} 更像${data.label}的人(小道消息)`);
    },

    // v6.93 — 服务端干预回执:同步给 BettingBar(被拒退筹码),并在 event log
    // 留一行真实原因(护盾占用/限流/非双公司局/无目标…),不再「买完石沉大海」。
    'game:intervene_acked': (data: { itemId: string; accepted: boolean; reason?: string }) => {
      ackTickRef.current += 1;
      setInterveneAck({ itemId: data.itemId, accepted: data.accepted, reason: data.reason, tick: ackTickRef.current });
      if (!data.accepted) {
        pushEvent('system', `🛒 干预未生效:${INTERVENE_REASON_CN[data.reason ?? ''] ?? '已退筹码'}`);
      }
    },

    // PR1 free-roam tick — high-frequency lightweight payload (~1.5s cadence
    // during free_roam phase only). Carries position + activity per player so
    // GameMap can animate movement and show what each player is doing.
    'game:tick': (data: any) => applyTick(data),

    'game:phase_change': (data: { phase: string }) => {
      const p = PHASE_NAMES[data.phase];
      // Event log stores plain text — use the emoji fallback here, not the
      // URL. Rendered phase chip below uses the <Icon> component for image.
      pushEvent('phase', `${p?.emoji || '📌'} ${p?.label || data.phase}`);
      // v6.8 P4.2 — wave progress is per-discussion. Reset whenever we
      // leave discussion (server only emits during discussion anyway, but
      // clearing here lets the UI hide the bar between rounds).
      if (data.phase !== 'discussion') clearDiscussionProgress();
      else setLastElim(null);
      // v6.24 P2 — clear last round's ghost-vote tally when a new voting
      // round starts so the incremental ghost_vote_cast events land in
      // a fresh map. (vote_result already overrides on conclusion, but
      // we want the GameMap dots to fade away when voting begins.)
      if (data.phase === 'voting') setGhostVotes({});
    },

    // Speaker spotlight: GameMap uses currentSpeaker to draw a pulsing
    // ring + scale-bump on the active player's avatar.
    'speech:delta': previewSpeech,
    'speech:retract': retractPreview,
    'game:speech_start': (data: { playerId: string }) => {
      closePreview();
      setSpeaker(data.playerId);
    },
    'game:speech_end': () => setSpeaker(null),

    // v6.8 P4.2 — wave progress. Updates progress bar + fires tick SFX
    // when entering the last 2 of the round (pressure window).
    'game:discussion_progress': (data: { current: number; total: number; round: number }) => {
      setDiscussionProgress(data.current, data.total, data.round);
      // Pressure window: last 2 speeches of the round. Tick on entry only.
      if (data.total > 0 && data.current >= data.total - 1) {
        sfx.playTick();
      }
    },

    'game:speech': (data: {
      playerId: string; playerName: string; text: string;
      role?: string; team?: string;
      evidence?: Array<{
        refToPlayerId: string; refToPlayerName: string;
        refToTextSnippet: string; kind: 'mention' | 'at_tag' | 'fuzzy';
      }>;
    }) => {
      // v6.163 — 首条 AI 发言耗时(从进入对局页到第一条发言)。
      if (!firstSpeechRef.current) {
        firstSpeechRef.current = true;
        trackEvent('game_first_llm_response', { mode: 'classic', time_to_first_speech_ms: Date.now() - mountedAtRef.current });
      }
      addSpeech(data);
      pushEvent('speech', `${data.playerName}: ${data.text}`);
      // Schedule a browser-TTS fallback in case the server can't generate
      // audio (api quota exhausted). The race is resolved in `game:speech_audio`
      // — see Immersive.tsx for the full design rationale.
      const gender = inferGenderFromRoleClassic(data.role);
      pendingSpeechRef.current = { text: data.text, gender };
      if (browserTtsTimerRef.current) clearTimeout(browserTtsTimerRef.current);
      browserTtsTimerRef.current = setTimeout(() => {
        const pending = pendingSpeechRef.current;
        if (pending && hasBrowserTTS()) {
          speakViaBrowserTTS(pending.text, { genderHint: pending.gender });
        }
        pendingSpeechRef.current = null;
      }, 4500); // Minimax speech-2.8-hd takes ~2-4s; wait 4.5s before fallback
    },

    'game:speech_audio': async (data: { audioUrl: string }) => {
      // Shared audio element unlocked by the initial "进入" gesture in Landing.
      // Cancel the pending browser-TTS fallback; if the URL playback then
      // fails we re-trigger browser TTS using the captured speech text.
      if (browserTtsTimerRef.current) {
        clearTimeout(browserTtsTimerRef.current);
        browserTtsTimerRef.current = null;
      }
      const pending = pendingSpeechRef.current;
      pendingSpeechRef.current = null;

      const ok = await playTtsFromUrl(data.audioUrl);
      if (!ok && pending && hasBrowserTTS()) {
        await speakViaBrowserTTS(pending.text, { genderHint: pending.gender });
      }
    },

    // v6.24 P2 — incremental ghost vote signal. One event per ghost
    // as they vote during voting phase; merge into ghostVotes map so
    // GameMap dots light up progressively (drama!).
    'game:ghost_vote_cast': (data: { ghostId: string; ghostName: string; target: string }) => {
      mergeGhostVote(data.ghostId, data.target);
      pushEvent('ghost', `👻 ${data.ghostName} 投了劳动仲裁票`);
    },

    // v6.25 P1 — server acked a psy-war leak. Add its text to the
    // ackedLeaks set so GhostChatPanel shows "👂 AI 听到了" on the
    // matching bubble. Text is server-trimmed to 80 chars to match
    // the slice() in pushLeakedHint.
    // v6.29 P5 — server rejected a psy-war submission due to rate limit.
    // Surface in the event log + v6.30 P3 drive GhostChatPanel visible
    // disabled/cooldown state.
    'game:psy_war_rate_limited': (data: { reason: 'window_cap' | 'session_cap'; retryAfterMs: number }) => {
      if (data.reason === 'session_cap') {
        pushEvent('ghost', '⛔ 本场爆料配额已用完 (20 条上限)');
        setSessionLocked(true);
      } else {
        const sec = Math.ceil(data.retryAfterMs / 1000);
        pushEvent('ghost', `⏳ 爆料频率限速, 等 ${sec}s 再投`);
        setLockedUntilMs(Date.now() + data.retryAfterMs);
      }
    },

    'game:psy_war_acked': (data: { text: string; total: number }) => {
      setAckedLeaks((prev) => {
        const next = new Set(prev);
        next.add(data.text);
        return next;
      });
      pushEvent('ghost', `👂 AI 收到匿名爆料 (累计 ${data.total} 条)`);
    },

    // v6.26 P1 — server detected an AI speech quoting one of the active
    // leaks. Upgrade the GhostChatPanel badge from 👂 to ✨ and let
    // the SpeechHistory bubble surface the link via quotedLeaks lookup.
    'game:leak_quoted': (data: { hintText: string; byPlayerId: string; byPlayerName: string; speechText: string }) => {
      setQuotedLeaks((prev) => {
        const next = new Map(prev);
        next.set(data.hintText, { byPlayerId: data.byPlayerId, byPlayerName: data.byPlayerName, speechText: data.speechText, ts: Date.now() });
        return next;
      });
      pushEvent('ghost', `✨ ${data.byPlayerName} 引用了前同事爆料`);
      // v6.27 P4 — mark the leak as quoted in local stats. Profile's
      // MyLeaksPanel will display the bumped hit rate next time the
      // user lands there.
      recordLeakQuoted(data.hintText, data.byPlayerName);
    },

    'game:ghost_comment': (data: { playerId: string; playerName: string; text: string; role?: string; team?: string }) => {
      addGhostComment(data);
      pushEvent('ghost', `👻 ${data.playerName}: ${data.text}`);
      // UUID React key — "Date.now() + Math.random()" could collide on fast bursts.
      const item: GhostCommentItem = {
        id: uid(),
        ...data,
        timestamp: Date.now(),
      };
      setActiveDanmaku((prev) => [...prev, item]);
      setTimeout(() => {
        setActiveDanmaku((prev) => prev.filter((d) => d.id !== item.id));
      }, 6000);
    },

    'game:vote_result': (data: {
      votes: Record<string, string>; ghostVotes?: Record<string, string>;
      eliminated?: string; playerName?: string; eliminatedPersonality?: string;
      // v6.86 — dual mode merges both companies' results into ONE emit so the
      // client never double-fires. Each entry is one company's round outcome.
      dualEliminations?: Array<{ company?: 'a' | 'b'; eliminated?: string; eliminatedPersonality?: string }>;
    }) => {
      // Normalise to a uniform list of eliminations regardless of mode. The
      // top-level eliminated/playerName is the "primary" (drives PredictionBar
      // + the one-at-a-time dramatic reveal); dual adds a second company.
      const COMPANY_TAG: Record<'a' | 'b', string> = { a: '🅰', b: '🅱' };
      type Elim = { id: string; name: string; personality?: string; tag?: string };
      const elims: Elim[] = [];
      if (data.dualEliminations) {
        for (const r of data.dualEliminations) {
          if (!r.eliminated) continue;
          const victim = players.find((p) => p.id === r.eliminated);
          elims.push({
            id: r.eliminated,
            name: victim?.name ?? '某员工',
            personality: r.eliminatedPersonality ?? victim?.personality,
            tag: r.company ? COMPANY_TAG[r.company] : undefined,
          });
        }
      } else if (data.eliminated && data.playerName) {
        elims.push({ id: data.eliminated, name: data.playerName, personality: data.eliminatedPersonality });
      }

      let msg = elims.length
        ? elims.map((e) => `${e.tag ? e.tag + ' ' : ''}${e.name} 被投票开除`).join(' · ')
        : '投票平局，无人被开除';
      if (data.ghostVotes && Object.keys(data.ghostVotes).length > 0) {
        msg += ` (含${Object.keys(data.ghostVotes).length}票劳动仲裁)`;
      }
      pushEvent('vote', msg);
      // v6.22 — push ghost-vote tally into store immediately. The next
      // full game:state snapshot would carry it too, but we want the
      // GameMap "👻 N" dot above indicted alives to show up the same
      // beat as the elimination reveal, not 1-2s later.
      setGhostVotes(data.ghostVotes);

      // Drive the PredictionBar resolution exactly once per vote event — on the
      // primary elimination (first in the list; null on a tie).
      setLastVoteEliminated(elims[0]?.id ?? null);
      setVoteResultTick((n) => n + 1);

      // Recap log + crowd reactions for EVERY elimination (HighlightReel replay,
      // betting payout, danmaku). The dramatic reveal popup is one-at-a-time, so
      // only the primary clobbers setLastElim — secondary still gets recap+react.
      elims.forEach((e, i) => {
        const victim = players.find((p) => p.id === e.id);
        if (i === 0) {
          setLastElim({
            id: ++elimIdRef.current,
            type: 'vote',
            playerName: e.name,
            roleLabel: victim?.role ? ROLE_LABELS[victim.role] : undefined,
            team: teamForRole(victim?.role),
            // v6.24 P1 — prefer the personality the server attached to the
            // event itself; fall back to the players.find lookup. The event
            // is authoritative since it's set at elimination time on the
            // server, immune to client-side state-update races.
            personality: e.personality ?? victim?.personality,
            avatar: victim?.avatar, // v6.67 — 立绘弹出用真头像(有 pack 头像时)
          });
        }
        // v6.67/68/69 — 群众吐槽:静态即时 + LLM 实时,弹幕从被裁工位冒出
        fireReactions('vote', e.id, e.name, victim);
        // Append to persistent recap log so HighlightReel can replay later.
        pushElimination({
          round,
          type: 'vote',
          playerId: e.id,
          playerName: e.name,
          role: victim?.role,
          team: teamForRole(victim?.role),
          avatar: victim?.avatar,
        });
      });
    },

    'game:kill': (data: { victimId: string; victimName?: string; location?: string; victimPersonality?: string }) => {
      const victim = players.find((p) => p.id === data.victimId);
      const name = data.victimName || victim?.name || '???';
      pushEvent('kill', `${name} 在${data.location || '某处'}被"优化"了!`);

      setLastElim({
        id: ++elimIdRef.current,
        type: 'kill',
        playerName: name,
        roleLabel: victim?.role ? ROLE_LABELS[victim.role] : undefined,
        team: teamForRole(victim?.role),
        location: data.location,
        // v6.24 P1 — same authoritative-event-first pattern as vote_result.
        personality: data.victimPersonality ?? victim?.personality,
        avatar: victim?.avatar, // v6.67 — 立绘弹出用得上(有 pack 头像就用真的)
      });
      // v6.67/68/69 — 群众吐槽:静态即时 + LLM 实时,弹幕从被裁工位冒出
      fireReactions('kill', data.victimId, name, victim);
      pushElimination({
        round,
        type: 'kill',
        playerId: data.victimId,
        playerName: name,
        role: victim?.role,
        team: teamForRole(victim?.role),
        location: data.location,
        avatar: victim?.avatar,
      });
    },

    'game:over': (data: { winner: string; market?: { a: number; b: number } }) => {
      // v6.86 — winner is a WinCondition string ('cat_win'/'dog_win' or the
      // dual-mode 'company_a_win'/'company_b_win'). Map all of them; keep the
      // legacy 'cat'/'dog' aliases as a belt-and-braces fallback.
      const WIN_CN: Record<string, string> = {
        cat_win: '打工人阵营', cat: '打工人阵营',
        dog_win: '资本家阵营', dog: '资本家阵营',
        company_a_win: '🅰 A 司', company_b_win: '🅱 B 司',
      };
      const w = WIN_CN[data.winner] ?? data.winner;
      const tail = data.market ? `(市占 🅰${data.market.a}% : 🅱${data.market.b}%)` : '';
      pushEvent('system', `散伙饭! ${w} 获胜!${tail}`);
      // v6.160 — 终局清空席位发言框/投票框/超时提示,否则散伙饭后输入框还挂在屏幕上。
      dispatchSeatPrompt({ type: 'game_over' });
      // v6.87 — 把终局公司赢家落进 state,触发下注盘公司盘口一次性结算。
      if (data.winner === 'company_a_win') setCompanyWinner('a');
      else if (data.winner === 'company_b_win') setCompanyWinner('b');
      // v6.31 P2 — bump classic_finished progress for the achievement.
      void import('../utils/achievements').then((m) => m.bumpProgress('classic_finished', 1));
      trackEvent('game_complete', { mode: 'classic', winner: data.winner, rounds: round, duration_ms: Date.now() - mountedAtRef.current });
      // v6.143 — 双公司局看完另计一枚(⚔️ dual_first_watch)。
      if (data.winner === 'company_a_win' || data.winner === 'company_b_win') {
        void import('../utils/achievements').then((m) => m.bumpProgress('dual_finished', 1));
      }
    },

    'game:avatar_ready': (data: { role: string; url: string }) => {
      setAvatarUrl(data.role, `${SERVER_URL}${data.url}`);
    },

    // v6.36 P3 — server tells us which roster names landed via hot-quote
    // nominations (≥ 1 mention in the last 7 days). GameMap renders a
    // 🔥 badge on those sprites so spectators see their nomination
    // surface in this game. Only fired when non-empty, so receiving the
    // event itself is the trigger.
    'game:hot_names': (data: { names: string[] }) => {
      setHotNames(data.names);
      pushEvent('system', `🔥 本局热门鼠人: ${data.names.join('、')}`);
    },

    // v6.86 — 双公司挖角/跳槽 live banner。成功跳槽用 'defection' 染色(橙红,
    // 区别于正经播报),失败用 system。companyId 徽标随下一帧 game:state 翻面。
    'game:cross_action': (data: { kind: 'defection' | 'poach_failed' | 'smear'; text: string; targetName: string }) => {
      // 跳槽成功 → 橙红 defection;曝料抹黑 → 黄系 smear(造谣搅局);其余走系统色。
      pushEvent(data.kind === 'defection' ? 'defection' : data.kind === 'smear' ? 'smear' : 'system', data.text);
    },
  });

  // Log reconnect transitions into the event log so players see what's happening.
  useEffect(() => {
    if (!connected && connecting && reconnectAttempt > 0) {
      pushEvent('system', `⚠️ 网络中断,正在重连 (第 ${reconnectAttempt} 次)...`);
    } else if (connected && reconnectAttempt === 0 && eventLog.some((e) => e.text.startsWith('⚠️ 网络'))) {
      pushEvent('system', '✅ 已重新连接');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, connecting, reconnectAttempt]);

  // v6.93 — 断线/重连「可见」条幅状态机:断线置位「曾断线」,重连后亮一次绿条。
  // 注意:不在 effect 主体里改 ref 又靠 cleanup 清 timer —— 那种写法在 StrictMode
  // double-invoke / 重渲下会把绿条卡死。计时器拆到下面独立 effect 里,保证幂等。
  useEffect(() => {
    if (!connected && reconnectAttempt > 0) { wasDisconnectedRef.current = true; return; }
    if (connected && wasDisconnectedRef.current) {
      wasDisconnectedRef.current = false;
      setJustReconnected(true);
    }
  }, [connected, reconnectAttempt]);
  // 绿条 2.5s 自动隐藏:计时器只依赖 justReconnected,cleanup 清、重跑重置 —— 幂等。
  useEffect(() => {
    if (!justReconnected) return;
    const t = setTimeout(() => setJustReconnected(false), 2500);
    return () => clearTimeout(t);
  }, [justReconnected]);

  // v6.103(审计 UX F-11)— 对局进行中误关标签页/误刷新弹原生确认;lobby(还没开打)
  // 和 game_over(已散场)不拦。SPA 内部导航(浏览器返回)不触发 beforeunload,
  // 拦它要劫持 history,风险大于收益,先守住「关页丢局」这个最痛的。
  useEffect(() => {
    if (phase === 'game_over' || phase === 'lobby') return;
    const handle = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handle);
    return () => window.removeEventListener('beforeunload', handle);
  }, [phase]);

  const eventTypeStyles: Record<string, { color: string; bg: string }> = {
    speech: { color: 'rgba(255,255,255,0.85)', bg: 'transparent' },
    vote:   { color: '#fbbf24', bg: 'rgba(251,191,36,0.05)' },
    kill:   { color: '#ef4444', bg: 'rgba(239,68,68,0.05)' },
    phase:  { color: '#2fb8ff', bg: 'rgba(47,184,255,0.05)' },
    system: { color: '#a855f7', bg: 'rgba(168,85,247,0.05)' },
    ghost:  { color: '#6ee7b7', bg: 'rgba(110,231,183,0.05)' },
    // v6.67 — 吃瓜群众表情包吐槽,粉系区别于正经播报
    reaction: { color: '#f472b6', bg: 'rgba(244,114,182,0.07)' },
    // v6.86 — 双公司挖角成功,橙红高亮(招牌背叛时刻)
    defection: { color: '#ff8a3d', bg: 'rgba(255,138,61,0.08)' },
    // v6.89 — 商业抹黑曝料;v6.93 改橙系(orange-400)与投票黄拉开,造谣搅局的不安感
    smear: { color: '#fb923c', bg: 'rgba(251,146,60,0.08)' },
    // v6.127 — 真人场边嘉宾发言,冷蓝 frost(区别于 AI 的一切颜色:真人是稀客)
    human: { color: '#7fd4ff', bg: 'rgba(127,212,255,0.08)' },
  };

  const phaseInfo = PHASE_NAMES[phase] || { label: phase, emoji: '🎮', icon: '' };
  // v6.98 — 当前相位的元素色(顶栏相位胶囊 + OKR 条用它上色)。
  const phaseEl = mihoyo.element[PHASE_ELEMENT[phase] ?? 'frost'];
  const alivePlayers = players.filter((p) => p.isAlive);
  const deadPlayers = players.filter((p) => !p.isAlive);
  const alive = alivePlayers.length;

  return (
    <div className="oz-classic" style={{
      position: 'relative',
      display: 'flex', flexDirection: 'column', height: '100dvh',
      // v6.98 — 米哈游 gradient mesh 取代纯黑,办公室不再坐在 SaaS 死黑底上。
      background: mihoyo.mesh.heroDawn,
      color: 'rgba(255,255,255,0.92)', overflow: 'hidden',
    }}>
      {/* Ambient aurora — two subtle blobs so the map/panel don't sit on a flat color. */}
      <div aria-hidden style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 0,
      }}>
        <div className="aurora" style={{
          top: '-20%', left: '-10%', width: '55vmax', height: '55vmax',
          ['--c' as never]: 'rgba(124,58,237,0.28)', opacity: 0.35,
        }} />
        <div className="aurora" style={{
          top: '20%', right: '-15%', width: '50vmax', height: '50vmax',
          ['--c' as never]: 'rgba(76,158,255,0.32)', opacity: 0.3,
        }} />
      </div>

      {/* Top bar — frosted glass, tighter type scale */}
      <div className="oz-match-head" style={{
        position: 'relative', zIndex: 10,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 20px',
        background: 'rgba(6,6,18,0.55)',
        backdropFilter: 'blur(20px) saturate(140%)',
        WebkitBackdropFilter: 'blur(20px) saturate(140%)',
        borderBottom: '1px solid rgba(76,158,255,0.1)',
      }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <button className="oz-exit" onClick={()=>navigate('/')} aria-label="返回大厅">
            <Glyph name="back"/><span>大厅</span>
          </button>
          {/* v6.98 — stigma caption chip(崩坏 3 「STIGMA · TYPE」风) */}
          <span style={{ ...stigmaChipStyle('frost'), fontVariantNumeric: 'tabular-nums' }}>ROUND {round}</span>
          <span style={{
            fontSize: 11, color: 'rgba(255,255,255,0.55)', fontWeight: 500,
            padding: '3px 10px', borderRadius: 999,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.06)',
            fontVariantNumeric: 'tabular-nums',
          }}>
            {alive}/{players.length} 在职
          </span>
          {/* v6.129 — 邀请朋友同房旁观/上桌:复制房间链接(/classic/:gameId 本就可深链加入) */}
          <button
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href)
                .then(() => pushEvent('system', '🔗 房间链接已复制 — 发给朋友一起看戏/上桌'))
                .catch(() => pushEvent('system', `🔗 复制失败,手动分享地址:${window.location.href}`));
            }}
            title="复制房间链接,朋友打开即进同一局(可旁观、可上桌当嘉宾)"
            style={{
              fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, cursor: 'pointer',
              color: 'rgba(127,212,255,0.85)', background: 'rgba(127,212,255,0.08)',
              border: '1px solid rgba(127,212,255,0.3)',
            }}>
            邀请
          </button>
        </div>

        {/* v6.98 — 相位胶囊随节奏变元素色 + 弹簧入场(key=phase 每次切相位重触发) */}
        <motion.div key={phase}
          initial={{ opacity: 0, y: -8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', damping: 17, stiffness: 340 }}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '6px 14px', borderRadius: 999,
            background: phaseEl.halo,
            border: `1px solid ${phaseEl.core}66`,
            boxShadow: `0 4px 20px ${phaseEl.glow}, inset 0 1px 0 rgba(255,255,255,0.08)`,
          }}>
          <Icon src={phaseInfo.icon} emoji={phaseInfo.emoji} size={16} />
          <span style={{ fontSize: 13, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em',
            textShadow: `0 0 10px ${phaseEl.glow}` }}>{phaseInfo.label}</span>
        </motion.div>

        {/* Task progress */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 200 }}>
          <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 700, letterSpacing: '0.22em' }}>OKR</span>
          <div style={{
            flex: 1, height: 6, borderRadius: 999, overflow: 'hidden',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <motion.div animate={{ width: `${Math.min(taskProgress, 100)}%` }}
              style={{
                height: '100%', borderRadius: 999,
                // v6.98 — OKR=搬砖进度,黄绿→金渐变更"在干活"
                background: `linear-gradient(90deg, ${mihoyo.element.aurora.core} 0%, ${mihoyo.element.solar.core} 100%)`,
                boxShadow: `0 0 12px ${mihoyo.element.aurora.glow}`,
              }}
              transition={{ duration: 0.5 }} />
          </div>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: 600, fontVariantNumeric: 'tabular-nums', minWidth: 34, textAlign: 'right' }}>{Math.round(taskProgress)}%</span>
        </div>
      </div>

      {/* v6.93 — 断线/重连「可见」条幅:观众一眼知道连接状态 + 下注是否暂停,
          不再只靠 event log 里一行小字(眼睛盯着地图根本看不见)。 */}
      <AnimatePresence>
        {(!connected && reconnectAttempt > 0) ? (
          <motion.div key="net-down"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            style={{ position: 'relative', zIndex: 11, textAlign: 'center', padding: '6px 20px',
              fontSize: 12, fontWeight: 700, color: '#fb923c',
              background: 'rgba(251,146,60,0.12)', borderBottom: '1px solid rgba(251,146,60,0.3)' }}>
            🔌 网络中断 · 正在重连(第 {reconnectAttempt} 次)… 下注已暂停
          </motion.div>
        ) : justReconnected ? (
          <motion.div key="net-up"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            style={{ position: 'relative', zIndex: 11, textAlign: 'center', padding: '6px 20px',
              fontSize: 12, fontWeight: 700, color: '#22c55e',
              background: 'rgba(34,197,94,0.12)', borderBottom: '1px solid rgba(34,197,94,0.3)' }}>
            ✅ 已重新连接 · 下注恢复
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* v6.86 — 双公司「对撞条」:A 司蓝从左推、B 司橙从右推,中线对撞。
          单公司模式 market undefined → 整条不渲染。
          v6.91 — 市占率早期常 0:0(任务没完成),会让条子死在中线;dualBar 在没市占时
          退化成「存活人数比」,让它随每轮裁员/夜杀真的动。 */}
      {isDual && market && (() => {
        const aliveA = players.filter((p) => p.companyId === 'a' && p.isAlive).length;
        const aliveB = players.filter((p) => p.companyId === 'b' && p.isAlive).length;
        const bar = dualBar(market, aliveA, aliveB);
        return (
          <div style={{
            position: 'relative', zIndex: 10,
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '8px 20px',
            background: 'rgba(6,6,18,0.7)',
            borderBottom: '1px solid rgba(255,138,61,0.14)',
          }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#4c9eff', minWidth: 56 }}>
              {bar.aLabel}
            </span>
            {/* 拔河条:蓝(A)从左、橙(B)填剩余,分界线随 dualBar(市占/存活)拉扯 */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{
                height: 14, borderRadius: 999, overflow: 'hidden', display: 'flex',
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
              }}>
                <motion.div
                  animate={{ width: `${bar.aFillPct}%` }}
                  transition={{ duration: 0.5 }}
                  style={{ height: '100%', background: 'linear-gradient(90deg,#2563eb,#4c9eff)', boxShadow: '0 0 10px rgba(76,158,255,0.5)' }} />
                <div style={{ flex: 1, height: '100%', background: 'linear-gradient(90deg,#ff8a3d,#f97316)', boxShadow: '0 0 10px rgba(255,138,61,0.5)' }} />
              </div>
              <span style={{ fontSize: 9, letterSpacing: 1, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
                {bar.caption}
              </span>
            </div>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#ff8a3d', minWidth: 56, textAlign: 'right' }}>
              {bar.bLabel}
            </span>
          </div>
        );
      })()}

      {/* Main content — v6.25 P2 responsive: row on ≥768px, column-stack
          on mobile (game-stage on top, game-side scrolls below). */}
      <div className="game-layout-row">
        {/* Left: Game map + danmaku overlay */}
        <div className="game-stage">
          <GameMap
            players={players}
            avatarUrls={avatarUrls}
            currentSpeakerId={preview?.playerId ?? currentSpeaker}
            ghostVotes={ghostVotes}
            hotNames={hotNames}
            onPositions={(pos) => { posRef.current = pos; }}
          />

          {/* v6.68 — 吃瓜群众表情包弹幕,飘过地图 */}
          <ReactionDanmaku trigger={danmaku} />

          {/* v6.22 — 前同事吐槽群 panel. Right-bottom floating, collapsed
              by default to a small "👻 N" pill. Re-uses the same
              ghostComments store as the danmaku above, so server-side
              ghost LLM calls do double duty.
              v6.23 P3 — alivePlayers fuel the "战术 @" psy-war dialog. */}
          <GhostChatPanel
            comments={ghostComments}
            avatarUrls={avatarUrls}
            alivePlayers={players.filter((p) => p.isAlive).map((p) => ({ id: p.id, name: p.name }))}
            // v6.25 P1 — promote psy-war from ritual UI to real AI input.
            // Server stores in leakedHints FIFO → injects into next
            // discussion prompt as anonymous ex-coworker tip.
            onPsyWarLeak={(text) => {
              socket.emit('game:psy_war_leak', text);
              // v6.27 P4 — bump local hit-rate stats (MyLeaksPanel reads).
              recordLeakSubmit(text);
            }}
            ackedTexts={ackedLeaks}
            // v6.26 P1 — quotedTexts upgrades badge 👂 → ✨ when AI
            // actually quotes the leak in a speech.
            quotedTexts={new Set(quotedLeaks.keys())}
            // v6.30 P3 — rate-limit signals from server.
            lockedUntilMs={lockedUntilMs}
            sessionLocked={sessionLocked}
            // v6.27 P3 — clicking the ✨ badge scrolls the matching
            // speech bubble into view + golden flash (mirror of v6.8
            // P4.1 evidence jump). Maps leak text → speech text via
            // quotedLeaks, computes the hash, queries by data attr.
            onJumpToQuotedSpeech={(leakText) => {
              const entry = quotedLeaks.get(leakText);
              if (!entry) return;
              let h = 0;
              for (let k = 0; k < entry.speechText.length; k++) h = ((h << 5) - h) + entry.speechText.charCodeAt(k);
              const el = document.querySelector(`[data-speech-text-hash="${h}"]`) as HTMLElement | null;
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.style.transition = 'background 0.25s ease-out';
                el.style.background = 'rgba(255,215,0,0.18)';
                setTimeout(() => { el.style.background = ''; }, 1500);
              }
            }}
          />

          {/* 弹幕 Danmaku overlay */}
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden',
          }}>
            <AnimatePresence>
              {activeDanmaku.map((d, i) => (
                <motion.div key={d.id}
                  initial={{ x: '110%', opacity: 0.9 }}
                  animate={{ x: '-110%', opacity: 0.9 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 6, ease: 'linear' }}
                  style={{
                    position: 'absolute',
                    top: `${12 + (i % 5) * 18}%`,
                    whiteSpace: 'nowrap',
                    fontSize: 14,
                    fontWeight: 700,
                    padding: '4px 12px',
                    borderRadius: 20,
                    background: 'rgba(0,0,0,0.5)',
                    backdropFilter: 'blur(4px)',
                    border: '1px solid rgba(110,231,183,0.3)',
                    color: '#6ee7b7',
                    textShadow: '0 0 8px rgba(110,231,183,0.5)',
                  }}>
                  <span style={{ opacity: 0.6, marginRight: 6, display: 'inline-flex', verticalAlign: 'middle' }}>
                    <Icon src={glyphIcons.ghostSpeech} emoji="👻" size={14} />
                  </span>
                  <span style={{ color: 'rgba(255,255,255,0.5)', marginRight: 4, fontSize: 12 }}>{d.playerName}:</span>
                  {d.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: Event panel — frosted glass (game-side class handles
            mobile responsiveness via index.css media query). */}
        <div className="game-side" data-phase={phase}>
          {/* v6.98 — 元素色 caption + 发光 ribbon 竖条(frost) */}
          <div style={{
            padding: '14px 16px',
            borderBottom: `1px solid ${mihoyo.element.frost.core}1f`,
            fontWeight: 800, fontSize: 11, letterSpacing: '0.24em',
            color: mihoyo.element.frost.core,
            textTransform: 'uppercase',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span style={{ width: 3, height: 12, borderRadius: 2, background: mihoyo.element.frost.core, boxShadow: `0 0 8px ${mihoyo.element.frost.glow}` }} />
            对局动态
            {!connected && <span style={{ color: '#ef4444', marginLeft: 8, fontSize: 11 }}>Disconnected</span>}
          </div>

          <div className="oz-event-list" style={{ flex: 1, overflowY: 'auto', padding: '6px 12px' }}>
            <AnimatePresence>
              {/* v6.96 (审计 J) — speech 类条目下方 SPEECHES 区已有完整版(角色 chip +
                  证据链),这里滤掉避免两栏讲同一件事; EVENT LOG 只留高信号事件
                  (kill / vote / phase / ghost / 裁员 / 挖角 / 抹黑 / 系统)。 */}
              {eventLog.filter((e) => e.type !== 'speech').map((entry) => {
                const s = eventTypeStyles[entry.type] || eventTypeStyles.speech;
                return (
                  <motion.div key={entry.id}
                    initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{
                      // v6.108(审计视觉 F-14)— marginBottom 2→4 条目呼吸感;
                      // 类型左边条透明度 30→55,高亮屏(手机)上也能分清事件类型。
                      padding: '6px 8px', marginBottom: 4, borderRadius: 8, fontSize: 12,
                      lineHeight: 1.6, background: s.bg,
                      borderLeft: `2px solid ${s.color}55`,
                    }}>
                    <span style={{ color: s.color, fontWeight: entry.type === 'kill' ? 700 : 400 }}>
                      {entry.text}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            <div ref={logEndRef} />
          </div>

          {/* v6.8 P4.2 — discussion wave progress bar. Shown only while
               server is emitting progress for the current discussion. The
               last 2 speeches (pressure window) flip to red + pulse. */}
          {discussionProgress.total > 0 && (() => {
            const { current, total } = discussionProgress;
            const pct = Math.min(100, Math.round((current / total) * 100));
            const isPressure = current >= total - 1;
            const barColor = isPressure ? '#ff4757' : '#FFD700';
            return (
              <div style={{
                borderTop: '1px solid rgba(255,215,0,0.08)',
                padding: '6px 12px 8px',
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  marginBottom: 4, fontSize: 10, fontWeight: 800,
                  letterSpacing: '0.15em', textTransform: 'uppercase',
                  color: isPressure ? '#ff4757' : 'rgba(255,215,0,0.6)',
                }}>
                  <span>讨论进度 · 第 {discussionProgress.round} 轮</span>
                  <span>{current} / {total}{isPressure ? ' · 最后窗口' : ''}</span>
                </div>
                <div style={{
                  position: 'relative', height: 4, borderRadius: 999,
                  background: 'rgba(255,255,255,0.06)', overflow: 'hidden',
                }}>
                  <motion.div
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    style={{
                      height: '100%', borderRadius: 999,
                      background: `linear-gradient(90deg, ${barColor} 0%, ${isPressure ? '#ff6b8a' : '#FFA947'} 100%)`,
                      boxShadow: `0 0 8px ${barColor}88`,
                      animation: isPressure ? 'pressurePulse 0.85s ease-in-out infinite' : 'none',
                    }}
                  />
                </div>
                <style>{`
                  @keyframes pressurePulse {
                    0%, 100% { box-shadow: 0 0 8px #ff475788, 0 0 0 rgba(255,71,87,0); }
                    50%      { box-shadow: 0 0 18px #ff4757cc, 0 0 24px rgba(255,71,87,0.55); }
                  }
                  @keyframes micPulse {
                    0%, 100% { transform: scale(1); }
                    50%      { transform: scale(1.12); }
                  }
                `}</style>
              </div>
            );
          })()}

          {/* Recent speeches */}
          <div className="oz-dialogue" style={{
            borderTop: '1px solid rgba(47,184,255,0.08)',
            padding: '8px 12px', maxHeight: 200, overflowY: 'auto',
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: 6, minHeight: 22,
            }}>
              <div style={{
                fontSize: 11, color: mihoyo.element.void.core,
                fontWeight: 800, letterSpacing: '0.24em', textTransform: 'uppercase',
                display: 'inline-flex', alignItems: 'center', gap: 7,
              }}>
                <span style={{ width: 3, height: 11, borderRadius: 2, background: mihoyo.element.void.core, boxShadow: `0 0 8px ${mihoyo.element.void.glow}` }} />
                现场发言
                <AiGeneratedBadge />
              </div>
              {/* v6.8 P3 — show the currently-thinking AI's personality-aware
                   idle beat when LLM hasn't yet emitted a speech event. */}
              {currentSpeaker && (() => {
                const speakingPlayer = players.find((p) => p.id === currentSpeaker);
                if (!speakingPlayer) return null;
                const sid = currentSpeaker;
                const n = suspicion[sid] ?? 0;
                return (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IdleBeat
                      personality={speakingPlayer.personality}
                      tint="#FFD700"
                      size={16}
                      showCaption={true}
                    />
                    {/* v6.96(审计 G)— 讨论期给当前发言鼠点「在演」:计入本轮舆论热度,
                        实时压低 TA 的下注赔率。填发言空窗 + 和 v6.93 赔率联动。 */}
                    {phase === 'discussion' && (
                      <button
                        onClick={() => setSuspicion((s) => ({ ...s, [sid]: (s[sid] ?? 0) + 1 }))}
                        title="你觉得 TA 在演 —— 计入本轮舆论热度, 实时压低 TA 的下注赔率"
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 3,
                          padding: '2px 7px', borderRadius: 999, cursor: 'pointer',
                          fontSize: 10, fontWeight: 800, lineHeight: 1,
                          color: n > 0 ? '#fb923c' : 'rgba(255,255,255,0.6)',
                          background: n > 0 ? 'rgba(251,146,60,0.16)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${n > 0 ? 'rgba(251,146,60,0.5)' : 'rgba(255,255,255,0.14)'}`,
                        }}>
                        🤥 在演{n > 0 ? ` ·${n}` : ''}
                      </button>
                    )}
                  </span>
                );
              })()}
            </div>
            {preview && (
              <div data-testid="live-speech" style={{
                borderInlineStart: '3px solid #ffc85c', background: '#ffc85c12',
                padding: '9px 12px', marginBottom: 8, borderRadius: '2px 10px 10px 2px',
                color: '#fff7e6', fontSize: 14, lineHeight: 1.55, overflowWrap: 'anywhere',
              }}>
                <div role="status" style={{ color: '#ffda91', fontSize: 12, fontWeight: 700, marginBottom: 3 }}>
                  {players.find(p => p.id === preview.playerId)?.name} · 正在发言
                </div>
                <span aria-live="off">{preview.text}</span>
              </div>
            )}
            {speechHistory.slice(-5).reverse().map((s, i) => {
              const speaker = players.find((p) => p.id === s.playerId);
              const pLabel = speaker?.personality ? PERSONALITY_LABELS[speaker.personality] : null;
              return (
                <div key={speechHistory.length - i}
                  data-speech-player={s.playerId}
                  // v6.27 P3 — text-hash anchor lets the GhostChatPanel
                  // ✨ chip jump to THIS specific bubble (not just any
                  // bubble by this speaker). Hash trick (sum char codes)
                  // is good enough — collisions across a single round's
                  // speech list are vanishingly rare.
                  data-speech-text-hash={(() => {
                    let h = 0;
                    for (let k = 0; k < s.text.length; k++) h = ((h << 5) - h) + s.text.charCodeAt(k);
                    return String(h);
                  })()}
                  style={{
                    fontSize: 12, padding: '4px 0',
                    borderBottom: '1px solid rgba(255,255,255,0.03)',
                    color: 'rgba(255,255,255,0.7)',
                  }}>
                  {/* v6.8 — wrap speaker name in PersonaCard so the user
                       can hover/click to see this rat's epithet + 反差 chip
                       + catchphrases. Keeps the original color coding
                       (cat blue / dog red / neutral violet) inside. */}
                  <PersonaCard playerName={s.playerName} personality={speaker?.personality}>
                    <span style={{
                      fontWeight: 700,
                      color: s.team === 'cat' ? '#4c9eff' : s.team === 'dog' ? '#ff4757' : '#a855f7',
                      borderBottom: '1px dashed rgba(255,215,0,0.4)',
                    }}>
                      {/* v6.155 — 真人席位玩家加 👤 前缀 */}
                      {speaker?.controller === 'human' ? '👤 ' : ''}{s.playerName}
                    </span>
                  </PersonaCard>
                  {pLabel && (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 2,
                      fontSize: 9, marginLeft: 4, padding: '1px 4px', borderRadius: 3,
                      background: `${pLabel.color}15`, color: pLabel.color,
                      border: `1px solid ${pLabel.color}30`,
                    }}>
                      <Icon src={pLabel.icon} emoji={pLabel.emoji} size={10} />
                      {pLabel.label}
                    </span>
                  )}
                  <span style={{ color: 'rgba(255,255,255,0.4)' }}>: </span>
                  {/* v6.26 P1 — gold ✨ chip when this speech was the
                      one that quoted a psy-war leak. Detection happens
                      on the server (substring match against leakedHints)
                      and arrives via game:leak_quoted → quotedLeaks Map.
                      Tooltip exposes which leak got referenced. */}
                  {(() => {
                    const matchedQuote = Array.from(quotedLeaks.entries()).find(
                      ([, info]) => info.speechText === s.text,
                    );
                    if (!matchedQuote) return null;
                    return (
                      <span
                        title={`引用了: "${matchedQuote[0].slice(0, 40)}"`}
                        style={{
                          display: 'inline-block', marginRight: 6,
                          padding: '0 6px', borderRadius: 4,
                          background: 'rgba(255,215,0,0.25)',
                          fontSize: 9, fontWeight: 900, letterSpacing: '0.06em',
                          color: '#FFD700', verticalAlign: 'middle',
                          boxShadow: '0 0 8px rgba(255,215,0,0.4)',
                        }}
                      >✨ 引用前同事爆料</span>
                    );
                  })()}
                  {s.text}
                  {/* v6.8 P4.1 — evidence chips: who this speaker is citing
                       from earlier in the round. Click jumps to the cited
                       speech (scrolls into view + golden flash). */}
                  {s.evidence && s.evidence.length > 0 && (
                    <div style={{
                      marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4,
                      paddingLeft: 8, borderLeft: '2px solid rgba(255,215,0,0.18)',
                    }}>
                      {s.evidence.map((ev, j) => (
                        <button
                          key={j}
                          type="button"
                          title={`${ev.refToPlayerName}: ${ev.refToTextSnippet}`}
                          onClick={() => {
                            // Find the cited row in the same scroll list and
                            // flash-highlight it for ~1.5s. Uses data-speech-id
                            // selector below.
                            const el = document.querySelector(
                              `[data-speech-player="${ev.refToPlayerId}"]`,
                            ) as HTMLElement | null;
                            if (el) {
                              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              el.style.transition = 'background 0.25s ease-out';
                              el.style.background = 'rgba(255,215,0,0.12)';
                              setTimeout(() => { el.style.background = ''; }, 1500);
                            }
                          }}
                          style={{
                            fontSize: 9.5, padding: '1px 6px', borderRadius: 999,
                            background: ev.kind === 'at_tag'
                              ? 'rgba(255,215,0,0.16)' : 'rgba(124,58,237,0.16)',
                            color: ev.kind === 'at_tag' ? '#FFD700' : '#B086FF',
                            border: `1px solid ${ev.kind === 'at_tag' ? 'rgba(255,215,0,0.45)' : 'rgba(124,58,237,0.45)'}`,
                            cursor: 'pointer', fontWeight: 700,
                            letterSpacing: '0.02em',
                          }}
                        >
                          ↳ 引用 {ev.refToPlayerName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {!preview && speechHistory.length === 0 && (
              <div style={{ fontSize: 12, color: '#aeb5ce' }}>{phase === 'discussion' ? '正在准备发言…' : '等待全员大会…'}</div>
            )}
          </div>

          {/* Dead players observer panel */}
          {deadPlayers.length > 0 && (
            <div style={{
              borderTop: '1px solid rgba(110,231,183,0.1)',
              padding: '8px 12px', maxHeight: 140, overflowY: 'auto',
            }}>
              <div style={{
                fontSize: 11, color: 'rgba(110,231,183,0.5)', marginBottom: 6,
                fontWeight: 700, letterSpacing: '0.1em',
                display: 'flex', alignItems: 'center', gap: 4,
              }}>
                <Icon src={glyphIcons.ghostSpeech} emoji="👻" size={12} /> 离职旁观席
              </div>
              {deadPlayers.map((p) => {
                const pLabel = p.personality ? PERSONALITY_LABELS[p.personality] : null;
                return (
                <div key={p.id} style={{
                  fontSize: 11, padding: '3px 0',
                  display: 'flex', alignItems: 'center', gap: 6,
                  color: 'rgba(255,255,255,0.4)',
                  flexWrap: 'wrap',
                }}>
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: p.ghostVoteUsed ? 'rgba(255,255,255,0.15)' : '#6ee7b7',
                    boxShadow: p.ghostVoteUsed ? 'none' : '0 0 6px rgba(110,231,183,0.5)',
                    flexShrink: 0,
                  }} />
                  {/* v6.155 — 真人席位加 👤 前缀 */}
                  <span style={{ fontWeight: 600 }}>{p.controller === 'human' ? '👤 ' : ''}{p.name}</span>
                  {pLabel && (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center',
                      padding: '1px 4px', borderRadius: 3,
                      background: `${pLabel.color}15`, color: pLabel.color,
                      border: `1px solid ${pLabel.color}30`,
                    }}>
                      <Icon src={pLabel.icon} emoji={pLabel.emoji} size={10} />
                    </span>
                  )}
                  <span style={{
                    fontSize: 10, padding: '1px 5px', borderRadius: 4,
                    background: p.ghostVoteUsed
                      ? 'rgba(255,255,255,0.05)'
                      : 'rgba(110,231,183,0.1)',
                    color: p.ghostVoteUsed
                      ? 'rgba(255,255,255,0.25)'
                      : 'rgba(110,231,183,0.7)',
                    border: `1px solid ${p.ghostVoteUsed ? 'rgba(255,255,255,0.05)' : 'rgba(110,231,183,0.2)'}`,
                  }}>
                    {p.ghostVoteUsed ? '仲裁已用' : '仲裁票 ×1'}
                  </span>
                  {/* v6.66 — 牌局机制反哺主对局:替这只被裁的鼠去闯关牌局谈赔偿 */}
                  <button
                    onClick={() => navigate(`/fired/battle?for=${encodeURIComponent(p.name)}`)}
                    title={`替 ${p.name} 去跟 HR 谈赔偿(闯关牌局)`}
                    style={{
                      fontSize: 10, padding: '1px 6px', borderRadius: 4, cursor: 'pointer',
                      background: 'rgba(167,139,250,0.15)', color: 'rgba(196,181,253,0.95)',
                      border: '1px solid rgba(167,139,250,0.4)',
                    }}>
                    ⚔️ 谈赔偿
                  </button>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* v6.110 — 「内部邮件」背景调查浮卡:顶部居中弹 4.5s,琥珀信封风 */}
      <AnimatePresence>
        {clueCard && (
          <motion.div key={clueCard.id}
            initial={{ opacity: 0, y: -24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            onClick={() => setClueCard(null)}
            style={{
              position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)',
              zIndex: 85, cursor: 'pointer', padding: '10px 18px', borderRadius: 12,
              background: 'rgba(30,22,8,0.94)', backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,184,76,0.55)',
              boxShadow: '0 0 30px rgba(255,184,76,0.3), 0 12px 40px rgba(0,0,0,0.5)',
              maxWidth: 'min(480px, 92vw)', textAlign: 'center',
            }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.24em', color: 'rgba(255,184,76,0.8)', textTransform: 'uppercase', marginBottom: 3 }}>
              🔍 内部邮件 · 背景调查
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>
              {clueCard.targetName} 更像<span style={{ color: '#ffb84c' }}>{clueCard.label}</span>的人
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 2 }}>小道消息 · 别全信 · 点击关闭</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── v6.128 · Phase C 真人嘉宾席(底部居中,PhaseHint 上方)────────── */}
      <div className="oz-guest" style={{ position: 'fixed', bottom: 64, left: '50%', transform: 'translateX(-50%)', zIndex: 72,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        {myRole ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999,
            background: 'rgba(13,14,22,0.94)', border: '1px solid rgba(127,212,255,0.45)',
            backdropFilter: 'blur(12px)', boxShadow: '0 0 20px rgba(127,212,255,0.2)' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#7fd4ff', whiteSpace: 'nowrap' }}>
              {HUMAN_ROLES.find((r) => r.id === myRole)?.emoji} {HUMAN_ROLES.find((r) => r.id === myRole)?.label}
            </span>
            <input
              value={guestInput}
              onChange={(e) => setGuestInput(e.target.value.slice(0, 120))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && guestInput.trim()) {
                  socket.emit('game:human_speech', { text: guestInput.trim() });
                  setGuestInput('');
                }
              }}
              placeholder="场边发言,AI 真的听得到…"
              style={{ width: 'min(40vw, 260px)', padding: '5px 8px', borderRadius: 8, fontSize: 12,
                background: 'rgba(255,255,255,0.06)', color: '#fff',
                border: '1px solid rgba(255,255,255,0.12)', outline: 'none' }}
            />
            {/* v6.151 — 语音输入按钮,追加识别结果到输入框 */}
            <MicButton
              value={guestInput}
              onChange={(v) => setGuestInput(v.slice(0, 120))}
              maxLen={120}
              onMessage={(msg) => pushEvent('system', `🎙 ${msg}`)}
            />
            <button
              onClick={() => { if (guestInput.trim()) { socket.emit('game:human_speech', { text: guestInput.trim() }); setGuestInput(''); } }}
              style={{ padding: '5px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 800,
                color: '#0a0a1e', background: '#7fd4ff', border: 'none' }}>发言</button>
            <button
              onClick={() => { socket.emit('game:release_role'); setMyRole(null); }}
              title="退下嘉宾席(保留旁观)"
              style={{ padding: '5px 8px', borderRadius: 8, cursor: 'pointer', fontSize: 11,
                color: 'rgba(255,255,255,0.55)', background: 'none', border: '1px solid rgba(255,255,255,0.14)' }}>退下</button>
          </div>
        ) : guestOpen ? (
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(13,14,22,0.94)',
            border: '1px solid rgba(127,212,255,0.35)', backdropFilter: 'blur(12px)',
            display: 'flex', flexDirection: 'column', gap: 5, width: 'min(320px, 90vw)' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', color: 'rgba(127,212,255,0.75)', textTransform: 'uppercase' }}>
              🎤 上桌当嘉宾 · 发言真进 AI 耳朵
            </div>
            {HUMAN_ROLES.map((r) => (
              <button key={r.id} disabled={!!roleTaken[r.id]}
                onClick={() => socket.emit('game:claim_role', { roleId: r.id })}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 8,
                  cursor: roleTaken[r.id] ? 'not-allowed' : 'pointer', textAlign: 'left',
                  opacity: roleTaken[r.id] ? 0.4 : 1, color: '#fff',
                  background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(127,212,255,0.25)' }}>
                <span style={{ fontSize: 16 }}>{r.emoji}</span>
                <span style={{ flex: 1 }}>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>{r.label}</span>
                  <span style={{ display: 'block', fontSize: 10, opacity: 0.55 }}>{roleTaken[r.id] ? '已被占' : r.desc}</span>
                </span>
              </button>
            ))}
            <button onClick={() => setGuestOpen(false)}
              style={{ padding: '4px 0', borderRadius: 8, cursor: 'pointer', fontSize: 11,
                color: 'rgba(255,255,255,0.55)', background: 'none', border: '1px solid rgba(255,255,255,0.12)' }}>收起</button>
          </div>
        ) : (
          <button onClick={() => setGuestOpen(true)}
            style={{ padding: '6px 14px', borderRadius: 999, cursor: 'pointer', fontSize: 12, fontWeight: 800,
              color: '#7fd4ff', background: 'rgba(13,14,22,0.92)', border: '1px solid rgba(127,212,255,0.4)',
              backdropFilter: 'blur(12px)', boxShadow: '0 6px 20px rgba(0,0,0,0.35)' }}>
            🎤 上桌当嘉宾
          </button>
        )}
      </div>

      {/* ── v6.155 · 真人席位面板(底部居中,嘉宾席右侧,PhaseHint 上方)──── */}
      {/* 沉浸局不做席位 UI(Phase C MVP 范围外) */}
      <div className="oz-claim" style={{ position: 'fixed', bottom: 64, right: 16, zIndex: 72,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>

        {/* ── 席位倒计时提示:seat_timeout 后短暂显示 ── */}
        {seatTimeoutMsg && (
          <div style={{ padding: '5px 10px', borderRadius: 8, fontSize: 11, fontWeight: 700,
            background: 'rgba(255,165,0,0.18)', border: '1px solid rgba(255,165,0,0.5)',
            color: '#ffb84c', backdropFilter: 'blur(8px)' }}
            onClick={() => dispatchSeatPrompt({ type: 'dismiss_timeout' })}>
            {seatTimeoutMsg} · 点击关闭
          </div>
        )}

        {/* ── 投票提示框 ── */}
        {seatVotePrompt && !seatVotePrompt.submitted && (
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(13,14,22,0.96)',
            border: '1px solid rgba(251,191,36,0.5)', backdropFilter: 'blur(12px)',
            boxShadow: '0 0 20px rgba(251,191,36,0.15)', width: 'min(280px, 88vw)' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', color: 'rgba(251,191,36,0.8)', textTransform: 'uppercase', marginBottom: 6 }}>
              🗳️ 投票 · 第 {seatVotePrompt.round} 轮
            </div>
            {/* v6.155 — 倒计时条(v6.fix: 用实际超时时长作分母) */}
            <SeatCountdownBar expiresAt={seatVotePrompt.expiresAt} timeoutMs={seatVotePrompt.timeoutMs} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
              {seatVotePrompt.candidates.map((cId) => {
                const p = players.find((x) => x.id === cId);
                return (
                  <button key={cId}
                    onClick={() => { socket.emit('game:seat_vote', { targetId: cId }); }}
                    style={{ padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
                      background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)',
                      color: '#fff', fontSize: 12, textAlign: 'left' }}>
                    {p?.controller === 'human' ? '👤 ' : ''}{p?.name ?? cId}
                  </button>
                );
              })}
              {/* 弃票(如服务端 allowSkip)*/}
              <button
                onClick={() => { socket.emit('game:seat_vote', { targetId: 'skip' }); }}
                style={{ padding: '5px 8px', borderRadius: 8, cursor: 'pointer',
                  background: 'none', border: '1px solid rgba(255,255,255,0.14)',
                  color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>
                弃票(不投)
              </button>
            </div>
          </div>
        )}
        {seatVotePrompt?.submitted && (
          <div style={{ padding: '6px 12px', borderRadius: 8, fontSize: 11, fontWeight: 700,
            background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)',
            color: '#22c55e' }}>✅ 已投票</div>
        )}

        {/* ── 发言提示框 ── */}
        {seatSpeechPrompt && !seatSpeechPrompt.submitted && (
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(13,14,22,0.96)',
            border: '1px solid rgba(127,212,255,0.5)', backdropFilter: 'blur(12px)',
            boxShadow: '0 0 20px rgba(127,212,255,0.15)', width: 'min(320px, 90vw)' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', color: 'rgba(127,212,255,0.8)', textTransform: 'uppercase', marginBottom: 6 }}>
              💬 发言 · 第 {seatSpeechPrompt.round} 轮
            </div>
            <SeatCountdownBar expiresAt={seatSpeechPrompt.expiresAt} timeoutMs={seatSpeechPrompt.timeoutMs} />
            <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
              <input
                value={seatSpeechInput}
                onChange={(e) => setSeatSpeechInput(e.target.value.slice(0, 150))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && seatSpeechInput.trim()) {
                    socket.emit('game:seat_speech', { text: seatSpeechInput.trim() });
                  }
                }}
                placeholder="以鼠人身份发言…(最多 150 字)"
                style={{ flex: 1, padding: '5px 8px', borderRadius: 8, fontSize: 12,
                  background: 'rgba(255,255,255,0.06)', color: '#fff',
                  border: '1px solid rgba(127,212,255,0.2)', outline: 'none' }}
              />
              {/* v6.155 — 席位发言也接麦克风 */}
              <MicButton
                value={seatSpeechInput}
                onChange={(v) => setSeatSpeechInput(v.slice(0, 150))}
                maxLen={150}
                onMessage={(msg) => pushEvent('system', `🎙 ${msg}`)}
              />
              <button
                onClick={() => { if (seatSpeechInput.trim()) { socket.emit('game:seat_speech', { text: seatSpeechInput.trim() }); } }}
                style={{ padding: '5px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 800,
                  color: '#0a0a1e', background: '#7fd4ff', border: 'none', flexShrink: 0 }}>发言</button>
            </div>
          </div>
        )}
        {seatSpeechPrompt?.submitted && (
          <div style={{ padding: '6px 12px', borderRadius: 8, fontSize: 11, fontWeight: 700,
            background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)',
            color: '#22c55e' }}>✅ 已提交发言</div>
        )}

        {/* ── 我的席位身份卡(占座后显示) ── */}
        {mySeatInfo && (
          <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(13,14,22,0.94)',
            border: '1px solid rgba(127,212,255,0.4)', backdropFilter: 'blur(12px)',
            boxShadow: '0 0 16px rgba(127,212,255,0.1)', width: 'min(220px, 80vw)' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', color: 'rgba(127,212,255,0.75)', textTransform: 'uppercase', marginBottom: 4 }}>
              🪑 我的席位身份
            </div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', marginBottom: 2 }}>
              👤 {mySeatInfo.name}
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginBottom: 2 }}>
              {ROLE_LABELS[mySeatInfo.role] ?? mySeatInfo.role} · {mySeatInfo.team === 'cat' ? '🐱 猫阵营' : mySeatInfo.team === 'dog' ? '🐶 狗阵营' : mySeatInfo.team}
            </div>
            {mySeatInfo.teammates.length > 0 && (
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>
                同伴:{mySeatInfo.teammates.join('、')}
              </div>
            )}
            <button
              onClick={() => {
                socket.emit('game:release_seat');
                setMySeatPlayerId(null);
                setMySeatInfo(null);
                dispatchSeatPrompt({ type: 'clear' });
              }}
              style={{ marginTop: 6, width: '100%', padding: '4px 0', borderRadius: 6, cursor: 'pointer',
                fontSize: 11, color: 'rgba(255,255,255,0.55)', background: 'none',
                border: '1px solid rgba(255,255,255,0.14)' }}>
              退座(交给 AI)
            </button>
          </div>
        )}

        {/* ── 席位选择面板 ── */}
        {!mySeatPlayerId && !myRole && seatOpen && (
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(13,14,22,0.96)',
            border: '1px solid rgba(127,212,255,0.35)', backdropFilter: 'blur(12px)',
            display: 'flex', flexDirection: 'column', gap: 5, width: 'min(300px, 88vw)' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', color: 'rgba(127,212,255,0.75)', textTransform: 'uppercase' }}>
              🪑 占座当鼠人
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginBottom: 2 }}>
              讨论时系统提示发言,投票时亲手投,超时 AI 代打
            </div>
            {/* 存活玩家列表(已占置灰) */}
            {alivePlayers.map((p) => {
              const taken = !!seatTaken[p.id];
              const isMine = p.id === mySeatPlayerId;
              return (
                <button key={p.id}
                  disabled={taken || isMine}
                  onClick={() => !taken && socket.emit('game:claim_seat', { playerId: p.id })}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8,
                    cursor: (taken || isMine) ? 'not-allowed' : 'pointer', textAlign: 'left',
                    opacity: (taken || isMine) ? 0.4 : 1, color: '#fff',
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(127,212,255,0.22)' }}>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>
                    {taken ? '🔒' : '🪑'} {p.name}
                  </span>
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginLeft: 'auto' }}>
                    {taken ? '已占' : ''}
                  </span>
                </button>
              );
            })}
            {alivePlayers.length === 0 && (
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>游戏尚未开始或所有人均已离职</div>
            )}
            {/* 剩余可占数 */}
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', textAlign: 'center' }}>
              剩余可占:{Math.max(0, Math.min(3, Math.floor(players.length / 3)) - Object.keys(seatTaken).length)} 席
            </div>
            <button onClick={() => setSeatOpen(false)}
              style={{ padding: '4px 0', borderRadius: 8, cursor: 'pointer', fontSize: 11,
                color: 'rgba(255,255,255,0.55)', background: 'none', border: '1px solid rgba(255,255,255,0.12)' }}>收起</button>
          </div>
        )}

        {/* ── 占座入口按钮(未占座且未当嘉宾时显示) ── */}
        {!mySeatPlayerId && !myRole && !seatOpen && (
          <button onClick={() => setSeatOpen(true)}
            style={{ padding: '6px 14px', borderRadius: 999, cursor: 'pointer', fontSize: 12, fontWeight: 800,
              color: '#a78bfa', background: 'rgba(13,14,22,0.92)', border: '1px solid rgba(167,139,250,0.4)',
              backdropFilter: 'blur(12px)', boxShadow: '0 6px 20px rgba(0,0,0,0.35)' }}>
            🪑 占座当鼠人
          </button>
        )}
      </div>

      {/* Floating phase-hint banner — auto-dismisses, informational only */}
      <PhaseHint phase={phase} />

      {/* Role reference panel — opens on demand */}
      <RoleLegend />

      {/* v6.74 — 观众下注盘(原 PredictionBar 升级:筹码 + 赔率 + 派彩) */}
      {gameId && (
        <BettingBar
          gameId={gameId}
          phase={phase}
          round={round}
          players={players}
          lastEliminated={lastVoteEliminated}
          voteResultTick={voteResultTick}
          onIntervene={(itemId, targetId) => socket.emit('game:intervene', { itemId, targetId })}
          mode={isDual ? 'dual' : 'single'}
          companyMarket={market}
          gameWinner={companyWinner}
          // v6.93 — 鬼魂票热度驱动赔率 / 断线禁押 / 干预回执退筹码
          ghostVotes={ghostVotes}
          connected={connected}
          interveneAck={interveneAck}
          // v6.96(审计 G)— 讨论期「在演」存疑本地热度,叠加进回合盘赔率
          extraHeat={suspicion}
        />
      )}

      {/* v6.75 — 🕸️ 跨局恩怨录入口(右下角);v6.111 恩怨触发时点红引导 */}
      <RelationNetworkButton pulse={grudgePulse} onOpened={() => setGrudgePulse(false)} />

      {/* Dramatic elimination moment — fullscreen 3s overlay */}
      {/* A late free-roam dismissal must yield to the speaker immediately.
          Unmounting also cancels the delayed new-hire overlay. */}
      {phase !== 'discussion' && (
        <EliminationReveal latest={lastElim} activeNames={players.map((p) => p.name)} />
      )}

      {/* v0.5.1-A: kill flash hits ~250ms before EliminationReveal — strictly
          a `kill` event triggers the red overlay; vote ejections route to
          the vote-eject animation in the EliminationReveal layer instead. */}
      <KillFlashOverlay triggerId={lastElim?.type === 'kill' ? lastElim.id : 0} />

      {/* v0.5.1-B: vote-eject orbit + bottom banner. Fires only on vote
          eliminations (kill events route to KillFlashOverlay above). */}
      <VoteEjectAnimation
        triggerId={lastElim?.type === 'vote' ? lastElim.id : 0}
        playerName={lastElim?.type === 'vote' ? lastElim.playerName : undefined}
      />

      {/* v0.5.1-C: meeting alert — fires whenever phase flips to 'meeting'. */}
      <EmergencyMeetingTransition phase={phase} />

      {/* v6.8 P2: phase transition stinger (0.62s wipe + EVENT pill + SFX)
           for non-meeting / non-vote_result phases. The meeting cinematic
           and EliminationReveal already own their phases, so this layer
           covers role_reveal / free_roam / discussion / voting / game_over. */}
      <PhaseTransitionOverlay />

      {/* End-of-game recap — appears on phase === 'game_over' with a winner */}
      <HighlightReel />

      {/* v6.93 — 进局首屏骨架:lobby 阶段 + 还没收到任何玩家(首个 game:state 落地前
          1-3s)盖一层「鼠人打卡入职中」,告别黑屏空地图的第一印象。state 一到自动淡出。 */}
      <AnimatePresence>
        {phase === 'lobby' && players.length === 0 && (
          <motion.div key="lobby-wait"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{
              position: 'absolute', inset: 0, zIndex: 40,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18,
              background: 'rgba(5,5,16,0.92)', backdropFilter: 'blur(6px)',
            }}>
            <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ fontSize: 56 }}>🐭</motion.div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.78)' }}>鼠人们正在打卡入职…</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[0, 1, 2].map((i) => (
                <motion.span key={i} animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                  style={{ width: 8, height: 8, borderRadius: 999, background: '#4c9eff' }} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * v6.155 — 席位操作倒计时进度条。
 * 纯展示:读 expiresAt 与 Date.now() 的差值,每秒刷新。
 */
// v6.fix — timeoutMs 作为分母,保证发言(45s)和投票(30s)倒计时条均从 100% 开始
function SeatCountdownBar({ expiresAt, timeoutMs }: { expiresAt: number; timeoutMs: number }) {
  const [pct, setPct] = useState(() => {
    const remaining = expiresAt - Date.now();
    return Math.max(0, Math.min(100, (remaining / timeoutMs) * 100));
  });

  useEffect(() => {
    const id = setInterval(() => {
      const remaining = expiresAt - Date.now();
      const next = Math.max(0, Math.min(100, (remaining / timeoutMs) * 100));
      setPct(next);
      if (next <= 0) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [expiresAt, timeoutMs]);

  const isUrgent = pct < 25;
  return (
    <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
      <div style={{
        height: '100%', borderRadius: 999,
        width: `${pct}%`,
        background: isUrgent
          ? 'linear-gradient(90deg,#ff4757,#ff6b8a)'
          : 'linear-gradient(90deg,#7fd4ff,#4c9eff)',
        transition: 'width 0.5s linear, background 0.5s',
      }} />
    </div>
  );
}
