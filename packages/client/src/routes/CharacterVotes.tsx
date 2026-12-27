import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALL_CHARACTER_NAMES } from '@furball/shared';
import { Desk, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import { Pin, Traits, useCast } from '../components/character/Cast';
import { getUserId } from '../utils/userId';
import { votesApi, duelApi, validTrait, readBallot } from '../utils/duel';

type Row = {
  name: string;
  tally: { totalVotes: number; votes: Record<string, number> };
  dominant: string | null;
};
type Board = { weekKey: string; rats: Row[] };
type History = {
  weeks: string[];
  byCharacter: Record<string, { weekKey: string; totalVotes: number; dominant: string | null }[]>;
};
type Ranking = { leaders: { playerTag: string; wins: number; ties: number; losses: number }[] };
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
function checkRow(row: Row) {
  if (!ALL_CHARACTER_NAMES.includes(row.name) || !count(row.tally.totalVotes)) throw Error();
  let total = 0;
  for (const [key, n] of Object.entries(row.tally.votes)) {
    if (!validTrait(key) || !count(n)) throw Error();
    total += n;
  }
  if (total !== row.tally.totalVotes || (total ? !validTrait(row.dominant) : row.dominant !== null))
    throw Error();
}
function board(data: Board) {
  if (typeof data.weekKey !== 'string' || !Array.isArray(data.rats)) throw Error();
  data.rats.forEach(checkRow);
  return data;
}
function weeks(data: History) {
  if (
    !Array.isArray(data.weeks) ||
    !data.weeks.every((w) => typeof w === 'string') ||
    !data.byCharacter ||
    typeof data.byCharacter !== 'object' ||
    !Object.values(data.byCharacter).every(
      (rows) =>
        Array.isArray(rows) &&
        rows.every(
          (r) =>
            typeof r.weekKey === 'string' &&
            count(r.totalVotes) &&
            (r.dominant === null || validTrait(r.dominant)),
        ),
    )
  )
    throw Error();
  return data;
}
function rankings(data: Ranking) {
  if (
    !Array.isArray(data.leaders) ||
    !data.leaders.every((r) => typeof r.playerTag === 'string' && [r.wins, r.ties, r.losses].every(count))
  )
    throw Error();
  return data.leaders;
}

export default function CharacterVotes() {
  const nav = useNavigate();
  const { l, info, trait } = useCast();
  const all = useDeskData(votesApi + '/all', board);
  const user = useDeskData(votesApi + '/me', readBallot, getUserId());
  const history = useDeskData(votesApi + '/history-all?weeks=4', weeks);
  const leaders = useDeskData(duelApi + '/leaders?n=5', rankings);
  const [active, select] = useState('');
  const [filter, filterBy] = useState<'all' | 'mine' | 'open'>('all');
  const [message, say] = useState('');
  const [updates, apply] = useState<Record<string, { row: Row; choice: string }>>({});
  const week = all.value?.weekKey;
  const ready = !!user.value && week === user.value.weekKey;
  const rows: Row[] = ALL_CHARACTER_NAMES.map(
    (name) =>
      updates[name]?.row ||
      all.value?.rats.find((r) => r.name === name) || {
        name,
        tally: { votes: {}, totalVotes: 0 },
        dominant: null,
      },
  ).sort((a, b) => b.tally.totalVotes - a.tally.totalVotes);
  const choice = (name: string) => updates[name]?.choice || user.value?.ballot[name] || '';
  const selected = rows.find((r) => r.name === active);
  const total = rows.filter((r) => choice(r.name)).length;
  const shown = rows.filter((r) => !ready || filter === 'all' || !!choice(r.name) === (filter === 'mine'));
  function reload() {
    say('');
    apply({});
    all.retry();
    user.retry();
    history.retry();
    leaders.retry();
  }
  return (
    <Desk tone="report" back={l('回大厅', 'Lobby', 'ロビー', '로비')} to="/">
      <section className="cast-title">
        <div>
          <div className="oz-kicker">{week || 'OFFICE ZOO'}</div>
          <h1>{l('本周性格榜', 'Weekly votes', '今週の投票', '이번 주 투표')}</h1>
          <p>{l('每位同事一票，周内可以改选。', 'One trait per colleague. Change your vote this week.')}</p>
        </div>
        <button className="desk-btn" data-primary onClick={() => nav('/duel/new')}>
          <Glyph name="ticket" />
          {l('发起对决', 'New duel', '対決', '대결')}
        </button>
      </section>
      {!all.value ? (
        <LoadState label="性格榜" {...all} />
      ) : (
        <>
          {!ready && <LoadState label="我的选票" failed={user.failed || !!user.value} retry={reload} />}
          <div className="desk-line">
            {(['all', 'mine', 'open'] as const).map((f, i) => (
              <button
                className="desk-btn"
                key={f}
                disabled={!ready && i !== 0}
                aria-pressed={filter === f}
                onClick={() => filterBy(f)}
              >
                {[l('全部', 'All'), l('已投', 'Voted'), l('未投', 'Open')][i]}
                {i === 0 ? ' ' + rows.length : ready ? ' ' + (i === 1 ? total : rows.length - total) : ''}
              </button>
            ))}
            <button className="desk-btn" aria-label={l('刷新榜单', 'Refresh')} onClick={reload}>
              <Glyph name="retry" size={18} />
            </button>
          </div>
          {message && <Notice>{message}</Notice>}
          <section className="cast-board">
            {shown.map((row) => (
              <button
                key={row.name}
                className="desk-btn cast-tile"
                onClick={(e) => {
                  e.currentTarget.focus({ preventScroll: true });
                  say('');
                  select(row.name);
                }}
                aria-haspopup="dialog"
              >
                <Pin name={row.name} />
                <span>
                  <b>{row.name}</b>
                  <small>{info(row.name).epithet}</small>
                </span>
                <span className="cast-count">
                  {row.tally.totalVotes} {l('票', 'votes')}
                </span>
                <span className="cast-stamp">
                  {row.dominant
                    ? l('榜首 · ', 'Top · ') + trait(row.dominant)
                    : l('等第一票', 'No votes yet')}
                </span>
                <span className="cast-choose">
                  {ready && choice(row.name)
                    ? l('我投 · ', 'Mine · ') + trait(choice(row.name))
                    : l('去投票', 'Vote')}
                  <Glyph name="right" size={16} />
                </span>
              </button>
            ))}
          </section>
          {!shown.length && (
            <div className="desk-empty">
              <p>
                {filter === 'mine'
                  ? l('本周还没有投票。', 'No votes yet.')
                  : l('本周已全部投完。', 'All done.')}
              </p>
              <button className="desk-btn" onClick={() => filterBy('all')}>
                {l('查看全部', 'View all')}
              </button>
            </div>
          )}
          {selected && (
            <VoteSheet
              row={selected}
              key={active + String(ready)}
              value={choice(active)}
              ready={ready}
              close={() => select('')}
              saved={(row, personality, key) => {
                if (week !== key) reload();
                else {
                  apply((prev) => ({ ...prev, [row.name]: { row, choice: personality } }));
                  leaders.retry();
                  history.retry();
                }
                say(row.name + l(' · 已投给「', ' · Voted for ') + trait(personality) + l('」', ''));
                select('');
              }}
            />
          )}
          <section className="desk-panel">
            <Heading icon="medal">{l('本周对决前五', 'Top five this week')}</Heading>
            {!leaders.value ? (
              <LoadState label="对决榜" {...leaders} />
            ) : leaders.value.length ? (
              leaders.value.map((p, i) => (
                <div key={i} className="desk-caption">
                  <b>
                    {i + 1}　#{p.playerTag}
                  </b>
                  <span>
                    {p.wins} {l('胜', 'W')}　{p.ties} {l('平', 'D')}　{p.losses} {l('负', 'L')}
                  </span>
                </div>
              ))
            ) : (
              <p className="desk-detail">
                {l(
                  '双方提交且所选角色有人投票后，才会上榜。',
                  'Both players need to submit and at least one pick needs votes.',
                )}
              </p>
            )}
          </section>
          <section className="desk-panel">
            <Heading icon="chart">{l('最近四个有票周', 'Last four active weeks')}</Heading>
            {!history.value ? (
              <LoadState label="历史记录" {...history} />
            ) : history.value.weeks.length ? (
              [...history.value.weeks].reverse().map((w) => (
                <details className="desk-details" key={w}>
                  <summary>{w}</summary>
                  <div className="cast-board">
                    {ALL_CHARACTER_NAMES.map((name) => {
                      const row = history.value!.byCharacter[name]?.find((r) => r.weekKey === w);
                      return (
                        <div className="desk-caption" key={name}>
                          <b>{name}</b>
                          {row?.dominant
                            ? trait(row.dominant) + ' · ' + row.totalVotes
                            : l('暂无票', 'No votes')}
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))
            ) : (
              <p className="desk-detail">
                {l('有投票后，这里会按周记录领先性格。', 'Weekly leads will appear here.')}
              </p>
            )}
          </section>
        </>
      )}
    </Desk>
  );
}
function VoteSheet({
  row,
  value,
  ready,
  close,
  saved,
}: {
  row: Row;
  value: string;
  ready: boolean;
  close: () => void;
  saved: (r: Row, p: string, week: string) => void;
}) {
  const nav = useNavigate();
  const { l, info } = useCast();
  const [next, pick] = useState(value);
  const [busy, lock] = useState(false),
    [failed, fail] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  async function submit() {
    if (!next || next === value || active.current) return;
    lock(true);
    fail(false);
    const ctl = new AbortController();
    active.current = ctl;
    const timer = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch('/api/characters/' + row.name + '/vote', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'X-User-Id': getUserId(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ personality: next }),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      const updated = { name: row.name, dominant: data.dominant, tally: data.tally };
      checkRow(updated);
      if (data.ok !== true || typeof data.weekKey !== 'string' || !data.tally.votes[next]) throw Error();
      if (active.current === ctl) saved(updated, next, data.weekKey);
    } catch {
      if (active.current === ctl) fail(true);
    } finally {
      clearTimeout(timer);
      if (active.current === ctl) {
        active.current = null;
        lock(false);
      }
    }
  }
  return (
    <Sheet
      actionKeys
      title={row.name + ' · ' + row.tally.totalVotes + l(' 票', ' votes')}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <div className="desk-confirm">
        <div className="desk-line">
          <Pin name={row.name} />
          <span>{info(row.name).catchphrases[0]}</span>
        </div>
        <Traits
          value={next}
          counts={row.tally.votes}
          disabled={busy || !ready}
          onPick={(v) => {
            pick(v);
            fail(false);
          }}
        />
        {!ready && <Notice error>{l('请先返回榜单刷新我的选票。', 'Refresh your ballot first.')}</Notice>}
        {failed && (
          <Notice error>{l('没收到投票确认，原选择已保留。', 'No confirmation. Try again.')}</Notice>
        )}
        <button
          className="desk-btn"
          data-primary
          disabled={busy || !ready || !next || next === value}
          onClick={submit}
        >
          {busy
            ? l('提交中…', 'Sending…')
            : failed
              ? l('重试投票', 'Retry vote')
              : value
                ? l('确认改票', 'Change my vote')
                : l('确认投票', 'Cast vote')}
        </button>
        <button className="desk-btn" disabled={busy} onClick={() => nav('/?character=' + row.name)}>
          {l('查看角色档案', 'Character profile')}
          <Glyph name="right" size={17} />
        </button>
      </div>
    </Sheet>
  );
}
