/** Public casts only. A job, skin or voice can be shared by multiple actors. */
const cast = {
  'zhou-yu': { name: '周屿', age: 29, job: '客户端工程师', prop: '翻过工牌，露出背面的旧车票。' },
  'liang-ce': {
    name: '梁策',
    age: 31,
    job: '排班协调员',
    prop: '掏出红蓝两支笔。红笔画走掉的时间，蓝笔画留给别人的时间。',
  },
  'xu-che': { name: '许澈', age: 27, job: '夜间电台编辑', prop: '在录音之前，先问对方愿不愿意。' },
} as const;
export type StageActor = keyof typeof cast;
export function stageActor(alias: unknown) {
  const id =
    alias === 'p0:ticket'
      ? 'zhou-yu'
      : alias === 'p0:pens'
        ? 'liang-ce'
        : alias === 'p0:radio'
          ? 'xu-che'
          : alias;
  return typeof id === 'string' && Object.hasOwn(cast, id)
    ? { actorId: id as StageActor, ...cast[id as StageActor] }
    : null;
}
const readings = { 'meeting-light': 'zhou-yu', 'last-shuttle': 'liang-ce', 'open-mic': null } as const;
export type ReadingId = keyof typeof readings;
export type ReadSource = 'home' | 'library' | 'curtain';
export type PublicReading = {
  publicEpisodeId: ReadingId;
  source: ReadSource;
  actorId: StageActor | null;
};
// Construct a fresh record. No spread from caller state, hidden inputs or query params.
export function publicReading(publicEpisodeId: ReadingId, source: ReadSource): PublicReading {
  if (!Object.hasOwn(readings, publicEpisodeId) || !['home', 'library', 'curtain'].includes(source))
    throw Error('Unknown public reading');
  return { publicEpisodeId, source, actorId: readings[publicEpisodeId] };
}
export function readEntry(value: unknown): PublicReading | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const o = value as PublicReading;
  if (
    Object.keys(o).sort().join('/') !== 'actorId/publicEpisodeId/source' ||
    typeof o.publicEpisodeId !== 'string'
  )
    return null;
  try {
    const safe = publicReading(o.publicEpisodeId, o.source);
    return safe.actorId === o.actorId ? safe : null;
  } catch {
    return null;
  }
}
