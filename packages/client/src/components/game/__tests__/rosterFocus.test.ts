import { describe, it, expect } from 'vitest';
import { signSlot } from '../mapLabels';
import { findFollowed, rosterLabel } from '../rosterFocus';

const p = {id:'one', name:'周一', isAlive:true, position:{x:120, y:22, room:'开放工区'}};
const other = {...p,id:'two'};
const pick = {room:'game1', id:'two'};
describe('spectator map focus', () => {
  it('follows an id through a reorder and a rename, even with duplicate names', () => {
    expect(findFollowed([p, other],'game1', pick)).toBe(other);
    expect(findFollowed([{...other,name:'周二'},p],'game1',pick)?.name).toBe('周二');
  });
  it('does not follow an absent player or the next room', () => {
    expect(findFollowed([p],'game1',pick)).toBeUndefined();
    expect(findFollowed([other],'game2',pick)).toBeUndefined();
    expect(findFollowed([other],'game1',null)).toBeUndefined();
  });
  it('does not confuse speaker and selection', () => {
    expect(rosterLabel(p,other.id,true)).toEqual({status:'在职',place:'开放工区',speaking:false});
    expect(rosterLabel(p,p.id,true)).toEqual({status:'发言中',place:'开放工区',speaking:true});
  });
  it('does not predict a destination', () => {
    const pos = {...p.position, destination:'茶水间',pathProgress:0.23};
    expect(rosterLabel({...p,position:pos},null,true).place).toBe('移动中');
  });
  it('suppresses stale location and speaker while syncing or after elimination', () => {
    expect(rosterLabel(p,p.id,false)).toEqual({status:'等待同步',place:'',speaking:false});
    expect(rosterLabel({...p,isAlive:false},p.id,true)).toEqual({status:'已离职',place:'',speaking:false});
  });
});

describe('room signs', () => {
  const sign = {x: 300, y: 70, w: 64, h: 18};
  it('reserves earlier signs and stays at the original anchor when clear', () => {
    expect(signSlot(sign, [])).toEqual(sign);
    const next = signSlot(sign, [sign])!;
    expect(next.x + next.w + 3 <= sign.x || next.y + next.h + 3 <= sign.y ||
      sign.x + sign.w + 3 <= next.x || sign.y + sign.h + 3 <= next.y).toBe(true);
  });
  it('omits a crowded tag instead of painting through a face', () => {
    expect(signSlot(sign,[{x:215,y:40,w:200,h:95}])).toBeUndefined();
  });
  it('keeps edge tags inside the canvas', () => {
    expect(signSlot({...sign,x:860,y:6}, [])?.x).toBe(828);
  });
});
