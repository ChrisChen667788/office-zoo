import { useNavigate } from 'react-router-dom';
import { Heading, LoadState, useDeskData } from '../ui/Desk';
import { readBallot, votesApi } from '../../utils/duel';
import { getUserId } from '../../utils/userId';
import { Pin, useCast } from './Cast';
import Glyph from '../ui/Glyph';

export default function MyBallotsPanel() {
  const nav = useNavigate();
  const { l, trait } = useCast();
  const { value, ...state } = useDeskData(votesApi + '/me', readBallot, getUserId());
  const votes = Object.entries(value?.ballot || {});
  return (
    <section className="desk-panel desk-stack">
      <Heading icon="vote" aside={<span>{value?.weekKey}</span>}>
        {l('本周选票', 'My votes')}
      </Heading>
      {!value ? (
        <LoadState label="选票" {...state} />
      ) : votes.length ? (
        votes.map(([name, id]) => (
          <button key={name} className="desk-btn cast-person" onClick={() => nav('/?character=' + name)}>
            <Pin name={name} />
            <span>
              {name}
              <small>{trait(id)}</small>
            </span>
            <Glyph name="right" size={16} />
          </button>
        ))
      ) : (
        <p className="desk-detail">
          {l('还没投票。去性格榜给同事选一个最像他们的标签。', 'Vote for a trait on the weekly board.')}
        </p>
      )}
      <button className="desk-btn" onClick={() => nav('/character-votes')}>
        {l('本周性格榜', 'Weekly votes')}
      </button>
    </section>
  );
}
