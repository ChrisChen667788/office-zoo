import {ReadingCard,rehearsal} from '../components/talkshow/ReadingCard';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSocket, useSocketEvent } from '../hooks/useSocket';
import RulesModal, { shouldAutoShowRules, markRulesSeen } from '../components/onboarding/RulesModal';
import SfxToggle from '../components/game/SfxToggle';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import DailyShareCardModal from '../components/DailyShareCardModal';
import type { DailyShareCardData } from '../utils/dailyShareCard';
import { prefetchAllCharacterStats, prefetchWeeklyLeaders } from '../components/character/PersonaCard';
import DailyRatSpotlight from '../components/character/DailyRatSpotlight';
import UgcHighlightsCarousel from '../components/character/UgcHighlightsCarousel';
import { primeAudio } from '../utils/audioUnlock';

import { useT, setLocale, LOCALE_OPTIONS, getLocale, type Locale, type DictKey } from '../utils/i18n';
import { getUserId } from '../utils/userId';
import { gameLocaleFromUiLocale } from '@furball/shared';

/** v1.4.0 — shape returned by /api/daily/me. Kept inline (small,
 *  no cross-package import) so we don't add another util module. */
interface DailyDrama {
  date: string;
  kind: 'fired' | 'talkshow' | 'pack' | 'pvp';
  targetId: string | null;
  targetTitle: string;
  targetEmoji: string;
  cta: { label: string; href: string };
  teaser: string;
  archetypeEmoji?: string;
  archetypeName?: string;
}
import { trackEvent } from '../utils/analytics';
import { FIRED_AUTOSTART_PATH } from '../utils/firedAutostart';
import { useFeatures, useRuntimeConfig } from '../utils/runtimeConfig';
import { openModelSetup, requireModel, localPresetMode } from '../utils/modelSetup';
import { useByok } from '../utils/byok';
import { findProvider } from '@furball/shared';
import { markModelBannerShowing, useModelStatus } from '../utils/modelStatus';
import ModelStatusBanner from '../components/ModelStatusBanner';

// v6.28 P4 — 9 added once ROLE_PRESETS[9] (v6.27 P1) landed. The
// 6→8→9→10 ladder gives users a "1-step-up from default" option;
// without it the previous 8→10 jump skipped the natural increment.
// v6.56 — 11/12 added so 内审专员(MEDIUM, 11+) + 销售冠军(ADVENTURER, 12)
// rosters can actually spawn (their night skills are wired server-side).
type Roster = { packId: string; name: string; npcs: unknown[] };
function validRoster(value: unknown): value is Roster {
  const p = value as Partial<Roster> | undefined;
  return typeof p?.packId === 'string' && /^[a-f0-9]{12}$/.test(p.packId)
    && typeof p.name === 'string' && Array.isArray(p.npcs) && p.npcs.length >= 6 && p.npcs.length <= 12;
}

const PLAYER_COUNTS = [6, 8, 9, 10, 11, 12] as const;
type GameMode = 'classic' | 'immersive' | 'fired' | 'talkshow' | 'dual';

const MODES = ['fired','classic','immersive','talkshow','dual'].map((key) => ({
  key: key as GameMode,
  titleKey: ('mode.'+key+'.title') as DictKey,
  taglineKey: ('mode.'+key+'.body') as DictKey,
}))

export default function Landing() {
  const navigate = useNavigate();
  const {search}=useLocation();
  const lite=new URLSearchParams(search).get('lite')==='1';
  const [setup, setSetup] = useState(false);
  const changeMode=()=>{
    const query = new URLSearchParams(search);
    if(lite) query.delete('lite'); else query.set('lite','1');
    navigate({pathname:'/',search:query.toString()},{replace:true});
  };
  // v1.2.0 — i18n. `t()` for translations, `locale` re-renders on toggle.
  const { t, locale } = useT();
  const features = useFeatures();
  // v6.167/168 — BYOK 状态 + 示例对局
  const byokCfg = useByok();
  const runtimeCfg = useRuntimeConfig();
  // 没有可用的模型(托管版没配 key,或本机 .env 也没配):首页给一局示例对局先看(v6.169.5 起本机也算)
  const needsKey = !byokCfg && (runtimeCfg?.llm.keyMode === 'byok' || runtimeCfg?.llm.serverKeyConfigured === false);
  // v6.169.5 — 模型状态(用于顶栏按钮样式与横幅)
  const presetOnly = localPresetMode(runtimeCfg, !!byokCfg);
  // This hero already discloses preset mode. Avoid a second identical toast.
  useEffect(() => (presetOnly ? markModelBannerShowing() : undefined), [presetOnly]);
  const [preferences, setPreferences] = useState(false);
  const modelStatus = useModelStatus();
  const modelLabel = {unconfigured:'未配置',unchecked:'待检测',pass:'检测通过',warn:'部分可用',fail:'检测失败',server:'服务器配置'}[modelStatus];
  const [sampleId, setSampleId] = useState<string | null>(null);
  useEffect(() => {
    if (lite || !needsKey || sampleId) return;
    fetch('/api/replay/samples').then((r) => (r.ok ? r.json() : null))
      .then((j: { samples?: Array<{ gameId: string }> } | null) => setSampleId(j?.samples?.[0]?.gameId ?? null))
      .catch(() => {});
  }, [needsKey, sampleId,lite]);

  // v1.4.0 — daily drama. Server returns personalized "today's drama"
  // when the user has a quiz profile; null otherwise (we keep the legacy
  // "你是哪种打工人?" hero CTA in that case).
  const [daily, setDaily] = useState<DailyDrama | null>(null);
  useEffect(() => {
    if(lite) return;
    fetch('/api/daily/me', { headers: { 'X-User-Id': getUserId() } })
      .then((r) => r.ok ? r.json() : null)
      .then((d: { drama: DailyDrama | null } | null) => {
        if (d?.drama) setDaily(d.drama);
      })
      .catch(() => { /* anonymous — keep legacy CTA */ });
    // v6.13 — warm PersonaCard cache so any rat hover anywhere in the
    // app (Classic chat / Result / Profile / B2bEmbed) is instant.
    // Fire-and-forget; failures silently fall back to per-hover fetch.
    prefetchAllCharacterStats();
    // v6.18 P2 — also warm the weekly-dominant cache so the small "本周
    // dominant" chip in PersonaCard header reads sync (no fetch latency).
    prefetchWeeklyLeaders();
  }, [lite]);

  // v1.5.0 — share-card modal. Daily card's 📤 button toggles this with
  // a preview-mode payload (no result block — Landing doesn't know
  // whether the user has played today; that's FiredResult's job).
  // v3.3.1 — share card now pulls the user's nextMilestone (if any)
  // so the bottom strip surfaces "下一站 · 反卷青年 · 再玩 1 局攒局"
  // as a viral hook ("challenge me to evolve").
  const [shareOpen, setShareOpen] = useState(false);
  const [shareData, setShareData] = useState<DailyShareCardData | null>(null);
  const openShareForDaily = useCallback(async (d: DailyDrama) => {
    // Best-effort milestone fetch — anonymous users / network errors
    // just get a milestone-less card (still useful).
    let milestone: DailyShareCardData['milestone'] | undefined;
    try {
      const r = await fetch('/api/quiz/evolution/me', { headers: { 'X-User-Id': getUserId() } });
      if (r.ok) {
        const json = await r.json() as {
          evolution: {
            nextMilestone?: {
              archetypeEmoji: string;
              archetypeName: string;
              estimatedPlays: number;
              suggestedActivity: string;
            };
          } | null;
        };
        const m = json.evolution?.nextMilestone;
        if (m) {
          milestone = {
            archetypeLabel: `${m.archetypeEmoji} ${m.archetypeName}`,
            estimatedPlays: m.estimatedPlays,
            suggestedActivity: m.suggestedActivity,
          };
        }
      }
    } catch { /* silent — milestone is a nice-to-have */ }

    setShareData({
      date: d.date,
      kind: d.kind,
      targetTitle: d.targetTitle,
      targetEmoji: d.targetEmoji,
      teaser: d.teaser,
      archetype: d.archetypeName && d.archetypeEmoji
        ? { emoji: d.archetypeEmoji, name: d.archetypeName }
        : undefined,
      milestone,
      // No result on Landing — purely a teaser-mode share.
    });
    setShareOpen(true);
  }, []);
  // v6.169 — 默认选中裁了么(与第一张卡一致)
  const [mode, setMode] = useState<GameMode>('fired');
  const [testimony, setTestimony] = useState(false);
  const [audienceTopics, setAudienceTopics] = useState(false);
  const [playerCount, setPlayerCount] = useState<number>(8);
  const [isCreating, setIsCreating] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  // v6.96(审计 K)— 首屏次级入口(占卜/周报/挑战)默认收进「更多玩法」折叠,
  // 给模式卡让出首屏注意力,减少 hero 区可点元素堆叠。
  const [moreOpen, setMoreOpen] = useState(false);
  // v6.37 P4 — chosen 公司主题包 id (null = default AI_NAMES roster).
  // A delayed personal list must not replace a roster loaded from a shared link.
  const [companyPackId, setCompanyPackId] = useState<string | null>(null);
  const [companyPacks, setCompanyPacks] = useState<Roster[] | null>(null);
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [mineFailed, setMineFailed] = useState(false);
  const [mineRetry, setMineRetry] = useState(0);
  const [sharedFailed, setSharedFailed] = useState(false);
  const [sharedRetry, setSharedRetry] = useState(0);
  useEffect(() => {
    if (lite && !setup) return;
    const ctrl = new AbortController();
    fetch('/api/company-pack/mine', { signal: ctrl.signal, headers: { 'X-User-Id': getUserId() } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(({ packs }) => {
        if (!Array.isArray(packs) || !packs.every(validRoster)) throw new Error();
        if (ctrl.signal.aborted) return;
        setCompanyPacks(prev => [...packs, ...(prev ?? []).filter(p => !packs.some(x => x.packId === p.packId))]);
        setOwnedIds(packs.map(p => p.packId));
        setMineFailed(false);
      })
      .catch(() => { if (!ctrl.signal.aborted) setMineFailed(true); });
    return () => ctrl.abort();
  }, [mineRetry, lite, lite && setup]);

  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get('pack');
    if (!shared || !/^[0-9a-f]{12}$/.test(shared)) return;
    const ctrl = new AbortController();
    setCompanyPackId(shared);
    setSetup(true);
    setMode('classic');
    setSharedFailed(false);
    fetch(`/api/company-pack/${shared}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(({ pack }) => {
        if (!validRoster(pack) || pack.packId !== shared) throw new Error();
        if (ctrl.signal.aborted) return;
        setCompanyPacks(prev => [...(prev ?? []).filter(x => x.packId !== shared), pack]);
        setPlayerCount(prev => prev > pack.npcs.length ? 6 : prev);
      })
      .catch(() => { if (!ctrl.signal.aborted) setSharedFailed(true); });
    return () => ctrl.abort();
  }, [sharedRetry]);
  const { socket, connected } = useSocket();
  // Track the mode the user most recently requested. Captured at click-time
  // so the game:created handler never races with subsequent setMode() calls
  // (previously: clicking "进入" on card A, then hovering card B, then receiving
  //  game:created would navigate to B's route — classic/immersive would mix).
  const pendingModeRef = useRef<GameMode | null>(null);
  const pendingTrial = useRef(false);

  // v6.167 — 建局被拒(例如托管版没配 key 回 need_key):解除「创建中」,否则按钮一直转圈。
  useSocketEvent<{ code?: string }>('game:error', () => {
    if(pendingModeRef.current) setError('对局创建失败，请检查模型设置和网络后重试。')
    setIsCreating(false);
    pendingModeRef.current = null;
  });

  useSocketEvent<{ gameId: string; textOnly?:boolean }>('game:created', ({ gameId,textOnly }) => {
    setIsCreating(false);
    // Landing creates classic + dual games here (immersive/fired/talkshow
    // short-circuit in handleStart). Honour whatever mode was requested at
    // click-time rather than reading current state — avoids route-mode desync.
    // v6.86 — 双公司局跑在 classic 棋盘上(对撞条 + GameMap 公司徽标都在那)。
    const requested = pendingModeRef.current;
    if (!requested) return;
    pendingModeRef.current = null;
    if (requested === 'immersive') {
      navigate(`/immersive/${gameId}`);
    } else {
      navigate(`/classic/${gameId}`+(lite && requested==='classic'?'?lite=1':''), { state: { textOnly:!!textOnly, presetGame: pendingTrial.current ? gameId : null } });
    }
  });

  // Unified entry point: pick a mode and fire its entry flow in one action.
  // Accepts optional `nextMode` so cards can directly start their own mode
  // without the legacy "select, then hit the big CTA" two-step. This also
  // primes the audio context via the user gesture so TTS can play later
  // without being blocked by Safari's autoplay policy.
  const handleStart = useCallback((nextMode?: GameMode, quickTable = false) => {
    if (isCreating || pendingModeRef.current) return;
    const target = nextMode ?? mode;
    // v6.167 — 托管版没配自己的模型 key:先弹设置(班味单口播放预置段子不需要模型,放行)。
    const localTable = presetOnly && (target === 'classic' || target === 'immersive' || target === 'dual');
    if (target !== 'talkshow' && !localTable && !requireModel(`landing:${target}`)) return;
    if (target !== mode) setMode(target);
    if(!lite || target!=='classic') primeAudio();            // unlock <audio> playback now, while we have a gesture
    if (target === 'fired')     { navigate('/fired'); return; }
    if (target === 'talkshow')  { navigate('/talkshow'); return; }
    if (target === 'immersive') { navigate('/immersive/new'); return; }
    pendingModeRef.current = target;
    pendingTrial.current = localTable;
    setTestimony(false);
    setAudienceTopics(false);
    setIsCreating(true);
    // v5.8.2 — userId enables per-spectator chunky-style memory in
    // BaseAgent. Server treats it as optional (back-compat).
    // v6.37 P4 — companyPackId only sent if the user picked one + the
    // pack has ≥ playerCount NPCs (server fail-opens but we may as well
    // not bother shipping invalid ids).
    const picked = companyPacks?.find((p) => p.packId === companyPackId);
    const packId = !quickTable && target === 'classic' && picked && picked.npcs.length >= playerCount ? picked.packId : undefined;
    // v6.38 P4 — remember the pack so BanweiIndexCard can tag this week's
    // snapshot, feeding the "你公司内部 Top" leaderboard filter.
    if (packId) {
      try { localStorage.setItem('office-arena.lastPackId', packId); } catch { /* ignore */ }
    }
    // v6.39 P4 — capture region/industry at game-start so even a
    // ?pack= 直接开局 session (where the user may never open Profile that
    // day) still tags the leaderboard correctly. Best-effort + async:
    // reads the quiz profile, maps to archetype tribe, caches to
    // localStorage. BanweiIndexCard reads these on its next POST.
    if(!lite) void (async () => {
      try {
        const r = await fetch('/api/quiz/me', { headers: { 'X-User-Id': getUserId() } });
        if (!r.ok) return;
        const j = await r.json();
        const { findArchetype } = await import('@furball/shared');
        const a = j?.profile ? findArchetype(j.profile.topArchetypes[0]) : null;
        if (a?.region && a.region !== 'generic') localStorage.setItem('office-arena.lastRegion', a.region);
        if (a?.industry && a.industry !== 'generic') localStorage.setItem('office-arena.lastIndustry', a.industry);
      } catch { /* tagging is best-effort */ }
    })();
    // v6.163 — 埋点:开局(模式 + 语言)。
    trackEvent('game_start', { mode: target, locale: gameLocaleFromUiLocale(getLocale()) });
    socket.emit('game:create', {
      // v6.86 — 双公司锁 4+4=8(server 也会强制),其余模式用用户选的人数。
      playerCount: target === 'dual' ? 8 : quickTable ? 6 : playerCount,
      ...(lite && target==='classic'?{textOnly:true}:{}),
      mode: target, userId: getUserId(),
      ...(packId ? { companyPackId: packId } : {}),
      ...(!quickTable && target === 'classic' && !packId && testimony ? { testimony: true } : {}),
      ...(!quickTable && target === 'classic' && !packId && audienceTopics ? { audienceTopics: true } : {}),
      // v6.156 — 透传 UI locale 到服务端,由 server 决定 AI 说话语言
      locale: gameLocaleFromUiLocale(getLocale()),
    });
  }, [isCreating, mode, playerCount, navigate, socket, companyPackId, companyPacks, presetOnly, audienceTopics, testimony,lite]);

  const [newVisitor, setNewVisitor] = useState(shouldAutoShowRules)
  const [error, setError] = useState('')
  const zh = locale === 'zh-CN'
  const tr = (cn:string,en:string,ja:string,ko:string) => ({'zh-CN':cn,'en-US':en,'ja-JP':ja,'ko-KR':ko})[locale]
  const info = {
    fired: '跟 HR 过招，谈妥离职补偿。',
    classic: lite?'对照六席发言，找出说谎的人。':'听同事发言，找出潜伏的资本家。',
    immersive: '戴上耳机，旁听一场办公室密谈。',
    talkshow: '把今天的窝火，留给台上的人。',
    dual: '两家公司抢市场，挖人也得防内鬼。',
  }
  const tools = [
    ['card','班味测评','/quiz'], ['cup','深夜酒馆','/bar/introvert'], ['star','班味占卜','/fortune'], ['pen','周报生成器','/weekly'],
    ['tag','今日挑战','/fired/daily-challenge'],['vote','人气榜单','/character-votes'],['people','我的档案','/profile/me'],['clock','周年回顾','/anniversary']
  ] as const
  const roster = companyPacks?.find(p=>p.packId===companyPackId)
  const waitingForPack = !!companyPackId && !roster;
  const invalid = !!roster && roster.npcs.length < playerCount
  const openRules = () => { markRulesSeen(); setNewVisitor(false); setRulesOpen(true) }
  useEffect(() => {
    if (!isCreating) return;
    const timer = window.setTimeout(() => {
      pendingModeRef.current = null;
      setIsCreating(false);
      setError('未收到建局结果，请检查连接后再试。');
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [isCreating]);
  const startMode = (key:GameMode) => {
    setError('')
    if (key==='classic') {setTestimony(false);setAudienceTopics(false);setSetup(true);return}
    handleStart(key)
  }
  return (
    <div className="oz-home" data-lite={lite}>
      {preferences && <Sheet title={tr('偏好设置','Preferences','環境設定','환경 설정')} onClose={()=>setPreferences(false)}>
        <div className="oz-quick-prefs">
          <label><Glyph name="globe"/>Language
            <select aria-label="语言 / Language" value={locale} onChange={e=>setLocale(e.target.value as Locale)}>
              {LOCALE_OPTIONS.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}
            </select>
          </label>
          <div><Glyph name="sound"/>{tr('音效','Sound effects','効果音','효과음')}<SfxToggle className="oz-icon"/></div>
          <button onClick={()=>navigate('/settings')}><Glyph name="sliders"/>{tr('所有设置','All settings','すべての設定','모든 설정')}<Glyph name="right"/></button>
        </div>
      </Sheet>}
      <header className="oz-top">
        <div className="oz-brand">{!lite&&<img src="/brand-logo.png" alt="" width="40" height="40"/>}OFFICE ZOO</div>
        <nav aria-label="快捷入口">
          <button onClick={()=>navigate('/squad/new')} aria-label="好友攒局" title="好友攒局"><Glyph name="people"/><span>好友攒局</span></button>
          <button onClick={openRules} title={t('header.howToPlay')} aria-label={t('header.howToPlay')}><Glyph name="book"/><span>{t('header.howToPlay')}</span></button>
          <button onClick={()=>openModelSetup('manual','landing-header')} data-testid="model-setup-open" aria-label="模型设置" data-status={modelStatus} title={modelLabel}>
            <Glyph name="model"/><span>{byokCfg ? findProvider(byokCfg.provider)?.name.split(' ')[0] ?? '模型' : '模型设置'} · {modelLabel}</span>
          </button>
          <label title="语言" className="oz-lang"><Glyph name="globe"/><select aria-label="语言 / Language" value={locale} onChange={e=>setLocale(e.target.value as Locale)}>{LOCALE_OPTIONS.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}</select></label>
          <SfxToggle className="oz-icon"/>
          <button className="oz-all-prefs" aria-label="设置" title="设置" onClick={()=>navigate('/settings')}><Glyph name="sliders"/></button>
          <button className="oz-mobile-prefs" aria-haspopup="dialog" aria-label={tr('偏好设置','Preferences','環境設定','환경 설정')} onClick={()=>setPreferences(true)}><Glyph name="sliders"/></button>
        </nav>
      </header>
      {!presetOnly && <ModelStatusBanner source="landing" />}
      <main>
        <div className="oz-data-choice">
          <button type="button" data-testid="lite-switch" disabled={isCreating} aria-pressed={lite} onClick={changeMode}>
          <Glyph name="book" size={16}/>{lite?tr('轻量模式 · 恢复标准','Lite · Restore standard','軽量 · 標準に戻す','경량 · 표준으로'):tr('弱网？切换轻量模式','Slow network? Try Lite','軽量モード','경량 모드')}</button>
          {lite&&<span role="status">{tr('省去大厅插画，经典局全桌读字幕。','No lobby art. Classic rooms use captions only.','挿絵なし。通常卓は字幕のみ。','로비 이미지 없이 클래식은 자막만 표시합니다.')}</span>}
        </div>
        <section className="oz-hero">
          {presetOnly ? <div className="oz-lead oz-trial">
            <div className="oz-kicker"><i/>{tr('经典局　/　预设台词','CLASSIC　/　SCRIPTED','クラシック　/　台本あり','클래식　/　대본 모드')}</div>
            <h1>{tr('谁在说谎？','Who’s bluffing?','嘘をついているのは？','누가 거짓말을 할까?')}</h1>
            <p>{lite?tr('六位同事，六套说辞。\n对照时间和地点，找出对不上的那一句。','Six accounts. Compare times and places. Which line doesn’t fit?','六人の証言。時間と場所を照らし合わせよう。','여섯 명의 증언. 시간과 장소를 비교해 보세요.'):tr('六位同事，六套说辞。\n听他们发言，找出藏在工位里的资本家。','Six coworkers. Six alibis.\nListen in and spot the capitalist.','同僚は六人。話を聞いて、資本家を見抜こう。','동료 여섯 명의 이야기를 듣고 자본가를 찾아보세요.')}</p>
            <div className="oz-actions">
              <button className="oz-main" data-testid="quickstart-classic" disabled={!connected || isCreating}
                onClick={()=>{setError('');handleStart('classic', true)}}>
                <Glyph name="play" solid size={16}/>
                {!connected ? tr('连接中…','Connecting…','接続中…','연결 중…') : isCreating ? tr('开局中…','Starting…','準備中…','시작 중…') : tr('六人试玩','Play with six','6人で試す','6인 체험')}
                <small>{tr('免密钥','No key','キー不要','키 불필요')}</small>
              </button>
              <button className="oz-secondary" onClick={()=>startMode('classic')}>
                <Glyph name="sliders" size={16}/>{tr('设置对局','Customize','設定','설정')}
              </button>
            </div>
            {error && !setup && <p role="alert">{error}</p>}
          </div> : <div className="oz-lead">
            <div className="oz-kicker"><i/> {tr('午夜剧场　 /　 裁了么','AFTER HOURS　/　YOU’RE FIRED','深夜劇場　/　解雇通告','심야 극장　/　해고당함')}</div>
            <h1>{tr('今晚，谁先下班？','Who clocks out first?','今夜、誰が先に帰る？','오늘은 누가 먼저 퇴근할까?')}</h1>
            <p>{tr('入职第七天，HR 说你不合适。\n离职协议就在桌上。这一次，你怎么谈？','One week in, HR wants you out. What would you say?','入社して一週間。人事からの退職の話に、どう答える？','입사 일주일 만에 퇴사 권고를 받았다면 어떻게 대답할까?')}</p>
            <div className="oz-actions">
              <button className="oz-main" data-testid="quickstart-fired" disabled={isCreating}
                onClick={()=>{primeAudio(); if(requireModel('quickstart')) navigate(FIRED_AUTOSTART_PATH)}}>
                <Glyph name="play" solid size={16}/>{tr('开始谈判','Play now','交渉開始','협상 시작')}
                <small>{tr('5 分钟','5 min','5 分','5분')}</small>
              </button>
              {needsKey && sampleId ? <button className="oz-secondary" data-testid="landing-sample-replay"
                onClick={()=>{trackEvent('sample_replay_view',{from:'landing'});navigate('/result/'+sampleId)}}>看示例对局</button> :
                <button className="oz-secondary" onClick={()=>navigate('/fired')}>{tr('挑选关卡','Levels','ステージ','단계 선택')}<Glyph name="right" size={15}/></button>}
            </div>
          </div>}
        </section>

        {rehearsal && zh && window.location.search==='?preview=readthrough' && <ReadingCard source="home"/>}
        <section aria-labelledby="oz-modes">
          <div className="oz-title"><h2 id="oz-modes">{tr('选择玩法','Game modes','モードを選択','모드 선택')}</h2>
            {newVisitor?<button onClick={openRules} className="oz-help"><Glyph name="book" size={16}/>{tr('第一次来？看玩法','How to play','遊び方','플레이 방법')}</button>:
            <span role="status">{connected?'对局服务已连接':'对局服务连接中'}<i className={connected?'online':''}/></span>}</div>
          <div className="oz-modes">
            {MODES.map((spec,index)=>{
              const waiting=(spec.key==='classic'||spec.key==='dual')&&!connected
              const opening=isCreating && pendingModeRef.current===spec.key
              return <button key={spec.key} data-mode-enter={spec.key} disabled={isCreating || (spec.key==='dual'&&waiting)}
                className="oz-mode" onClick={()=>startMode(spec.key)}>
                {!lite&&<span aria-hidden className="oz-collectible" style={{backgroundPosition:(index%3)*50+'% '+Math.floor(index/3)*100+'%'}}/>}
                <strong>{t(spec.titleKey)}</strong>
                <span className="oz-summary">{spec.key === 'dual' && presetOnly
                  ? tr('4 对 4 抢市场，使用预设台词。','4 vs 4 · Scripted dialogue','4 対 4 ・ 台本あり','4 대 4 · 대본 모드')
                  : zh ? info[spec.key] : t(spec.taglineKey)}</span>
                <span className="oz-mode-action">{opening?'创建中…':waiting?'等待连接':zh?['挑选关卡','设置对局','进入会场','听一段','开始对抗'][index]:t(spec.titleKey)}
                  <Glyph name="next" size={17}/></span>
              </button>
            })}
          </div>
          {!presetOnly && error && !setup && <p role="alert">{error}</p>}
        </section>
        <div className="oz-title"><h2>{tr('茶水间','Break room','休憩室','휴게실')}</h2>
          <button className="oz-help" aria-expanded={moreOpen} aria-controls="oz-extras" onClick={()=>setMoreOpen(v=>!v)}>{moreOpen?'收起':'更多玩法'}<Glyph name="right" size={16}/></button>
        </div>
        <div id="oz-extras" className="oz-extras">{tools.slice(0,moreOpen?tools.length:4).map(([icon,name,path])=>
          <button key={path} onClick={()=>navigate(path)}><Glyph name={icon}/>{name}<Glyph name="right" size={15}/></button>)}</div>
        {!lite&&<div className="oz-daily">
          <DailyRatSpotlight/>
          {daily && <DailyDramaCard drama={daily} onJump={()=>navigate(daily.cta.href)} onRetake={()=>navigate('/quiz')} onShare={()=>openShareForDaily(daily)}/>}
          <UgcHighlightsCarousel/>
        </div>}
        <footer><button onClick={openRules}>规则手册</button>
          {features.b2b && <button onClick={()=>navigate('/b2b')}>企业版</button>}
          {features.payments && <button onClick={()=>navigate('/premium')}>Premium</button>}
        </footer>
      </main>
      {setup && <Sheet title={t('mode.classic.title')} onClose={()=>setSetup(false)}>
        <div className="oz-setup">
          <p>选好参会人数。人少节奏快，人多线索更丰富。</p>
          <h3>员工人数</h3>
          <div className="oz-choice" role="group" aria-label="员工人数">{PLAYER_COUNTS.map(c=><button key={c} disabled={isCreating} aria-pressed={playerCount===c} onClick={()=>setPlayerCount(c)}>{c}</button>)}</div>
          <h3>公司主题包</h3>
          <div className="oz-choice" role="group" aria-label="公司主题包"><button disabled={isCreating} aria-pressed={!companyPackId} onClick={()=>setCompanyPackId(null)}>默认阵容</button>
            {companyPacks?.map(p=><button disabled={isCreating||p.npcs.length<playerCount} key={p.packId} aria-pressed={companyPackId===p.packId} onClick={()=>setCompanyPackId(p.packId)}>{p.name} · {p.npcs.length} 人</button>)}
            <button disabled={isCreating} onClick={()=>navigate('/company-pack/edit')}><Glyph name="plus" size={16}/>创建主题包</button></div>
          {ownedIds.length > 0 && <details className="oz-manage">
            <summary>管理我的主题包</summary>
            {companyPacks?.filter(p => ownedIds.includes(p.packId)).map(p =>
              <button key={p.packId} className="oz-reload" disabled={isCreating}
                onClick={() => navigate('/company-pack/edit/' + p.packId)}>编辑 · {p.name}</button>)}
          </details>}
          {mineFailed && <p role="status">个人名单暂时无法读取。<button className="oz-reload" onClick={() => setMineRetry(n => n + 1)}>重试加载我的主题包</button></p>}
          {waitingForPack && (sharedFailed
            ? <p role="alert">分享名单不可用。请重试或选择默认阵容。<button className="oz-reload" onClick={() => setSharedRetry(n => n + 1)}>重试分享名单</button></p>
            : <p role="status">正在读取分享名单…</p>)}
          {zh && !companyPackId && <button type="button" className="oz-public-toggle" role="switch"
            aria-checked={audienceTopics} disabled={isCreating} aria-label="本局公开提问"
            aria-describedby="oz-audience-info" onClick={() => setAudienceTopics(v => !v)}>
            <span>本局公开提问<small id="oz-audience-info">嘉宾发言全桌可见。轮到角色时，导演每分钟最多选两题。角色按本局记录回答，模型只接收固定问题和该角色的回答。</small></span>
            <i aria-hidden="true" />
          </button>}
          {zh && !companyPackId && <button type="button" className="oz-public-toggle" role="switch"
            aria-checked={testimony} disabled={isCreating} aria-label="证词局" aria-describedby="oz-testimony-info"
            onClick={() => setTestimony(v => !v)}>
            <span>证词局<small id="oz-testimony-info">每席一条开局线索，按顺序发言，封票后统一揭晓。逐席生成会增加等待时间。</small></span>
            <i aria-hidden="true" />
          </button>}
          {(invalid||error) && <p role="alert">{invalid?'主题包人数不足，请调整员工人数或改用默认阵容。':error}</p>}
          <button className="oz-main" disabled={!connected||waitingForPack||invalid||isCreating} onClick={()=>{if(needsKey&&!presetOnly)setSetup(false);setError('');handleStart('classic')}}>{!connected?'等待连接…':isCreating?'创建中…':presetOnly?'用预设台词开局':needsKey?'配置模型':'开始对局'}<Glyph name="next"/></button>
        </div>
      </Sheet>}
      <RulesModal open={rulesOpen} onClose={()=>setRulesOpen(false)}/>
      <DailyShareCardModal open={shareOpen} data={shareData} onClose={()=>setShareOpen(false)}/>
    </div>
  )
}


function DailyDramaCard({
  drama, onJump, onRetake, onShare,
}: {
  drama: DailyDrama;
  onJump: () => void;
  onRetake: () => void;
  /** v1.5.0 — opens the share-card preview modal in teaser mode. */
  onShare: () => void;
}) {
  // Per-kind gradient. Each kind gets its own vibe so a returning
  // user can pattern-match the card at a glance.
  const grad =
    drama.kind === 'fired'    ? 'linear-gradient(135deg, #ff3355 0%, #ff8a4c 100%)'
  : drama.kind === 'talkshow' ? 'linear-gradient(135deg, #ff5588 0%, #7c3aed 100%)'
  : drama.kind === 'pack'     ? 'linear-gradient(135deg, #ffb84c 0%, #ff5588 100%)'
  :                             'linear-gradient(135deg, #7c3aed 0%, #00ddff 100%)';
  const kindLabel =
    drama.kind === 'fired'    ? '裁员谈判'
  : drama.kind === 'talkshow' ? '今日段子'
  : drama.kind === 'pack'     ? '今日挑战'
  :                             'PvP 邀请';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-xl mx-auto rounded-2xl overflow-hidden cursor-pointer hover-sheen relative"
      style={{
        background: 'rgba(15,14,46,0.78)',
        border: '2px solid rgba(255,184,76,0.45)',
        boxShadow: '0 18px 48px rgba(255,184,76,0.18), inset 0 1px 0 rgba(255,255,255,0.08)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onJump}
    >
      <div className="flex items-stretch">
        {/* Left strip — kind emoji + label, archetype-aware tint */}
        <div
          className="flex-shrink-0 w-20 md:w-24 flex flex-col items-center justify-center py-4 px-2"
          style={{ background: grad, color: '#fff' }}
        >
          <div className="text-3xl md:text-4xl leading-none mb-1.5"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.35))' }}>
            {drama.targetEmoji}
          </div>
          <div className="text-[9px] tracking-[0.18em] font-black uppercase"
            style={{ textShadow: '1px 1px 0 rgba(0,0,0,0.4)' }}>
            {kindLabel}
          </div>
        </div>
        {/* Right body — teaser + CTA */}
        <div className="flex-1 min-w-0 p-4 md:p-5 text-left">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] tracking-[0.22em] uppercase font-bold"
              style={{ color: 'rgba(255,184,76,0.85)' }}>
              ✦ 今日剧情
            </span>
            {drama.archetypeName && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full font-bold"
                style={{
                  color: '#b086ff',
                  background: 'rgba(176,134,255,0.12)',
                  border: '1px solid rgba(176,134,255,0.35)',
                }}
                title="按你的班味卡 archetype 推荐"
              >
                {drama.archetypeEmoji} {drama.archetypeName}
              </span>
            )}
          </div>
          <div className="text-sm md:text-base text-white/95 font-bold leading-snug mb-2">
            {drama.teaser}
          </div>
          <div className="text-[11px] text-white/55 mb-3 truncate">
            {drama.targetTitle}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); onJump(); }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-black text-xs tracking-wide"
              style={{
                background: grad,
                color: '#fff',
                boxShadow: '0 4px 12px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.18)',
                textShadow: '1px 1px 0 rgba(0,0,0,0.35)',
              }}
            >
              {drama.cta.label}
            </button>
            {/* v1.5.0 — share-card button. Stays compact next to "重测"
                so the CTA pill doesn't lose dominance. */}
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              className="text-[10px] text-white/55 hover:text-white/95 transition px-2 py-1 rounded shrink-0"
              title="生成今日剧情分享卡 (1080×1350 PNG)"
            >
              <Glyph name="share" size={15}/> 分享
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onRetake(); }}
              className="text-[10px] text-white/45 hover:text-white/85 transition px-2 py-1 rounded shrink-0"
              title="重测班味卡"
            >
              重测
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
