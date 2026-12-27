import { it, expect } from 'vitest';
import { layoutMarkers, type Marker } from '../game/mapLabels';

function check(points: Map<string,Marker>) {
  const result=[...points.values()];
  result.forEach(({sx,sy},i)=>{
    expect(sx>=40 && sx<=860 && sy>=56 && sy<=516).toBe(true);
    for(const b of result.slice(0,i)) {
      expect(Math.abs(b.sx-sx)>=73 || Math.abs(b.sy-sy)>=77).toBe(true);
    }
  });
}

it.each([6,8,9,10,11,12])('separates %i colleagues at the same spawn without moving the game', count=>{
  const input=Array.from({length:count},(_,i)=>Object.freeze({id:String(i),sx:450,sy:275}));
  const first=layoutMarkers(input,new Map());
  expect(first.size).toBe(count);
  expect(layoutMarkers([...input].reverse(),new Map())).toEqual(first);
  check(first);
  let current=first;
  for(let i=0;i<40;i++) current=layoutMarkers(input,current);
  check(current);
  const next=layoutMarkers(input,current);
  for (const [id,p] of current) {
    const b=next.get(id)!;
    expect(Math.hypot(b.sx-p.sx,b.sy-p.sy)).toBeLessThan(1);
  }
});

it('bounds all markers even if a spawn is pinned against the world edge',()=>{
  for(const x of [0,900]) for(const y of [0,550]) {
    const group=Array.from({length:12},(_,i)=>({id:String(i),sx:x,sy:y}));
    let current = new Map<string,Marker>();
    for(let i=0;i<5;i++){
      current=layoutMarkers(group,current);
      check(current);
    }
  }
});

it('drops departed players and leaves isolated markers at their anchor',()=>{
  const a = {id:'A',sx:85,sy:392}, b={id:'B',sx:596,sy:225};
  const all=layoutMarkers([a,b],new Map());
  expect(all.get('A')).toEqual(a);
  expect([...layoutMarkers([b],all).values()]).toEqual([b]);
});

it('separates neighboring cells while the two rows cross',()=>{
  let last = new Map<string,Marker>();
  for(let i=0;i<40;i++) {
    const points=Array.from({length:12},(_,j)=>({id:String(j),sx:310+(j%6)*43,sy:j<6?130+i*6:370-i*6}));
    last=layoutMarkers(points,last);
    check(last);
  }
});
