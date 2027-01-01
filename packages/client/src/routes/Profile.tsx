import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QUIZ_QUESTIONS, ARCHETYPE_PAIRS, findArchetype, type TraitVector } from '@furball/shared';
import { getUserId } from '../utils/userId';
import { archetypeLabel, useT, type DictKey } from '../utils/i18n';
import { useArchetypePortrait } from '../utils/archetypePortrait';
import type { UserProfile } from '../utils/profileTypes';
import TopRatsPanel from '../components/character/TopRatsPanel';
import MySubmissionsPanel from '../components/character/MySubmissionsPanel';
import SquadBuddiesPanel from '../components/character/SquadBuddiesPanel';
import MyBallotsPanel from '../components/character/MyBallotsPanel';
import MyDuelsPanel from '../components/character/MyDuelsPanel';
import MyLeaksPanel from '../components/character/MyLeaksPanel';
import AchievementsPanel from '../components/character/AchievementsPanel';
import StatsOverviewPanel from '../components/character/StatsOverviewPanel';
import BanweiIndexCard from '../components/character/BanweiIndexCard';
import BanweiHistoryPanel from '../components/character/BanweiHistoryPanel';
import LeaderboardPanel from '../components/character/LeaderboardPanel';
import BanweiWrapped from '../components/character/BanweiWrapped';
import { setProgress as setAchievementProgress } from '../utils/achievements';

const TRAIT_LABELS: Array<{ key: keyof TraitVector; label: string }> = [
  { key: 'grind', label: '内卷' },
  { key: 'snark', label: '阴阳' },
  { key: 'ambition', label: '上进' },
  { key: 'empathy', label: '人情' },
  { key: 'cynicism', label: '摆烂' },
  { key: 'visibility', label: '显眼' },
];

/** v2.0.0 — display labels for the region/industry chips on the
 *  archetype card. Kept here client-side rather than imported from
 *  shared so we can tweak label copy without bumping the shared
 *  package version. */
const REGION_LABEL: Record<string, string> = {
  beijing: '🌆 北漂',
  shanghai: '☕ 沪漂',
  shenzhen: '💰 深漂',
  hangzhou: '🌊 杭漂',
  chengdu: '🐼 成都',
  overseas: '✈️ 海外',
  generic: '',
};
const INDUSTRY_LABEL: Record<string, string> = {
  soe: '🏛️ 国企',
  faang: '⚙️ 大厂',
  startup: '🤠 创业',
  finance: '💼 金融',
  edu: '📚 教培',
  mcn: '📱 MCN',
  generic: '',
};

interface EvolutionPayload {
  originTraits: TraitVector;
  drift: TraitVector;
  effectiveTraits: TraitVector;
  originArchetypeId: string;
  currentArchetypeId: string;
  evolved: boolean;
  events: Array<{
    ts: number;
    kind: 'fired-completion' | 'squad-end' | 'talkshow-create' | 'pack-complete';
    delta: Partial<TraitVector>;
    summary: string;
  }>;
  ranked: Array<{ archetypeId: string; score: number; archetypeName: string; archetypeEmoji: string }>;
  /** v3.3.0 — "next milestone" projection. Undefined when no
   *  realistic milestone is in reach. See server-side
   *  archetypeEvolution.ts for the projection math. */
  nextMilestone?: {
    archetypeId: string;
    archetypeName: string;
    archetypeEmoji: string;
    scoreGap: number;
    leverTrait: string;
    leverTraitLabel: string;
    suggestedActivity: '裁员谈判' | '攒局' | '写段子' | '通关闯关包';
    estimatedPlays: number;
  };
}

/** v3.3.0 — deep-link target for each suggested activity, so the
 *  milestone card can be tappable. Keyed by the server-returned
 *  zh-CN activity name (the v3.3.0 enum). i18n labels for display
 *  go through ACTIVITY_LABEL_KEY → t() below. */
const ACTIVITY_ROUTE: Record<NonNullable<EvolutionPayload['nextMilestone']>['suggestedActivity'], string> = {
  裁员谈判: '/fired',
  攒局: '/squad/new',
  写段子: '/talkshow',
  通关闯关包: '/fired',
};

/** v3.6.0 — i18n label keys for the milestone CTA. Maps the zh-CN
 *  enum the server emits to the dict key the client uses. */
const ACTIVITY_LABEL_KEY: Record<
  NonNullable<EvolutionPayload['nextMilestone']>['suggestedActivity'],
  DictKey
> = {
  裁员谈判: 'evolution.activity.fired',
  攒局: 'evolution.activity.squad',
  写段子: 'evolution.activity.talkshow',
  通关闯关包: 'evolution.activity.pack',
};

/** v3.6.0 — i18n key map for the event-kind chip in the recent-events
 *  feed. Server emits the kind enum verbatim. */
const EVENT_KIND_KEY: Record<EvolutionPayload['events'][number]['kind'], DictKey> = {
  'fired-completion': 'evolution.kind.fired-completion',
  'squad-end': 'evolution.kind.squad-end',
  'talkshow-create': 'evolution.kind.talkshow-create',
  'pack-complete': 'evolution.kind.pack-complete',
};

import { Desk, Heading, LoadState, Cover, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import PosterSheet, { Invite } from '../components/ui/PosterSheet';
import './identity.css';

function decode({ profile: p }: { profile: UserProfile | null }) {
  if (p === null) return null;
  if (
    !Array.isArray(p.topArchetypes) ||
    !findArchetype(p.topArchetypes[0]) ||
    !TRAIT_LABELS.every((k) => Number.isFinite(p.traits[k.key])) ||
    typeof p.personalized?.tagline !== 'string' ||
    !Array.isArray(p.personalized.catchphrases) ||
    !p.personalized.catchphrases.every((s) => typeof s === 'string')
  )
    throw Error();
  return p;
}
// Every axis uses the same scale, including negative answers. The game scores remain unchanged.
const bounds = TRAIT_LABELS.map(({ key }) =>
  QUIZ_QUESTIONS.reduce(
    ([lo, hi], q) => {
      const a = q.answers.map((x) => x.delta[key] ?? 0);
      return [lo + Math.min(...a), hi + Math.max(...a)];
    },
    [0, 0],
  ),
);
const minTrait = Math.min(0, ...bounds.map(([lo]) => lo));
const maxTrait = Math.max(1, ...bounds.map(([, hi]) => hi));
const zeroPoint = (-minTrait / (maxTrait - minTrait)) * 100;
function segment(score: number) {
  const width = (Math.min(Math.abs(score), score < 0 ? -minTrait : maxTrait) / (maxTrait - minTrait)) * 100;
  return {
    width: width + '%',
    marginLeft: (score < 0 ? zeroPoint - width : zeroPoint) + '%',
    background: score < 0 ? '#ffc697' : undefined,
  };
}
const views = [
  ['card', '班味卡'],
  ['growth', '成长'],
  ['activity', '互动'],
  ['stats', '全站'],
];
export default function Profile() {
  const [user] = useState(() => getUserId());
  const { value: profile, ...state } = useDeskData('/api/quiz/me', decode, user);
  useEffect(() => {
    if (profile) setAchievementProgress('profile_visited', 1);
  }, [profile]);
  const [params, set] = useSearchParams();
  const view = views.find((v) => v[0] === params.get('view'))?.[0] || 'card';
  return (
    <Desk tone="team" back="回大厅" to="/">
      <div id="profile-badge" />
      {profile === undefined ? (
        <LoadState {...state} label="个人档案" />
      ) : profile === null ? (
        <>
          <Cover label="OFFICE ZOO　 /　 个人档案" title="还没有班味卡">
            <p>完成职场小测，解锁你的职场动物和六项特质。</p>
          </Cover>
          <Link className="desk-btn" data-primary to="/quiz">
            去测班味
            <Glyph name="right" />
          </Link>
        </>
      ) : (
        <>
          <div className="id-top">
            <h1>个人档案</h1>
            <Link to="/quiz" className="desk-btn">
              <Glyph name="retry" size={17} />
              重新测试
            </Link>
          </div>
          <nav className="id-nav" aria-label="档案分区">
            {views.map(([key, label]) => (
              <button
                key={key}
                aria-current={key === view ? 'page' : undefined}
                onClick={() => set(key === 'card' ? {} : { view: key }, { replace: true })}
              >
                {label}
              </button>
            ))}
          </nav>
          {view === 'card' && <Identity profile={profile} />}
          <div className="id-records" hidden={view !== 'growth'}>
            <BanweiIndexCard profile={profile} />
            {view === 'growth' && (
              <>
                <EvolutionPanel myId={user} />
                <BanweiHistoryPanel />
                <AchievementsPanel />
                <BanweiWrapped />
              </>
            )}
          </div>
          {view === 'activity' && (
            <>
              <section className="desk-panel">
                <Heading icon="people">互动记录</Heading>
                <p className="desk-detail">参与过的投稿、攒局、投票、对决与爆料会显示在这里。</p>
                <div className="desk-line mt-4">
                  <Link className="desk-btn" to="/talkshow/ugc">
                    写段子
                  </Link>
                  <Link className="desk-btn" to="/squad-history">
                    攒局历史
                  </Link>
                </div>
              </section>
              <div className="id-records">
                <MySubmissionsPanel />
                <SquadBuddiesPanel />
                <MyBallotsPanel />
                <MyDuelsPanel />
                <MyLeaksPanel />
              </div>
            </>
          )}
          {view === 'stats' && (
            <div className="id-records">
              <TopRatsPanel />
              <StatsOverviewPanel />
              <LeaderboardPanel />
            </div>
          )}
        </>
      )}
    </Desk>
  );
}
function Identity({ profile: p }: { profile: UserProfile }) {
  const [show, open] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [winner, second, third] = p.topArchetypes.map((id) => findArchetype(id)!);
  const pair = ARCHETYPE_PAIRS[winner.id];
  const phrases = [...new Set(p.personalized.catchphrases)].filter(
    (s) => s.trim() && s.trim() !== p.personalized.tagline.trim(),
  );
  const portrait = useArchetypePortrait(winner.id);
  const label = [
    winner.region && REGION_LABEL[winner.region],
    winner.industry && INDUSTRY_LABEL[winner.industry],
  ]
    .filter(Boolean)
    .join('　/　');
  const render = useCallback(async () => {
    const { default: snapshot } = await import('html2canvas');
    const node = ref.current!;
    const canvas = await snapshot(node, {
      scale: 3,
      logging: false,
      useCORS: true,
      backgroundColor: '#121929',
      windowWidth: 620,
      onclone: (_, copy) => {
        copy.classList.add('id-export');
      },
    });
    return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(Error()))));
  }, []);
  return (
    <div className="desk-stack">
      <div className="id-pass" ref={ref}>
        <div className="id-brand">
          <b>OFFICE ZOO</b>
          <span>我的班味卡</span>
        </div>
        <div className="id-body">
          <section className="id-person">
            <div className="id-mask" aria-hidden="true">
              {winner.emoji}
              {portrait.url && (
                <img
                  src={portrait.url}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
              )}
            </div>
            {label && <small>{label}</small>}
            <h2>{archetypeLabel(winner, 'name')}</h2>
            <p>{p.personalized.tagline}</p>
            {(second || third) && (
              <small>
                还带点　
                {[second, third]
                  .filter(Boolean)
                  .map((a) => archetypeLabel(a, 'name'))
                  .join(' · ')}
              </small>
            )}
          </section>
          <section className="id-traits">
            <h3>六项特质</h3>
            <p className="id-hint">竖线为零，向左表示负分。</p>
            {TRAIT_LABELS.map(({ key, label }) => (
              <div className="id-track" key={key}>
                {label}
                <span aria-hidden="true">
                  <i style={segment(p.traits[key])} />
                  <em style={{ left: zeroPoint + '%' }} />
                </span>
                <b>{p.traits[key]}</b>
              </div>
            ))}
            {phrases.length > 0 && <h3>口头禅</h3>}
            {phrases.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </section>
        </div>
        {pair && (
          <div className="id-pairs">
            {[pair.bestie, pair.rival].map((id, i) => {
              const arc = findArchetype(id);
              return (
                arc && (
                  <p key={id}>
                    {i ? '天生对手' : '最佳搭档'}
                    <b>{archetypeLabel(arc, 'name')}</b>
                  </p>
                )
              );
            })}
          </div>
        )}
      </div>
      <div className="desk-line">
        <Link
          to={'/fired?focus=' + encodeURIComponent(winner.shineScenarioId)}
          className="desk-btn"
          data-primary
        >
          <Glyph name="play" />
          去我的主场谈判
        </Link>
        <button className="desk-btn" onClick={() => open(true)}>
          <Glyph name="share" />
          分享班味卡
        </button>
        <Invite path="/quiz" label="邀请朋友测一测" />
      </div>
      {show && (
        <PosterSheet
          render={render}
          name={'office-zoo-' + winner.id}
          title="分享班味卡"
          kind="profile"
          onClose={() => open(false)}
        />
      )}
    </div>
  );
}
function evolution(data: { evolution: EvolutionPayload | null }) {
  if (data.evolution !== null && !Array.isArray(data.evolution.events)) throw Error();
  return data.evolution;
}
function EvolutionPanel({ myId }: { myId: string }) {
  const { value: ev, ...state } = useDeskData('/api/quiz/evolution/me', evolution, myId);
  const { t } = useT();
  if (ev === undefined) return <LoadState label="成长记录" {...state} />;
  if (!ev?.events.length) return null;
  const from = findArchetype(ev.originArchetypeId),
    to = findArchetype(ev.currentArchetypeId),
    m = ev.nextMilestone;
  const next = m && findArchetype(m.archetypeId);
  const changes = TRAIT_LABELS.filter((tr) => Math.abs(ev.drift[tr.key]) >= 0.05);
  return (
    <section className="desk-stack desk-panel">
      <Heading icon="chart">{t('evolution.title')}</Heading>
      {ev.evolved && from && to && (
        <p>
          {t('evolution.evolvedHeader')}　{archetypeLabel(from, 'name')} → {archetypeLabel(to, 'name')}
        </p>
      )}
      <h3>{t('evolution.driftHeader')}</h3>
      <div className="desk-line">
        {changes.length
          ? changes.map(({ key, label }) => (
              <span key={key}>
                {t(('chemistry.trait.' + key) as DictKey) || label} {ev.drift[key] > 0 ? '+' : ''}
                {ev.drift[key].toFixed(1)}
              </span>
            ))
          : t('evolution.driftEmpty')}
      </div>
      {m && (
        <Link className="desk-btn" to={ACTIVITY_ROUTE[m.suggestedActivity]}>
          <span>
            {t('evolution.milestoneHeader')}　{next ? archetypeLabel(next, 'name') : m.archetypeName}
            <br />
            {t('evolution.milestoneGap')} {m.scoreGap.toFixed(2)} · {t('evolution.milestoneLever')}{' '}
            {t(('chemistry.trait.' + m.leverTrait) as DictKey) || m.leverTraitLabel}
            <br />
            {t('evolution.milestonePlay')} {m.estimatedPlays} {t('evolution.milestonePlayTimes')} 《
            {t(ACTIVITY_LABEL_KEY[m.suggestedActivity])}》 {t('evolution.milestonePlayWith')}
          </span>
          <Glyph name="right" />
        </Link>
      )}
      {ev.events
        .slice(-5)
        .reverse()
        .map((e, i) => (
          <div key={i}>
            <p className="desk-detail">
              {new Date(e.ts).toLocaleDateString()} · {t(EVENT_KIND_KEY[e.kind])}
            </p>
            {e.summary}
          </div>
        ))}
    </section>
  );
}
