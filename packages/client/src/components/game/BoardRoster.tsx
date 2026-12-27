import type { RefObject } from 'react';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import { rosterLabel, type RosterPlayer } from './rosterFocus';

type Match = { speaker: string | null; dual: boolean; live: boolean };
const company = (p: RosterPlayer, dual: boolean) =>
  dual && p.companyId ? p.companyId.toUpperCase() + ' 司' : '';

export function BoardRoster({ players, speaker, dual, live, selected, onChoose, onClose }: Match & {
  players: RosterPlayer[];
  selected?: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  return <Sheet title="本局同事" onClose={onClose}>
    <p className="oz-roster-note" role="status">
      {!players.length ? '正在获取名单…' : !live ? '连接恢复后即可定位' :
        selected ? '点其他同事切换，点已选同事取消定位' : '点一位同事，在地图上跟随查看'}
    </p>
    <ul className="oz-rollcall">
      {players.map((p, index) => {
        const { speaking, status } = rosterLabel(p, speaker, live);
        const active = selected === p.id;
        return <li key={p.id}>
          <button type="button" disabled={!live} aria-pressed={active}
            aria-current={speaking || undefined} onClick={() => onChoose(p.id)}>
            <span className="oz-order">{String(index + 1).padStart(2, '0')}</span>
            <strong><bdi>{p.name}</bdi></strong>
            {company(p, dual) && <span data-company={p.companyId}>{company(p, dual)}</span>}
            <span className="oz-work-state">{speaking && <Glyph name="mic" size={15}/>}{status}</span>
            <Glyph name={active ? 'close' : 'locate'} size={18}/>
            <span className="sr-only">{active ? '取消定位' : '地图定位'}</span>
          </button>
        </li>;
      })}
    </ul>
  </Sheet>;
}

export function BoardFocus({ player, speaker, dual, live, lens, onClear }: Match & {
  player: RosterPlayer;
  lens: RefObject<HTMLCanvasElement>;
  onClear: () => void;
}) {
  const { status, place, speaking } = rosterLabel(player, speaker, live);
  return <div className="oz-board-focus">
    {live ? <canvas key={player.id} aria-hidden width={112} height={112} ref={lens}/> : <Glyph name="locate"/>}
    <div role="status" aria-atomic="true">
      <div className="oz-tracked-name">
        <strong title={player.name}><bdi>{player.name}</bdi></strong>
        {company(player, dual) && <span data-company={player.companyId}>{company(player, dual)}</span>}
      </div>
      <span data-speaking={speaking}>{[place, live ? status : '定位暂停'].filter(Boolean).join(' · ')}</span>
    </div>
    <button type="button" aria-label="取消地图定位" title="取消定位" onClick={onClear}>
      <Glyph name="close" size={18}/>
    </button>
  </div>;
}
