export const MIN_NPCS = 6;
export const MAX_NPCS = 12;

/** Roles users can pick — coarse-grained on purpose so we don't
 *  expose the full ROLE_REGISTRY (cat/dog/neutral split is engine
 *  internal; from the user's POV they're just job titles). */
export const ROLE_HINTS: Array<{ id: string; label: string }> = [
  { id: '', label: '岗位任选' },
  { id: 'engineer', label: '工程师' },
  { id: 'pm', label: '产品经理' },
  { id: 'manager', label: '管理岗' },
  { id: 'designer', label: '设计' },
  { id: 'hr', label: 'HR' },
  { id: 'sales', label: '销售/BD' },
  { id: 'finance', label: '财务' },
];

/** Mirrors shared.Personality EXACTLY — ids must equal the enum string
 *  values or the engine's VALID_PERSONALITIES whitelist drops the hint. */
export const PERSONALITY_HINTS: Array<{ id: string; label: string }> = [
  { id: '', label: '性格任选' },
  { id: 'workaholic', label: '卷王' },
  { id: 'social_butterfly', label: '社牛' },
  { id: 'introvert', label: '社恐' },
  { id: 'contrarian', label: '杠精' },
  { id: 'sycophant', label: '舔狗' },
  { id: 'passive_aggressive', label: '阴阳怪气' },
  { id: 'hot_tempered', label: '暴躁老哥' },
  { id: 'smooth_operator', label: '老油条' },
];

export interface NpcRow {
  name: string;
  role: string;
  personality: string;
  avatar: string;
}

/** v6.39 P3 — preset emoji avatars users can pick per NPC. '' = 默认
 *  (role-generated image in game). Kept as a flat pool so the picker
 *  is a single compact <select>. */
export const AVATAR_CHOICES = [
  '',
  '🐀',
  '🐱',
  '🐶',
  '🦊',
  '🐼',
  '🐯',
  '🦁',
  '🐸',
  '🐵',
  '🐰',
  '🐻',
  '🐷',
  '🦝',
  '🐹',
  '🐮',
  '🐲',
  '🦄',
];

export type Pack = { packId: string; name: string; npcs: NpcRow[]; ownerUserId: string };
export function unpack(data: { pack: Pack }) {
  const p = data.pack;
  if (
    !p ||
    !p.packId ||
    typeof p.name !== 'string' ||
    !Array.isArray(p.npcs) ||
    p.npcs.length < MIN_NPCS ||
    p.npcs.length > MAX_NPCS ||
    !p.npcs.every((n) => typeof n?.name === 'string')
  )
    throw Error();
  return {
    ...p,
    npcs: p.npcs.map(({ name, role, personality, avatar }) => ({
      name,
      role: role || '',
      personality: personality || '',
      avatar: avatar || '',
    })),
  };
}
export const blankRow = (): NpcRow => ({ name: '', role: '', personality: '', avatar: '' });
export function rosterIssues(npcs: NpcRow[]) {
  const seen = new Map<string, number>();
  return npcs.map(({ name }, i) => {
    const value = name.trim();
    if (!value) return '请填昵称';
    if (seen.has(value)) return '与第 ' + seen.get(value) + ' 人重名';
    seen.set(value, i + 1);
    return '';
  });
}
export function cleanRows(npcs: NpcRow[]) {
  return npcs.map((n) => ({
    name: n.name.trim(),
    role: n.role || undefined,
    personality: n.personality || undefined,
    avatar: n.avatar || undefined,
  }));
}
