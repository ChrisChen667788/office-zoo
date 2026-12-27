/** Screen layout only. Never feed these points back to the match or movement model. */
export type Marker = { id: string; sx: number; sy: number };
const dx = 74, dy = 78; // name, portrait, speaker scale and activity badge
const clamp = (v:number, low:number, high:number) => Math.max(low, Math.min(high, v));

/** Keep nearby labels on the same side of one another across frames.
 *  A bounded solver handles collisions across room boundaries and during transit.
 *  Up to twelve players, no DOM measurement or per-frame text layout here. */
export function layoutMarkers(points: Marker[], previous: ReadonlyMap<string, Marker>) {
  const sorted = [...points].sort((a,b)=>a.id<b.id ? -1 : a.id>b.id ? 1 : 0);
  const nodes = sorted.map(({id,sx,sy})=>{
    const prev = previous.get(id);
    const ease = (v:number, dest:number) => Math.abs(v-dest)<0.15 ? dest : v+(dest-v)*0.16;
    let x = prev ? ease(prev.sx,sx) : sx;
    let y = prev ? ease(prev.sy,sy) : sy;
    if (!prev) {
      // A compact initial grid prevents a whole lobby from forming a single row.
      const group=sorted.filter(q=>Math.abs(q.sx-sx)<dx/2 && Math.abs(q.sy-sy)<dy/2);
      const slot=group.findIndex(q=>q.id===id);
      const columns=Math.ceil(Math.sqrt(group.length));
      const rows=Math.ceil(group.length/columns);
      const row=Math.floor(slot/columns);
      const rowSize=Math.min(columns,group.length-row*columns);
      const halfW=(rowSize-1)*dx/2, halfH=(rows-1)*dy/2;
      x = clamp(sx,40+halfW,860-halfW) + slot%columns*dx-halfW;
      y = clamp(sy,56+halfH,516-halfH) + row*dy-halfH;
    }
    return {id, sx:clamp(x,40,860), sy:clamp(y,56,516)};
  });
  for (let pass=0;pass<22;pass++) {
    let moved = false;
    for(let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++) {
      const a=nodes[i], b=nodes[j];
      const x=a.sx-b.sx, y=a.sy-b.sy;
      const ox=dx-Math.abs(x), oy=dy-Math.abs(y);
      if(ox<0.1 || oy<0.1) continue;
      const horizontal = ox/dx<=oy/dy;
      const axis=horizontal?'sx':'sy';
      const delta=horizontal?x:y;
      const sign=Math.sign(delta) || -1;
      const correction=(horizontal?ox:oy)*0.5*sign;
      const lo=horizontal?40:56, hi=horizontal?860:516;
      a[axis]=clamp(a[axis]+correction,lo,hi);
      b[axis]=clamp(b[axis]-correction,lo,hi);
      moved=true;
    }
    if(!moved) break;
  }
  const placed = new Map<string, Marker>();
  for (const {id,sx,sy} of nodes) {
    // Coincident spawns on a world edge can pin two boxes against the same wall.
    // Choose the nearest free slot there, then resume easing on the next frame.
    const free=(x:number,y:number)=>{
      for(const p of placed.values()) if(Math.abs(x-p.sx)<dx-1 && Math.abs(y-p.sy)<dy-1) return false;
      return true;
    };
    let best={id,sx,sy};
    if(!free(sx,sy)) {
      let distance=Infinity;
      for(let x=42;x<=860;x+=dx) for(let y=56;y<=516;y+=dy) {
        const d=(x-sx)**2+(y-sy)**2;
        if(d<distance && free(x,y)) {best={id,sx:x,sy:y};distance=d;}
      }
    }
    placed.set(id,best);
  }
  return placed;
}

/** Reserve the public name, portrait, activity badges and the highest point
 * of a speech bubble before drawing room signs. Keep a sign near its wall.
 * A sign without a clear slot is omitted, never placed over another room. */
export interface MapBox { x: number; y: number; w: number; h: number }
export function signSlot(anchor: MapBox, occupied: MapBox[]): MapBox | undefined {
  for (const dy of [0, -23, 23]) {
    for (const dx of [0, -anchor.w / 2, 24, -anchor.w - 8]) {
      const x = anchor.x + dx, y = anchor.y + dy;
      const { w, h } = anchor;
      if (x < 4 || y < 4 || x + w > 896 || y + h > 546) continue;
      if (!occupied.some(b => b.x < x+w+3 && b.x+b.w > x-3 && b.y < y+h+3 && b.y+b.h > y-3)) {
        return { x, y, w, h };
      }
    }
  }
}
