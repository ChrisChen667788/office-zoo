/** 24px canvas · 2px optical inset · monochrome action icons */
const glyphs = {
  jumpUp: 'M5 4h14M12 20V8m-6 6 6-6 6 6',
  jumpDown: 'M5 20h14M12 4v12m-6-6 6 6 6-6',
  quote: 'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 6 6v1',
  prev:'M5 5v14M19 5 9 12l10 7z',
  skip:'M19 5v14M5 5l10 7-10 7z',
  share:'M12 15V3m-4 4 4-4 4 4M5 11H3v9h18v-9h-2',
  office: 'M3 21h18M5 21V4a1 1 0 0 1 1-1h9v18m0-12h4v12M8 7h4M8 11h4M9 21v-5h2v5',
  people: 'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M16 4a3.5 3.5 0 0 1 0 6.5M17.5 13.5Q21 15 21 19v1',
  book: 'M12 6q-3-3-10-2v15q7-1 10 2 3-3 10-2V4q-7-1-10 2v15',
  model: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  sliders: 'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  globe: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0m0 0h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20Z',
  play: 'M6 4.7a1 1 0 0 1 1.54-.84l12 7.3a1 1 0 0 1 0 1.68l-12 7.3A1 1 0 0 1 6 19.3z',
  next: 'M4 12h16m-7-7 7 7-7 7', back: 'M20 12H4m7-7-7 7 7 7',
  right: 'm9 5 7 7-7 7', close: 'm6 6 12 12M6 18 18 6', check: 'm4 12 5 5L20 6',
  mic:'M9 6a3 3 0 1 1 6 0v5a3 3 0 0 1-6 0zm-4 5a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
  vote:'M5 12H3v9h18v-9h-2M7 16h10M6 10l8-8 6 6-8 8m-6-6 5 6',
  tag:'M3 5h18v15H3zm5-2v4m8-4v4M3 10h18m-13 5h3m2 0h3',
  cup:'M3 8h14v5a7 7 0 0 1-14 0zm14 1h2a3 3 0 0 1 0 6h-2M6 3v1m4-2v2m4-1v1M3 21h14',
  star:'m12 2 2.8 6.8 7.2 3.2-7.2 2.7L12 22l-2.7-7.3L2 12l7.3-3.2Z',
  card:'M3 5h18v14H3zM6 9h4m-4 4h2m6 0 2-3 2 3',
  heart:'M12 21 3.8 13A6 6 0 1 1 12 4.9 6 6 0 1 1 20.2 13Z',
  search:'M3 10.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M16 16l5 5',
  lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2',
  clock:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0m10-6v6l4 2',
  pen:'M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1zm9-9 4 4',
}
export type GlyphName = keyof typeof glyphs
export default function Glyph({name,size=19,solid=false}:{name:GlyphName;size?:number;solid?:boolean}){
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={solid?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><path d={glyphs[name]}/></svg>
}
