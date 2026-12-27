import { useNavigate } from 'react-router-dom';
import { Heading, LoadState, useDeskData } from '../ui/Desk';
import { readDuel, duelApi, votesApi, validTrait, type Duel, type PickRow } from '../../utils/duel';
import { getUserId } from '../../utils/userId';
import { useCast } from './Cast';

function history(data: { duels: Duel[] }) {
  if (!Array.isArray(data.duels) || data.duels.some((d) => readDuel(d).role === 'viewer')) throw Error();
  return data.duels;
}
function weekly(data: { leaders: Record<string, string> }) {
  if (
    !data.leaders ||
    typeof data.leaders !== 'object' ||
    Array.isArray(data.leaders) ||
    !Object.values(data.leaders).every(validTrait)
  )
    throw Error();
  return data.leaders;
}
export default function MyDuelsPanel() {
  const nav = useNavigate();
  const { l, trait } = useCast();
  const games = useDeskData(duelApi + '/me', history, getUserId());
  const top = useDeskData(games.value?.some((d) => d.guestBallot) ? votesApi + '/leaders' : null, weekly);
  const score = (rows: PickRow[]) => rows.filter((p) => top.value?.[p.rat] === p.personality).length;
  const counts = [0, 0, 0];
  const rows = games.value?.map((d) => {
    const [mine, other] = d.role === 'host' ? [d.hostBallot!, d.guestBallot] : [d.guestBallot!, d.hostBallot];
    let result = l('等好友加入', 'Awaiting friend');
    if (other) {
      result = top.value ? l('待投票', 'Awaiting votes') : l('比分待更新', 'Score pending');
      if ([...mine, ...other].some((p) => top.value?.[p.rat])) {
        const a = score(mine),
          b = score(other);
        counts[1 - Math.sign(a - b)]++;
        result = l('我 ', 'Me ') + a + ' : ' + b;
      }
    }
    return (
      <div key={d.duelId} className="cast-history">
        <button className="desk-btn" onClick={() => nav('/duel/' + d.duelId)}>
          <span>
            {d.weekKey} · {result}
          </span>
          <small>{mine.map((p) => p.rat + ' ' + trait(p.personality)).join(' / ')}</small>
        </button>
        {other && (
          <button className="desk-btn" onClick={() => nav('/duel/new?rematch=' + d.duelId)}>
            {l('沿用选择，再约一局', 'Rematch with my picks')}
          </button>
        )}
      </div>
    );
  });
  return (
    <section className="desk-panel desk-stack">
      <Heading icon="people">{l('投票对决', 'Duels')}</Heading>
      {!rows ? (
        <LoadState label="对决" {...games} />
      ) : !rows.length ? (
        <p className="desk-detail">
          {l('猜三位同事的热门性格，邀好友比眼力。', 'Predict three popular traits and challenge a friend.')}
        </p>
      ) : (
        <>
          {top.failed ? (
            <LoadState label="比分" {...top} />
          ) : (
            top.value && (
              <p className="desk-detail">
                {l('按本周榜单重算 · 领先 / 持平 / 落后', 'Current votes · Ahead / Level / Behind')}{' '}
                {counts.join(' / ')}
              </p>
            )
          )}
          {rows}
        </>
      )}
      <button className="desk-btn" onClick={() => nav('/duel/new')}>
        {l('发起对决', 'New duel')}
      </button>
    </section>
  );
}
