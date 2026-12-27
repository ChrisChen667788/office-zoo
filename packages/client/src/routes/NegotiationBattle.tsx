/**
 * NegotiationBattle.tsx — 「裁了么」闯关牌局 UI。
 *
 * v6.58 方案 A:数值跑在 shared/negotiation 纯引擎,服务端只配 HR 台词。
 * v6.59 方案 B(局间成长)+ C(职场遗物):开局先进「准备」界面 —— 看职级/经验/遣散费,
 *   选 BOSS 难度(职级解锁)、选一件一次性遗物;打完按结果给经验+遣散费(localStorage
 *   持久化),升职级解锁进阶卡 + 更狠的 BOSS。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BUDGET_MAX,
  BOSS_TIERS,
  RELIC_POOL,
  type BattleState,
  type CardTag,
  type HRStanceId,
  type Reward,
  applyRelics,
  awardFromOutcome,
  bossById,
  cardById,
  chooseHRStance,
  compTierFromBudget,
  effectMultiplier,
  endRound,
  hrTakeStance,
  initBattle,
  levelFromXp,
  nextLevel,
  playCard,
  settle,
  stanceById,
  tierLabel,
  unlockedCardIds,
  xpProgress,
  DEFAULT_HAND_SIZE,
  type DeckState,
  initDeck,
  refillHand,
  discardCard,
  discardHand,
  type Loadout,
  buildDeckIds,
  buyRelic,
  buyCopy,
  buyUpgrade,
  RELIC_PRICE,
  COPY_PRICE,
  UPGRADE_PRICE,
  MAX_EXTRA_COPIES,
  settlementVibe,
  buildBridge,
  type NegRun,
  type NegRunSubmit,
} from '@furball/shared';
import { Cover, Desk, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Glyph, { type GlyphName } from '../components/ui/Glyph';
import './negotiation.css';
import { downloadNegotiationShareCard, shareNegotiationCard } from '../utils/negotiationShareCard';
import { getUserId } from '../utils/userId';

const TAG_CN: Record<CardTag, string> = {
  legal: '劳动法',
  tenure: '工龄',
  emotion: '情绪',
  insider: '爆料',
  market: '市场',
};

const STORE_KEY = 'oz_neg_progress_v1';
// v6.64 — Progress 同时是商店 Loadout(severance 既是奖励货币也是商店货币)。
interface Progress {
  xp: number;
  severance: number;
  wins: number;
  ownedRelics: string[];
  extraCopies: Record<string, number>;
  upgrades: Record<string, boolean>;
}
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        xp: p.xp || 0,
        severance: p.severance || 0,
        wins: p.wins || 0,
        ownedRelics: Array.isArray(p.ownedRelics) ? p.ownedRelics : [],
        extraCopies: p.extraCopies && typeof p.extraCopies === 'object' ? p.extraCopies : {},
        upgrades: p.upgrades && typeof p.upgrades === 'object' ? p.upgrades : {},
      };
    }
  } catch {
    /* ignore */
  }
  return { xp: 0, severance: 0, wins: 0, ownedRelics: [], extraCopies: {}, upgrades: {} };
}
function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  return (
    <div className="deal-meter">
      <div>
        {label}
        <b>
          {Math.max(0, value)} <small>/ {max}</small>
        </b>
      </div>
      <div>
        <i style={{ width: Math.max(0, Math.min(1, value / max)) * 100 + '%', background: tone }} />
      </div>
    </div>
  );
}
const TIERS = [0, 1, 2, 3] as const;
const icons: Record<CardTag, GlyphName> = {
  legal: 'shield',
  tenure: 'clock',
  emotion: 'heart',
  market: 'office',
  insider: 'chat',
};
function ranks(d: { top: NegRun[] }) {
  if (
    !Array.isArray(d.top) ||
    d.top.some((x) => !x || typeof x.bossName !== 'string' || !Number.isFinite(x.severance))
  )
    throw Error();
  return d.top;
}

export default function NegotiationBattle() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [phase, setPhase] = useState<'prep' | 'battle'>('prep');
  const [bossId, setBossId] = useState('hr');
  const [relicId, setRelicId] = useState<string | null>(null);

  const [battle, setBattle] = useState<BattleState | null>(null);
  const [exclude, setExclude] = useState<HRStanceId[]>([]);
  const [maxes, setMaxes] = useState({ morale: 100, patience: 8, budget: BUDGET_MAX });
  const [hrLine, setHrLine] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [reward, setReward] = useState<Reward | null>(null);
  const [leveledTo, setLeveledTo] = useState<string | null>(null);
  const [deck, setDeck] = useState<DeckState | null>(null);
  const rewardedRef = useRef(false);

  // v6.66 — 战绩榜 + 主对局桥接。
  const [params] = useSearchParams();
  const bridgeFor = (params.get('for') || '').slice(0, 24); // 替哪只被裁的鼠谈(主对局桥接)
  const [confirm, setConfirm] = useState<'leave' | 'settle' | null>(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [purchase, setPurchase] = useState('');
  const controller = useRef<AbortController | null>(null);
  const returnToHand = useRef(false);
  useEffect(() => {
    if (!returnToHand.current) return;
    if (phase !== 'battle' || battle?.outcome.kind !== 'ongoing') {
      returnToHand.current = false;
      return;
    }
    // Never steal focus from a dialog or someone who tabbed away while waiting.
    if (document.activeElement !== document.body && !document.activeElement?.matches('.deal-skip')) {
      returnToHand.current = false;
      return;
    }
    const selector = busy ? '.deal-skip' : '.deal-cards button:enabled,.deal-actions button:enabled';
    document.querySelector<HTMLButtonElement>(selector)?.focus();
    if (!busy) returnToHand.current = false;
  }, [busy, battle, phase]);
  const focus = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (phase === 'battle') focus.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [phase]);
  const [wallOpen, setWallOpen] = useState(false);

  const career = levelFromXp(progress.xp);
  const level = career.level;
  const boss = bossById(bossId);

  // v6.66 — 从主对局「替 TA 谈赔偿」进来时,按鼠名预选一档已解锁 BOSS。
  useEffect(() => {
    if (bridgeFor) setBossId(buildBridge(bridgeFor, levelFromXp(progress.xp).level).bossId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridgeFor]);

  const wall = useDeskData(
    wallOpen && phase === 'prep' ? '/api/negotiation/leaderboard?limit=10' : null,
    ranks,
  );
  function stopLine() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setFallback(false);
  }
  function prepare() {
    stopLine();
    setConfirm(null);
    setShareError(false);
    setPhase('prep');
    setBattle(null);
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('.deal-start')?.focus({ preventScroll: true }),
    );
  }
  function persist(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
      setLocalOnly(false);
    } catch {
      setLocalOnly(true);
    }
  }
  const startBattle = useCallback(() => {
    const { config, excludeStances } = applyRelics(relicId ? [relicId] : [], { ...boss.config });
    const loadout: Loadout = {
      severance: progress.severance,
      ownedRelics: progress.ownedRelics,
      extraCopies: progress.extraCopies,
      upgrades: progress.upgrades,
    };
    const deckIds = buildDeckIds(unlockedCardIds(level), loadout); // 含复制份数 + 升级标记
    const s = initBattle(config);
    setBattle(s);
    setDeck(initDeck(deckIds, DEFAULT_HAND_SIZE));
    setMaxes({ morale: s.morale, patience: s.patience, budget: Math.max(BUDGET_MAX, s.budget) });
    setExclude(excludeStances);
    setHrLine(stanceById(s.stance).blurb);
    setFlash('');
    setReward(null);
    setLeveledTo(null);
    rewardedRef.current = false;
    setPurchase('');
    setWallOpen(false);
    setPhase('battle');
  }, [boss, relicId, level, progress]);

  // 商店:用 shop 纯函数买东西,买成功就持久化(severance 既是奖励也是货币)。
  function buy(label: string, fn: (lo: Loadout) => Loadout | null) {
    const next = fn(progress);
    if (!next) return;
    persist({ ...progress, ...next });
    setPurchase(label + '，余额 ' + next.severance + ' 个月');
  }

  // 结算:对局一进入终局就发奖励 + 持久化(只发一次)。
  useEffect(() => {
    if (!battle || battle.outcome.kind === 'ongoing' || rewardedRef.current) return;
    rewardedRef.current = true;
    const r = awardFromOutcome(battle.outcome, boss.rewardMult);
    setReward(r);
    const xp = progress.xp + r.xp;
    const after = levelFromXp(xp);
    if (after.level > level) setLeveledTo(after.title);
    const won = battle.outcome.kind === 'settled' && battle.outcome.tier >= 1;
    persist({
      ...progress,
      xp,
      severance: progress.severance + r.severance,
      wins: progress.wins + Number(won),
    });

    // v6.66 — 上报全网战绩榜(取本局结果;userId + ts 服务端注入)。锦上添花,失败不打扰。
    const o = battle.outcome;
    const oc = o.kind as 'settled' | 'caved' | 'flipped';
    const tierNow = 'tier' in o ? o.tier : 0;
    const run: NegRunSubmit = {
      severance: r.severance,
      xp: r.xp,
      outcomeKind: oc,
      tier: tierNow,
      multiple: 'multiple' in o ? o.multiple : '未谈成',
      bossId: boss.id,
      bossName: boss.name,
      bossEmoji: boss.emoji,
      careerTitle: levelFromXp(progress.xp + r.xp).title,
      vibe: settlementVibe({ outcomeKind: oc, tier: tierNow }),
      rounds: battle.round,
      ...(relicId ? { relicName: RELIC_POOL.find((x) => x.id === relicId)?.name } : {}),
    };
    fetch('/api/negotiation/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Id': getUserId() },
      body: JSON.stringify(run),
    }).catch(() => {
      /* 榜单失败不影响本局 */
    });
  }, [battle, boss]);

  // Numbers settle immediately. Only the optional reaction waits for the network.
  const requestLine = useCallback(async (cardId: string, stanceId: HRStanceId, kind: string) => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setFallback(false);
    setHrLine(
      kind === 'settled'
        ? '好，就按这个数签。'
        : kind === 'flipped'
          ? '今天就谈到这里吧。'
          : kind === 'caved'
            ? '那就照现在的方案办。'
            : stanceById(stanceId).blurb,
    );
    const timeout = setTimeout(() => request.abort(), 6500);
    try {
      const res = await fetch('/api/negotiation/hr-line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, stanceId, outcomeKind: kind }),
        signal: request.signal,
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (typeof data?.line !== 'string' || !data.line.trim()) throw Error();
      if (controller.current === request) setHrLine(data.line);
    } catch {
      if (controller.current === request) setFallback(true);
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) {
        controller.current = null;
        setBusy(false);
      }
    }
  }, []);

  const stance = battle ? stanceById(battle.stance) : stanceById('pie');
  const tier = battle ? compTierFromBudget(battle.budget) : 0;
  const over = !battle || battle.outcome.kind !== 'ongoing';
  const handIds = useMemo(() => unlockedCardIds(level), [level]);

  const onPlay = useCallback(
    (cardId: string) => {
      if (!battle || busy || battle.outcome.kind !== 'ongoing') return;
      const card = cardById(cardId);
      if (!card || battle.chips < card.cost) return;
      const stanceId = battle.stance;
      const next = playCard(battle, cardId);
      const mult = effectMultiplier(card.tag, stanceById(stanceId));
      const dealt = battle.budget - next.budget;
      setBattle(next);
      setDeck((d) => (d ? discardCard(d, cardId) : d)); // 打出的牌进弃牌堆
      setFlash(card.name + ' ×' + mult + '　预算 −' + dealt + ' · 耐心 −' + card.patienceHit);
      void requestLine(cardId, stanceId, next.outcome.kind);
    },
    [battle, busy, requestLine],
  );

  const onEndTurn = useCallback(() => {
    if (!battle || busy || battle.outcome.kind !== 'ongoing') return;
    setFallback(false);
    setDeck((d) => (d ? refillHand(discardHand(d), DEFAULT_HAND_SIZE) : d)); // 弃剩余手牌 + 重抽
    let next = endRound(battle);
    if (next.outcome.kind === 'ongoing') {
      next = hrTakeStance(next, chooseHRStance(next, Math.random, exclude));
      setHrLine(stanceById(next.stance).blurb);
      setFlash(`回合 ${next.round} · HR 摆出「${stanceById(next.stance).name}」`);
    }
    if (next.outcome.kind === 'flipped') setHrLine('就谈到这里吧。');
    if (next.outcome.kind === 'caved') setHrLine('就按现在的方案办吧。');
    setBattle(next);
  }, [battle, busy, exclude]);

  function onSettle() {
    if (!battle || busy || over || tier === 0) return;
    const next = settle(battle);
    setConfirm(null);
    setBattle(next);
    void requestLine(handIds[0], battle.stance, 'settled');
  }

  const relic = RELIC_POOL.find((r) => r.id === relicId);
  const storageHint = localOnly && <Notice error>浏览器未允许保存，本次进度仅在当前页面有效。</Notice>;
  if (!battle || phase === 'prep') {
    const xp = xpProgress(progress.xp);
    const nxt = nextLevel(progress.xp);
    return (
      <Desk tone="deal" back="裁了么" to="/fired">
        <Cover label="赔偿谈判　/　卡牌挑战 · Beta" title="闯关牌局">
          <p>压低预算，在对方翻脸前签约。</p>
        </Cover>
        {storageHint}
        {bridgeFor && <Notice>{buildBridge(bridgeFor, level).banner}</Notice>}
        <div className="desk-grid">
          <section className="desk-panel">
            <Heading icon="people" aside={<span>奖励 ×{boss.rewardMult}</span>}>
              选择对手
            </Heading>
            <div className="deal-rivals">
              {BOSS_TIERS.map((b, i) => {
                const locked = b.minLevel > level;
                return (
                  <button
                    key={b.id}
                    aria-pressed={b.id === bossId}
                    disabled={locked}
                    onClick={() => setBossId(b.id)}
                  >
                    <span className="deal-serial">0{i + 1}</span>
                    <span>
                      <strong>{b.name}</strong>
                      <small>
                        预算 {b.config.budget}　耐心 {b.config.patience}
                      </small>
                    </span>
                    {locked ? (
                      <span>
                        <Glyph name="lock" size={15} />
                        Lv.{b.minLevel}
                      </span>
                    ) : bossId === b.id ? (
                      <span>
                        <Glyph name="check" size={16} />
                        已选
                      </span>
                    ) : (
                      <span>×{b.rewardMult}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <button className="desk-btn deal-start" data-primary onClick={startBattle}>
              开始谈判 · {boss.name}
              <Glyph name="next" />
            </button>
            {relic && <p className="desk-detail">已携带 {relic.name}</p>}
          </section>
          <aside className="desk-stack">
            <section className="desk-panel">
              <Heading
                icon="medal"
                aside={
                  <span>
                    Lv.{level} · {progress.wins} 胜
                  </span>
                }
              >
                {career.title}
              </Heading>
              {xp.span !== null ? (
                <Bar label={'升至' + nxt?.title} value={xp.into} max={xp.span} tone="var(--warm)" />
              ) : (
                <p>已达最高职级</p>
              )}
              <p className="desk-detail">
                可用遣散费　<b>{progress.severance} 个月</b>
              </p>
            </section>
            <section className="desk-panel deal-options">
              <details className="desk-details">
                <summary>
                  <Glyph name="book" />
                  怎么玩
                  <Glyph name="down" />
                </summary>
                <p>
                  每回合花筹码出牌。打中弱点，力度变为 1.5 倍。遇到抵抗，只剩一半。换牌会扣 1
                  点耐心，恢复筹码。
                </p>
                <p>
                  预算降到 66、33、0 分别能谈到
                  N+1、2N、3N。底气归零只能接受当前档。对方耐心先归零，赔偿就没了。
                </p>
              </details>
              <details className="desk-details">
                <summary>
                  <Glyph name="layers" />
                  职场遗物{relic && ' · ' + relic.name}
                  <Glyph name="down" />
                </summary>
                <p>每件花费 {RELIC_PRICE} 个月，买后可重复使用，每局带一件。</p>
                {RELIC_POOL.map((r) => {
                  const owned = progress.ownedRelics.includes(r.id),
                    selected = relicId === r.id;
                  return (
                    <div className="deal-item" key={r.id}>
                      <span>
                        <strong>{r.name}</strong>
                        <small>{r.blurb}</small>
                      </span>
                      {owned ? (
                        <button
                          className="desk-btn"
                          aria-pressed={selected}
                          onClick={() => {
                            setRelicId(selected ? null : r.id);
                            setPurchase('');
                          }}
                        >
                          {selected ? '卸下' : '装备'}
                        </button>
                      ) : (
                        <button
                          className="desk-btn"
                          disabled={progress.severance < RELIC_PRICE}
                          aria-label={'购买' + r.name}
                          onClick={() => buy('已购买' + r.name, (lo) => buyRelic(lo, r.id))}
                        >
                          购买
                        </button>
                      )}
                    </div>
                  );
                })}
              </details>
              <details className="desk-details">
                <summary>
                  <Glyph name="card" />
                  卡牌商店
                  <Glyph name="down" />
                </summary>
                <p>
                  复制花费 {COPY_PRICE} 个月，升级花费 {UPGRADE_PRICE} 个月。余额不足时无法购买。
                </p>
                {handIds.map((id) => {
                  const c = cardById(id);
                  if (!c) return null;
                  const n = 1 + (progress.extraCopies[id] ?? 0),
                    up = !!progress.upgrades[id],
                    full = n >= 1 + MAX_EXTRA_COPIES;
                  return (
                    <div key={id} className="deal-item">
                      <span>
                        {c.name}
                        {up && '+'} ×{n}
                      </span>
                      <button
                        className="desk-btn"
                        aria-label={'复制' + c.name}
                        disabled={full || progress.severance < COPY_PRICE}
                        onClick={() => buy('已复制' + c.name, (lo) => buyCopy(lo, id))}
                      >
                        {full ? '已满' : '复制'}
                      </button>
                      <button
                        className="desk-btn"
                        aria-label={'升级' + c.name}
                        disabled={up || progress.severance < UPGRADE_PRICE}
                        onClick={() => buy('已升级' + c.name, (lo) => buyUpgrade(lo, id))}
                      >
                        {up ? '已升级' : '升级'}
                      </button>
                    </div>
                  );
                })}
              </details>
              {purchase && (
                <div role="status" className="desk-detail">
                  {purchase}
                </div>
              )}
              <details className="desk-details" onToggle={(e) => setWallOpen(e.currentTarget.open)}>
                <summary>
                  <Glyph name="chart" />
                  全网战绩榜
                  <Glyph name="down" />
                </summary>
                {!wall.value ? (
                  <LoadState {...wall} label="战绩榜" />
                ) : wall.value.length === 0 ? (
                  <p>暂时没有上榜记录。</p>
                ) : (
                  wall.value.map((row, i) => (
                    <div className="deal-item" key={i}>
                      <span>
                        {i + 1}. {row.bossName} · {row.severance} 个月
                        <small>
                          {row.careerTitle} · {row.multiple}
                        </small>
                      </span>
                      <button
                        className="desk-btn"
                        aria-label={'下载第' + (i + 1) + '名战绩卡'}
                        onClick={() => downloadNegotiationShareCard(row).catch(() => setShareError(true))}
                      >
                        <Glyph name="share" />
                      </button>
                    </div>
                  ))
                )}
                {shareError && <Notice error>战绩卡未生成，请重试。</Notice>}
              </details>
            </section>
          </aside>
        </div>
      </Desk>
    );
  }

  const outcome = battle.outcome;
  const nextTier = TIERS.find((t) => t > tier);
  const goal =
    nextTier === undefined
      ? ''
      : tierLabel(nextTier) + ' 还差 ' + (battle.budget - [0, 66, 33, 0][nextTier]) + ' 点预算';
  function share() {
    if (!battle || outcome.kind === 'ongoing' || !reward) return;
    const data = {
      outcomeKind: outcome.kind,
      tier: outcome.tier,
      multiple: outcome.multiple,
      bossName: boss.name,
      bossEmoji: boss.emoji,
      relicName: relic?.name,
      rounds: battle.round,
      severance: reward.severance,
      xp: reward.xp,
      careerTitle: career.title,
    };
    setShareError(false);
    shareNegotiationCard(data)
      .then(async (ok) => {
        if (!ok) await downloadNegotiationShareCard(data);
      })
      .catch(() => setShareError(true));
  }
  return (
    <Desk tone="deal" back="回到准备" to={() => (over ? prepare() : setConfirm('leave'))}>
      <div className="desk-grid deal-grid">
        <section className="desk-panel deal-board">
          <div className="desk-caption">
            <b>第 {battle.round} 回合</b>
            {relic?.name || '赔偿谈判'}
          </div>
          <h1 tabIndex={-1} ref={focus}>
            {boss.name} · {stance.name}
          </h1>
          <div className="deal-speech" aria-live="polite">
            {busy ? (
              <>
                对方正在回应…
                <button
                  className="desk-btn deal-skip"
                  onClick={(e) => {
                    returnToHand.current = e.detail === 0;
                    stopLine();
                    setFallback(true);
                  }}
                >
                  跳过台词
                </button>
              </>
            ) : (
              <>“{hrLine}”</>
            )}
          </div>
          {fallback && <p className="desk-detail">沿用预设台词，出牌结果已生效。</p>}
          <div className="desk-pair">
            <Bar label="对方预算" value={battle.budget} max={maxes.budget} tone="var(--rose)" />
            <Bar label="对方耐心" value={battle.patience} max={maxes.patience} tone="var(--warm)" />
            <Bar label="我的底气" value={battle.morale} max={maxes.morale} tone="var(--mint)" />
            <Bar label="我的筹码" value={battle.chips} max={battle.chipMax} tone="var(--ring)" />
          </div>
          <div className="deal-tiers">
            {TIERS.map((t) => (
              <span key={t} aria-current={tier === t ? 'step' : undefined}>
                {tierLabel(t)}
              </span>
            ))}
          </div>
          <p className="desk-detail">{goal}</p>
        </section>
        <section className="desk-panel">
          <Heading
            icon="card"
            aside={
              <span>
                牌库 {deck?.draw.length} · 已弃 {deck?.discard.length}
              </span>
            }
          >
            手牌
          </Heading>
          <p className="deal-flash" role="status">
            {flash || '打中弱点，力度增加一半。'}
          </p>
          <div className="deal-cards">
            {deck?.hand.map((id, i) => {
              const c = cardById(id);
              if (!c) return null;
              const mult = effectMultiplier(c.tag, stance);
              const after = playCard(battle, id);
              const short = c.cost > battle.chips;
              const risky = after.outcome.kind === 'flipped';
              return (
                <button
                  key={id + '-' + i}
                  disabled={short || busy || over}
                  onClick={(e) => {
                    returnToHand.current = e.detail === 0;
                    onPlay(id);
                  }}
                  data-danger={risky}
                >
                  <span>
                    <Glyph name={icons[c.tag]} size={17} />
                    {c.name}
                  </span>
                  <small>
                    {c.cost} 筹码 · {TAG_CN[c.tag]}
                    {mult === 1 ? '' : mult > 1 ? ' ×1.5' : ' ×0.5'}
                  </small>
                  <strong>
                    {short
                      ? '筹码不足'
                      : risky
                        ? '耐心将耗尽 · 赔偿归零'
                        : '预算 −' +
                          (battle.budget - after.budget) +
                          (c.patienceHit ? ' · 耐心 −' + c.patienceHit : ' · 不扣耐心')}
                  </strong>
                </button>
              );
            })}
          </div>
          <div className="desk-pair deal-actions">
            <button className="desk-btn" onClick={onEndTurn} disabled={busy || over}>
              结束回合
            </button>
            <button
              className="desk-btn"
              data-primary
              disabled={busy || over || !tier}
              onClick={() => setConfirm('settle')}
            >
              {tier ? '锁定 ' + tierLabel(tier) : '尚未谈成'}
            </button>
          </div>
          <p className={battle.patience <= 1 ? 'desk-danger' : 'desk-detail'}>
            {battle.patience <= 1
              ? '再结束一轮就会耗尽耐心，赔偿归零。'
              : '结束回合会换牌、补充筹码，并消耗 1 点耐心。'}
          </p>
        </section>
      </div>
      {confirm && (
        <Sheet
          title={confirm === 'settle' ? '接受 ' + tierLabel(tier) + '？' : '退出这局谈判？'}
          onClose={() => setConfirm(null)}
        >
          <div className="desk-confirm">
            <p>
              {confirm === 'settle'
                ? '确认后按当前档结算，不再继续出牌。'
                : '本局进度将丢失，之前的战绩和道具会保留。'}
            </p>
            <div className="desk-pair">
              <button className="desk-btn" onClick={() => setConfirm(null)}>
                继续谈判
              </button>
              <button className="desk-btn" data-primary onClick={confirm === 'settle' ? onSettle : prepare}>
                {confirm === 'settle' ? '确认结算' : '退出本局'}
              </button>
            </div>
          </div>
        </Sheet>
      )}
      {outcome.kind !== 'ongoing' && (
        <Sheet
          title={outcome.kind === 'flipped' ? '谈判破裂' : outcome.kind === 'caved' ? '底气耗尽' : '谈成了'}
          onClose={prepare}
        >
          <div className="desk-confirm">
            <strong className="deal-result">{outcome.tier ? outcome.multiple : '未获得赔偿'}</strong>
            <p aria-live="polite">{busy ? '对方正在回应…' : '“' + hrLine + '”'}</p>
            {reward && (
              <div>
                <p>
                  经验 +{reward.xp}　遣散费 +{reward.severance} 个月
                </p>
                {leveledTo && <p>升职了！现在是{leveledTo}。</p>}
              </div>
            )}
            {storageHint}
            {shareError && <Notice error>战绩卡未生成，请重试。</Notice>}
            <button className="desk-btn" onClick={share} disabled={!reward}>
              <Glyph name="share" />
              生成战绩卡
            </button>
            <div className="desk-pair">
              <button className="desk-btn" onClick={() => navigate('/fired')}>
                回裁了么
              </button>
              <button className="desk-btn" data-primary onClick={prepare}>
                再来一局
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
