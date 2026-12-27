import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Desk, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import PosterSheet, { Invite } from '../components/ui/PosterSheet';
import DuelBallot from '../components/character/DuelBallot';
import { Pin, useCast } from '../components/character/Cast';
import { getUserId } from '../utils/userId';
import {
  duelApi,
  readRound,
  validId,
  yourPicks,
  hasVotes,
  type Round,
  type Scores,
  type PickRow,
  type Graded,
} from '../utils/duel';
import { generateDuelShareCard } from '../utils/duelShareCard';

export default function VoteDuel() {
  const { id = 'new' } = useParams();
  const [query] = useSearchParams();
  const prior = query.get('rematch');
  const { l } = useCast();
  return (
    <Desk tone="team" back={l('回大厅', 'Lobby', 'ロビー', '로비')} to="/">
      {id === 'new' ? (
        <Start key={prior} prior={validId(prior) ? prior : undefined} />
      ) : validId(id) ? (
        <Match key={id} id={id} />
      ) : (
        <Missing />
      )}
    </Desk>
  );
}

function Title({ title, body }: { title: string; body?: string }) {
  return (
    <section className="cast-title">
      <div>
        <div className="oz-kicker">OFFICE ZOO　/　1 × 1</div>
        <h1>{title}</h1>
        {body && <p>{body}</p>}
      </div>
      <div className="cast-pair" aria-hidden="true">
        <Pin name="Tony" />
        <Pin name="Grace" />
      </div>
    </section>
  );
}
function Start({ prior }: { prior?: string }) {
  const { l } = useCast();
  const { value, ...state } = useDeskData(prior ? duelApi + '/' + prior : null, readRound, getUserId());
  const seed = value && yourPicks(value.duel);
  return (
    <>
      <Title
        title={l('谁更懂同事？', 'Who knows the team?', '同僚クイズ', '동료 맞히기')}
        body={l('各猜三人，和好友比一比眼力。', 'Three picks each. Challenge a friend.')}
      />
      {prior && !value && !state.failed ? (
        <LoadState label="上一局" {...state} />
      ) : (
        <>
          {prior && !seed && (
            <Notice error>
              {l('未能带入上一局，可以重新选择。', 'Previous picks unavailable. Choose again.')}
            </Notice>
          )}
          <DuelBallot prior={prior} seed={seed} />
        </>
      )}
    </>
  );
}
function Missing() {
  const { l } = useCast();
  const nav = useNavigate();
  return (
    <>
      <Title
        title={l('找不到这场对决', 'Invitation unavailable')}
        body={l(
          '链接可能不完整，或对决已清理。请好友重发链接，或自己开一局。',
          'Ask for the full link or start a new game.',
        )}
      />
      <div className="desk-line">
        <button className="desk-btn" data-primary onClick={() => nav('/duel/new', { replace: true })}>
          {l('发起对决', 'New duel')}
        </button>
        <button className="desk-btn" onClick={() => nav('/profile/me')}>
          {l('个人档案', 'Profile')}
        </button>
      </div>
    </>
  );
}

// Schedule the next request only once this one settles. Background tabs go
// quiet and a failed refresh must not tear down an in-progress guest ballot.
function useLiveRound(id: string) {
  const [round, set] = useState<Round>();
  const [stage, mark] = useState<'loading' | 'ok' | 'failed' | 'missing'>('loading');
  const [revision, bump] = useState(0);
  useEffect(() => {
    let alive = true,
      timer: number | undefined,
      current: AbortController | undefined;
    async function poll() {
      window.clearTimeout(timer);
      if (!alive || document.hidden || current) return;
      const controller = new AbortController();
      current = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      let delay = 12000;
      try {
        const r = await fetch(duelApi + '/' + id, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { 'X-User-Id': getUserId() },
        });
        if (r.status === 404) {
          if (alive) mark('missing');
          delay = 0;
          return;
        }
        if (!r.ok) throw Error();
        const next = readRound(await r.json());
        if (next.duel.duelId !== id) throw Error();
        if (!next.scores) delay = 4500;
        if (alive) {
          set(next);
          mark('ok');
        }
      } catch {
        if (alive) mark('failed');
      } finally {
        clearTimeout(timeout);
        current = undefined;
        if (delay && alive && !document.hidden) timer = window.setTimeout(poll, delay);
      }
    }
    const visible = () => {
      if (!document.hidden) void poll();
      else window.clearTimeout(timer);
    };
    void poll();
    document.addEventListener('visibilitychange', visible);
    return () => {
      alive = false;
      current?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [id, revision]);
  return {
    round,
    stage,
    joined: (value?: Round) => {
      if (value) set(value);
      mark(value ? 'ok' : 'loading');
      bump((n) => n + 1);
    },
    retry: () => {
      mark('loading');
      bump((n) => n + 1);
    },
  };
}
function Match({ id }: { id: string }) {
  const { round, stage, retry, joined } = useLiveRound(id);
  const { l } = useCast();
  if (stage === 'missing') return <Missing />;
  if (!round) return <LoadState label="对局" failed={stage === 'failed'} retry={retry} />;
  const { duel, scores } = round;
  const viewer = duel.role === 'viewer';
  const waiting = !scores && duel.role === 'host';
  const refresh = (
    <button className="desk-btn" disabled={stage === 'loading'} onClick={retry}>
      <Glyph name="retry" size={17} />
      {stage === 'loading' ? l('刷新中…', 'Updating…') : l('刷新', 'Refresh', '更新', '새로고침')}
    </button>
  );
  return (
    <>
      <Title
        title={
          scores
            ? l('本周实时比分', 'Live score', '今週のスコア', '실시간 점수')
            : waiting
              ? l('等好友应邀', 'Waiting for a friend')
              : l('好友邀你猜同事', 'Join the challenge')
        }
        body={
          scores
            ? scores.leadersWeekKey +
              l(' · 按当前性格榜计分，随投票更新。', ' · Scored against current votes.')
            : waiting
              ? l('好友提交后，这里会自动显示比分。', 'Scores appear when your friend joins.')
              : l('双方提交后才公开预测。', 'Both sets are revealed after you submit.')
        }
      />
      {stage === 'failed' && (
        <div className="desk-line">
          <Notice error>{l('刷新失败，仍显示上次内容。', 'Offline. Showing last update.')}</Notice>
          {refresh}
        </div>
      )}
      {scores ? (
        <>
          {viewer && (
            <p className="desk-detail" role="status">
              {l('已有好友应邀，你正在围观本局。', 'The seat is taken. You are watching this round.')}
            </p>
          )}
          <Results round={round} scores={scores} />
        </>
      ) : waiting ? (
        <div className="desk-grid">
          <InviteFriend id={id} />
          <Side picks={duel.hostBallot!} title={l('我的预测', 'My picks')} />
        </div>
      ) : (
        <DuelBallot join={id} onJoined={joined} />
      )}
      {(!viewer || scores) && (
        <div className="desk-line">
          {stage !== 'failed' && refresh}
          <span className="desk-detail">{l('页面打开时自动更新', 'Auto-updates while visible')}</span>
        </div>
      )}
    </>
  );
}
function InviteFriend({ id }: { id: string }) {
  const nav = useNavigate();
  const { l } = useCast();
  const [error, fail] = useState(false);
  const path = '/duel/' + id;
  return (
    <section className="desk-panel desk-stack">
      <Heading icon="ticket">{l('邀请一位好友', 'Invite one friend')}</Heading>
      <p className="desk-detail">
        {l(
          '第一个提交的好友入局。之后打开链接的人只能围观。',
          'The first friend to submit takes the seat. Others can watch.',
        )}
      </p>
      <div className="desk-line cast-invite">
        <Invite path={path} label={l('复制邀请链接', 'Copy invite link')} />
        {typeof navigator.share === 'function' && (
          <button
            className="desk-btn"
            data-primary
            onClick={async () => {
              fail(false);
              try {
                await navigator.share({ title: 'OFFICE ZOO', url: location.origin + path });
              } catch (e) {
                if ((e as Error).name !== 'AbortError') fail(true);
              }
            }}
          >
            <Glyph name="share" />
            {l('分享', 'Share')}
          </button>
        )}
      </div>
      {error && <Notice error>{l('无法分享，请复制链接。', 'Copy the link instead.')}</Notice>}
      <button className="desk-btn" onClick={() => nav('/character-votes')}>
        {l('看看性格榜', 'Weekly votes')}
      </button>
    </section>
  );
}
function Side({ picks, title }: { picks: (PickRow | Graded)[]; title: string }) {
  const { l, trait } = useCast();
  return (
    <section className="desk-panel">
      <Heading icon="seat">{title}</Heading>
      {picks.map((p) => (
        <div className="cast-record" key={p.rat}>
          <Pin name={p.rat} />
          <div>
            <b>{p.rat}</b>
            <div>{trait(p.personality)}</div>
          </div>
          {'matched' in p && (
            <span data-match={p.matched}>
              {p.matched ? (
                <>
                  <Glyph name="check" size={16} /> {l('猜中', 'Hit')} +1
                </>
              ) : p.currentDominant ? (
                l('榜首 · ', 'Top · ') + trait(p.currentDominant)
              ) : (
                l('待投票', 'No votes')
              )}
            </span>
          )}
        </div>
      ))}
    </section>
  );
}
function Results({ round, scores: s }: { round: Round; scores: Scores }) {
  const nav = useNavigate();
  const { l, zh } = useCast();
  const role = round.duel.role;
  const host = l('发起方', 'Host') + (role === 'host' ? l(' · 我', ' · Me') : '');
  const guest = l('应邀方', 'Guest') + (role === 'guest' ? l(' · 我', ' · Me') : '');
  const [snapshot, freeze] = useState<Scores>();
  const render = useCallback(() => generateDuelShareCard(snapshot!, zh), [snapshot, zh]);
  const active = hasVotes(s);
  const status = !active
    ? l('所选角色还没有得票', 'No votes for these picks yet')
    : s.hostScore === s.guestScore
      ? l('暂时平分', 'Level for now')
      : s.hostScore > s.guestScore
        ? l('发起方领先', 'Host leads')
        : l('应邀方领先', 'Guest leads');
  return (
    <>
      <section className="desk-panel cast-score">
        <div role="status">
          <span>{host}</span>
          <strong>
            {active ? s.hostScore : '–'} : {active ? s.guestScore : '–'}
          </strong>
          <span>{guest}</span>
          <p>{status}</p>
        </div>
        <div className="desk-line">
          <button
            className="desk-btn"
            data-primary
            onClick={() => nav('/duel/new' + (role === 'viewer' ? '' : '?rematch=' + round.duel.duelId))}
          >
            <Glyph name="ticket" size={18} />
            {role === 'viewer' ? l('发起对决', 'New duel') : l('再约一局', 'Rematch', '再戦', '재대결')}
          </button>
          <button className="desk-btn" onClick={() => nav('/character-votes')}>
            {l('本周性格榜', 'Weekly votes')}
          </button>
          <button
            className="desk-btn"
            onClick={(e) => {
              e.currentTarget.focus({ preventScroll: true });
              freeze(s);
            }}
          >
            <Glyph name="share" size={17} />
            {l('比分海报', 'Scorecard')}
          </button>
        </div>
      </section>
      <div className="cast-sides">
        <Side picks={s.perPickHost} title={host} />
        <Side picks={s.perPickGuest} title={guest} />
      </div>
      {snapshot && (
        <PosterSheet
          title={l('比分海报', 'Scorecard')}
          kind="duel"
          name="office-zoo-duel"
          render={render}
          onClose={() => freeze(undefined)}
        />
      )}
    </>
  );
}
