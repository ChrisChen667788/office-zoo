import {ScorecardButton} from '../components/share/ScorecardButton';
/**
 * Result — compact end-of-game screen.
 *
 * Mostly superseded by HighlightReel's in-game overlay, but the /result/:gameId
 * route is kept as a deep-linkable fallback (e.g. replay button, shared URL).
 * Styling matches the rest of the redesigned chrome so nobody hits it and
 * thinks they've landed on the old build.
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { findCharacter, groupReplayByRound, digestReplay, bondTier, type ReplayRecord, type ReplayPlayer, type RelationEdge, type BattleCardInput } from '@furball/shared';
// v6.145 — 回放深链页也能出双司战报卡(此前只有 HighlightReel 有)
import { copyCompanyBattleCard, downloadCompanyBattleCard } from '../utils/companyBattleCard';
import { useGameId, usePhase, usePlayers, useWinner, useRound, useGameActions } from '../stores/gameStore';
import { colors } from '../constants/design';
import { ROLE_LABELS } from '../constants/roles';
import Glyph from '../components/ui/Glyph';
import { lottie } from '../constants/lottie';
import LottieAsset from '../components/LottieAsset';
import PersonaCard from '../components/character/PersonaCard';

const TEAM_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  cat:     { label: '打工人阵营', emoji: '👨‍💻', color: colors.team.cat },
  dog:     { label: '资本家阵营', emoji: '👔', color: colors.team.dog },
  neutral: { label: '摸鱼阵营',  emoji: '😎', color: colors.team.neutral },
};

// v6.16 P2 — promoted to shared. Note: Result used `#ff3355` for
// contrarian, all other files use `#FF4444`. Shared dict picks the
// majority value; the slight magenta tilt in Result intentionally
// dropped for brand consistency.
import { PERSONALITY_LABELS_LITE as PERSONALITY_LABELS } from '../constants/personalityLabels';
import AiGeneratedBadge from '../components/ui/AiGeneratedBadge';

type WinLabel = {
  title: string;
  subtitle: string;
  emoji: string;
  accent: string;
  /** Optional Lottie to play above the emoji fallback; omit for neutral/loss screens. */
  lottie?: string;
  /** Show a confetti overlay — reserved for celebratory endings. */
  celebratory?: boolean;
};

const WIN_LABELS: Record<string, WinLabel> = {
  cat_win:     { title: '打工人阵营胜利', subtitle: '打工人守住了办公室。', emoji: '🎉', accent: colors.brand.neon,     lottie: lottie.trophy, celebratory: true },
  dog_win:     { title: '资本家阵营胜利', subtitle: '这场较量，资本家赢了。', emoji: '💀', accent: colors.semantic.danger },
  neutral_win: { title: '摸鱼阵营胜利',   subtitle: '摸鱼才是最终赢家',       emoji: '😎', accent: colors.team.neutral,  lottie: lottie.success, celebratory: true },
  none:        { title: '散伙饭',         subtitle: '本场没有胜方',     emoji: '🤷', accent: colors.semantic.warn },
  // v6.88 — 双公司回放(没有这两条,双司局回放会错标成「散伙饭」)。
  company_a_win: { title: '🅰 A 司笑到最后', subtitle: '抢下市场 / 防住内鬼,B 司搬空工位', emoji: '🅰', accent: '#4c9eff', lottie: lottie.trophy, celebratory: true },
  company_b_win: { title: '🅱 B 司笑到最后', subtitle: '抢下市场 / 防住内鬼,A 司搬空工位', emoji: '🅱', accent: '#ff8a3d', lottie: lottie.trophy, celebratory: true },
};

const DUAL_REASON_CN: Record<string, string> = {
  monopoly: '市场垄断', wipeout: '对家团灭', insiders_down: '双内鬼皆裁 · 比市占', round_cap: '回合耗尽 · 市占定胜',
};

// v6.54 — timeline event-type → icon for the 🎬 replay log.
// v6.147 — 补 v6.83+ 引入的新事件类型(干预/挖角/抹黑/恩怨/真人发言/双司开局),
// 回放时间线不再对新时代事件显示缺省样式。
const EVENT_ICON: Record<string, string> = {
  kill: '🔪', vote_out: '🗳️', vote_skip: '🤷', protect: '🛡️',
  intercept: '⚖️', role_action: '🔍', body_found: '🚨',
  ghost_vote: '👻', game_over: '🏆', leak_acked: '📣',
  intervene: '🛒', defection: '📨', poach_failed: '🙅', smear: '📰',
  grudge_vote: '🗡️', human_speech: '🎤', dual_start: '⚔️',
};

export default function Result() {
  const { gameId } = useParams();
  return <ReplayView key={gameId} gameId={gameId ?? ''} />;
}

function ReplayView({gameId}: {gameId: string}) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const liveId = useGameId();
  const phase = usePhase();
  const [state, setState] = useState<'pending'|'missing'|'failed'|'ready'>('pending');
  const [attempt, retry] = useState(0);
  const [copyFailed, setCopyFailed] = useState(false);
  const livePlayers = usePlayers();
  const liveWinner = useWinner();
  const liveRound = useRound();
  const { reset } = useGameActions();

  // v6.54 — load the persisted replay so /result/:gameId works on deep-link /
  // refresh (the live store is empty then) AND so we can show the full event
  // timeline the store never kept. The live store is the instant fallback.
  const [replay, setReplay] = useState<ReplayRecord | null>(null);
  const [copied, setCopied] = useState(false);
  // v6.145 — 双司战报卡状态('idle'|'busy'|'done'|'error')
  const [battleMsg, setBattleMsg] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [relEdges, setRelEdges] = useState<RelationEdge[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    let active = true;
    fetch(`/api/replay/${encodeURIComponent(gameId)}`, {signal: controller.signal})
      .then(async r => {
        if (!active) return;
        if (r.status === 404) return setState('missing');
        if (!r.ok) throw new Error('replay');
        const rec: ReplayRecord = await r.json();
        if (!active) return;
        if (rec.gameId !== gameId || !Array.isArray(rec.players) || !rec.players.length ||
            !Array.isArray(rec.timeline) || !Object.hasOwn(WIN_LABELS, rec.winner)) throw new Error('invalid replay');
        setReplay(rec);
        setState('ready');
      })
      .catch(() => { if (active) setState('failed'); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [gameId, attempt]);

  // v6.75 ② — 本局恩怨录:拉跨局关系网,赛后只亮「在场这几只」之间的恩怨。
  useEffect(() => {
    let on = true;
    fetch('/api/relations?minAbs=25')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('relations'))))
      .then((d) => { if (on) setRelEdges(Array.isArray(d?.edges) ? d.edges : []); })
      .catch(() => { /* 关系网锦上添花,拉不到就不显示 */ });
    return () => { on = false; };
  }, []);

  const hasLiveResult = liveId === gameId && phase === 'game_over' && livePlayers.length > 0;
  if (!replay && !hasLiveResult) return <main className="oz-lost">
    <h1 role="status">{state === 'pending' ? '正在读取回放…' : state === 'missing' ? '找不到这场回放' : '暂时无法读取回放'}</h1>
    <p>{state === 'pending' ? '正在核对本场的发言和投票。' : state === 'missing' ? '回放可能还没保存，或链接已失效。' : '请检查网络连接，稍后再试。'}</p>
    <div className="oz-actions">
      {state !== 'pending' && <button className="oz-main" onClick={() => {setState('pending'); retry(n => n + 1);}}>重试</button>}
      <button className="oz-secondary" onClick={() => navigate('/')}>返回大厅</button>
    </div>
  </main>;

  const players: ReplayPlayer[] = replay?.players ?? (livePlayers as ReplayPlayer[]);
  const winner = replay?.winner ?? liveWinner;
  const round = replay?.rounds ?? liveRound;
  const timeline = replay?.timeline ?? [];
  // v6.168 — 回放带上 AI 发言(老回放没有,只按事件分组)
  const replaySpeeches = replay?.speeches ?? [];
  const rounds = groupReplayByRound(timeline, replaySpeeches);

  const shareReplay = async () => {
    if (!gameId) return;
    const url = `${window.location.origin}/result/${gameId}`;
    // v6.75 ② — 把本局头牌恩怨捎进分享文案(没有就只发链接)。
    const top = castGrudges[0];
    const grudge = top
      ? `「办公室恩怨录」${nameOfArch(top.holderId)}${bondTier(top.score).emoji}${nameOfArch(top.aboutId)}(${bondTier(top.score).label}) · `
      : '';
    const text = `${grudge}OFFICE ZOO 战绩回放 ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); setCopyFailed(true); }
  };

  const winInfo = WIN_LABELS[winner] || WIN_LABELS.none;
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.team === b.team) return a.isAlive === b.isAlive ? 0 : a.isAlive ? -1 : 1;
    const order = ['cat', 'dog', 'neutral'];
    return order.indexOf(a.team || '') - order.indexOf(b.team || '');
  });

  // 只保留「本局在场两只鼠之间」的恩怨边(API 已按 |score| 降序),取前 3 条上榜。
  const castArch = new Set(players.map((p) => p.personality).filter(Boolean) as string[]);
  const nameOfArch = (arch: string) => players.find((p) => p.personality === arch)?.name ?? arch;
  const castGrudges = relEdges
    .filter((e) => castArch.has(e.holderId) && castArch.has(e.aboutId))
    .slice(0, 3);

  return (
    <div className="oz-report relative min-h-screen flex flex-col items-center">
      {!reduce && winInfo.celebratory && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0 flex items-start justify-center overflow-hidden">
          <LottieAsset
            src={lottie.confetti}
            width="min(1200px, 140vw)"
            height="min(900px, 100vh)"
            loop={false}
            style={{ mixBlendMode: 'screen', opacity: 0.85 }}
          />
        </div>
      )}

      <motion.div
        initial={reduce ? false : { y: 8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 text-center mb-6"
      >
        <div className="oz-report-tag"><Glyph name="office"/> 对局回放 · 第 {round} 个工作日</div>
        <h1>{winInfo.title}</h1>
        <ScorecardButton replayId={gameId} data={{kind:'classic',winner:winner??'none',rounds:round,joined:players.length,retained:players.filter(p=>p.isAlive).length}}/>
        <p className="text-base mb-2" style={{color:'var(--copy)'}}>{players.length} 人入局 · {players.filter(p => p.isAlive).length} 人留任 · {players.filter(p => !p.isAlive).length} 人离职</p>
        {/* v6.88 — 双公司回放:终局市占率拔河条 + 缘由 + 跳槽次数 */}
        {replay?.mode === 'dual' && replay.market && (
          <div className="mx-auto mb-3 max-w-md">
            <div className="flex items-center gap-2 text-sm font-bold mb-1.5">
              <span style={{ color: '#4c9eff' }}>🅰 {replay.market.a}%</span>
              <div className="flex-1 h-3 rounded-full overflow-hidden flex" style={{ background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ width: `${replay.market.a + replay.market.b > 0 ? (replay.market.a / (replay.market.a + replay.market.b)) * 100 : 50}%`, background: '#4c9eff' }} />
                <div style={{ flex: 1, background: '#ff8a3d' }} />
              </div>
              <span style={{ color: '#ff8a3d' }}>🅱 {replay.market.b}%</span>
            </div>
            <p className="text-white/40 text-xs">
              🏆 {replay.dualReason ? DUAL_REASON_CN[replay.dualReason] ?? '' : ''}
              {(() => { const n = digestReplay(timeline).defections; return n > 0 ? ` · 🤝 ${n} 次跳槽` : ''; })()}
            </p>
          </div>
        )}

      </motion.div>

      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="oz-roster relative z-10 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl w-full mb-8"
      >
        {sortedPlayers.map((player, i) => {
          const teamInfo = TEAM_LABELS[player.team || 'neutral'] || TEAM_LABELS.neutral;
          return (
            <motion.div
              key={player.id}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.05 * i }}
              className="oz-person"
              style={{boxShadow: `inset 0 3px 0 ${teamInfo.color}`}}
            >
              <div className="oz-person-line">
                <span>{teamInfo.label.replace('阵营','')}</span>
                <span style={{color: player.isAlive ? '#85e0c2' : '#ffacb2'}}>{player.isAlive ? '在职' : '已离职'}</span>
              </div>
              {findCharacter(player.name) ? <PersonaCard asSheet playerName={player.name} personality={player.personality}>
                <span>{player.name}</span><Glyph name="right" size={16}/>
              </PersonaCard> : <div className="oz-person-trigger" style={{cursor:'default',color:'var(--ink)'}}>{player.name}</div>}
              <p>{player.role && Object.hasOwn(ROLE_LABELS,player.role) ? ROLE_LABELS[player.role] : '身份未记录'}
                {player.personality && PERSONALITY_LABELS[player.personality] && <> · {PERSONALITY_LABELS[player.personality].label}</>}
              </p>
            </motion.div>
          );
        })}
      </motion.div>

      {/* v6.75 ② — 本局恩怨录:跨局记仇/记恩,只亮在场两只之间的。 */}
      {castGrudges.length > 0 && (
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="relative z-10 w-full max-w-2xl mb-8"
        >
          <h2 className="text-white/70 text-sm font-bold tracking-wide mb-3 text-center">🕸️ 本局恩怨录 · 跨局记仇记恩</h2>
          <div className="space-y-2">
            {castGrudges.map((e, i) => {
              const t = bondTier(e.score);
              const foe = t.tone === 'foe' || t.tone === 'cold';
              return (
                <div key={i} className="flex items-center gap-2 text-[12px] rounded-lg px-3 py-2"
                  style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${foe ? 'rgba(239,68,68,0.22)' : 'rgba(34,197,94,0.22)'}` }}>
                  <span className="text-base flex-shrink-0">{t.emoji}</span>
                  <span className="flex-1 text-white/80">
                    <b className="text-white">{nameOfArch(e.holderId)}</b>
                    {foe ? ' 还记着 ' : ' 念着 '}
                    <b className="text-white">{nameOfArch(e.aboutId)}</b>
                    <span className="text-white/45"> 的{foe ? '仇' : '恩'}</span>
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ color: foe ? '#ef4444' : '#22c55e', background: foe ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)' }}>
                    {t.label} {e.score > 0 ? '+' : ''}{e.score}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-white/30 text-[10px] text-center mt-2">恩怨跨局累积 · 世仇下一局会被真的优先投票 🗡️</p>
        </motion.div>
      )}

      {/* v6.168 — 示例对局横幅:随仓库发布的真实对局,不调用模型 */}
      {replay?.sample && (
        <div
          className="relative z-10 w-full max-w-2xl mb-6 rounded-2xl px-4 py-3 text-[12px] leading-relaxed text-white/80"
          style={{ background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.35)' }}
          data-sample-banner
        >
          🎬 这是一局<strong>示例对局</strong>:开发者用真实模型跑出、已去掉真人输入的内容。发言均为 AI 生成,
          看这一局不调用任何模型、不需要 key。
          <button
            type="button"
            onClick={() => navigate('/')}
            className="ml-1 underline underline-offset-2 text-amber-200 hover:text-amber-100"
          >自己开一局 →</button>
        </div>
      )}

      {/* v6.54 — 🎬 full event-timeline replay (from the persisted record). */}
      {rounds.length > 0 && (
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="relative z-10 w-full max-w-2xl mb-8"
        >
          <h2 className="text-white/70 text-sm font-bold tracking-wide mb-3 text-center">
            📜 完整回放 · {timeline.length} 个事件{replaySpeeches.length > 0 && ` · ${replaySpeeches.length} 条发言`}
            {replaySpeeches.length > 0 && <AiGeneratedBadge className="ml-2" />}
          </h2>
          <div className="space-y-4">
            {rounds.map((g) => (
              <div key={g.round}>
                <div className="text-[11px] uppercase tracking-[0.2em] text-white/40 mb-1.5">
                  {g.round === 0 ? '赛前' : `第 ${g.round} 个工作日`}
                </div>
                <div className="space-y-1">
                  {g.events.map((e, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-[12px] text-white/75 rounded-lg px-3 py-1.5"
                      style={{ background: 'rgba(255,255,255,0.03)' }}
                    >
                      <span className="flex-shrink-0">{EVENT_ICON[e.type] ?? '▪️'}</span>
                      <span className="flex-1">{e.description}</span>
                    </div>
                  ))}
                  {g.speeches.map((sp, i) => (
                    <div
                      key={`s${i}`}
                      className="flex items-start gap-2 text-[12px] rounded-lg px-3 py-2"
                      style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.18)' }}
                      data-replay-speech
                    >
                      <span className="flex-shrink-0 font-bold text-white/85">{sp.byHuman ? '👤 ' : ''}{sp.playerName}</span>
                      {/* v6.169 — 真人占座的发言:托管版不保存原文,只留一条占位 */}
                      <span className={`flex-1 leading-relaxed ${sp.byHuman && !sp.text ? 'text-white/40 italic' : 'text-white/75'}`}>
                        {sp.byHuman && !sp.text ? '真人发言(原文不保存)' : sp.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {gameId && (
        <motion.button
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          onClick={shareReplay}
          whileTap={{ scale: 0.97 }}
          className="oz-secondary relative z-10 mb-3"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)' }}
        >
          <span role="status">{copied ? '回放链接已复制' : copyFailed ? '请手动复制地址栏链接' : '复制回放链接'}</span>
        </motion.button>
      )}

      {/* v6.145 — 双司回放深链页也能出「公司战报」卡(数据全在 replay record 里) */}
      {replay?.mode === 'dual' && replay.market
        && (replay.winner === 'company_a_win' || replay.winner === 'company_b_win') && (
        <motion.button
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          whileTap={{ scale: 0.97 }}
          disabled={battleMsg === 'busy'}
          onClick={async () => {
            setBattleMsg('busy');
            const input: BattleCardInput = {
              winner: replay.winner === 'company_a_win' ? 'a' : 'b',
              market: replay.market!,
              round: replay.rounds,
              dualReason: replay.dualReason,
              players: (replay.players ?? [])
                .filter((p): p is ReplayPlayer & { companyId: 'a' | 'b' } => p.companyId === 'a' || p.companyId === 'b')
                .map((p) => ({ companyId: p.companyId, name: p.name, isAlive: p.isAlive, roleLabel: p.role })),
              date: new Date().toISOString().slice(0, 10),
            };
            try {
              const copiedOk = await copyCompanyBattleCard(input);
              if (!copiedOk) await downloadCompanyBattleCard(input);
              setBattleMsg('done');
            } catch {
              try { await downloadCompanyBattleCard(input); setBattleMsg('done'); }
              catch { setBattleMsg('error'); }
            }
          }}
          className="relative z-10 mb-3 ml-2 px-5 py-2 rounded-xl text-xs font-semibold tracking-wide text-white/85"
          style={{ background: 'rgba(255,138,61,0.1)', border: '1px solid rgba(255,138,61,0.4)' }}
        >
          {battleMsg === 'busy' ? '生成中…' : battleMsg === 'done' ? '✅ 战报已出' : battleMsg === 'error' ? '失败,再试' : '🏢 公司战报'}
        </motion.button>
      )}

      <motion.button
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        onClick={() => { reset(); navigate('/'); }}
        whileHover={{ scale: 1.02, y: -1 }}
        whileTap={{ scale: 0.985 }}
        className="relative z-10 overflow-hidden px-8 py-3.5 rounded-2xl text-sm font-semibold tracking-wide text-white"
        style={{ background:'var(--warm)',color:'#21160e',borderRadius:12 }}
      >
        <span className="relative z-10">返回大厅</span>
      </motion.button>
    </div>
  );
}
