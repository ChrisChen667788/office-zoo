import {
  ALL_PERSONALITIES,
  bondTier,
  type RelationEdge,
  type RelationKind,
  type BondTone,
  type Personality,
} from '@furball/shared';
import type { Locale } from '../../utils/i18n';
export type Entry = RelationEdge & { replayAvailable?: boolean };
type Four = [string, string, string, string];
const traits: Record<Personality, Four> = {
  social_butterfly: ['社牛', 'Socialite', '社交家', '마당발'],
  introvert: ['社恐', 'Introvert', '内向派', '내향인'],
  contrarian: ['杠精', 'Contrarian', '反対派', '반대파'],
  sycophant: ['舔狗', 'Flatterer', 'ごますり', '아부꾼'],
  passive_aggressive: ['阴阳人', 'Cynic', '皮肉屋', '냉소가'],
  hot_tempered: ['暴躁哥', 'Hothead', '短気者', '다혈질'],
  smooth_operator: ['老狐狸', 'Operator', '策士', '전략가'],
  workaholic: ['卷王', 'Workaholic', '仕事人', '일벌레'],
};
const action: Record<RelationKind, Four> = {
  backstab: ['背叛了', 'turned against', 'を裏切った', '배신'],
  voted_out: ['投票淘汰了', 'voted out', 'を投票で退場させた', '투표로 퇴장시킴'],
  framed: ['当众指认了', 'accused', 'を疑った', '공개 지목'],
  defended: ['替对方辩护', 'defended', 'をかばった', '변호'],
  saved: ['救下了', 'saved', 'を助けた', '구출'],
  allied_win: ['一起赢下对局', 'won together', 'と一緒に勝利', '공동 승리'],
};
const tier: Record<BondTone, Four> = {
  foe: ['世仇', 'Rivals', '宿敵', '숙적'],
  cold: ['记仇', 'Grudge', '遺恨', '앙금'],
  neutral: ['点头之交', 'Neutral', '顔見知り', '중립'],
  warm: ['有交情', 'Friends', '仲間', '동료'],
  ally: ['生死之交', 'Allies', '盟友', '동맹'],
};
export function roomText(locale: Locale) {
  const n = { 'zh-CN': 0, 'en-US': 1, 'ja-JP': 2, 'ko-KR': 3 }[locale];
  const t = (...labels: Four) => labels[n];
  const name = (id: string) =>
    Object.hasOwn(traits, id) ? traits[id as Personality][n] : t('未知', 'Unknown', '不明', '알 수 없음');
  const feeling = (score: number) => tier[bondTier(score).tone][n];
  function reason(e: Entry) {
    const a = name(e.aboutId),
      b = name(e.holderId),
      verb = action[e.lastKind][n];
    if (e.lastKind === 'allied_win')
      return t(a + '和' + b + verb, a + ' and ' + b + ' ' + verb, b + verb, a + ' · ' + b + ' ' + verb);
    return t(
      e.lastKind === 'defended' ? a + '为' + b + '辩护' : a + verb + b,
      a + ' ' + verb + ' ' + b,
      a + 'が' + b + verb,
      a + ' → ' + b + ' · ' + verb,
    );
  }
  return { t, name, feeling, reason };
}
export function parseEdges(data: unknown): Entry[] {
  const rows = (data as { edges?: unknown })?.edges;
  if (!Array.isArray(rows)) throw new Error('missing relationships');
  const seen = new Set<string>();
  for (const e of rows) {
    if (
      !e ||
      !ALL_PERSONALITIES.includes(e.holderId) ||
      !ALL_PERSONALITIES.includes(e.aboutId) ||
      e.holderId === e.aboutId ||
      !Number.isInteger(e.score) ||
      Math.abs(e.score) > 100 ||
      !Number.isInteger(e.count) ||
      e.count < 1 ||
      !Number.isFinite(e.lastTs) ||
      !Number.isFinite(new Date(e.lastTs).getTime()) ||
      !Object.hasOwn(action, e.lastKind)
    )
      throw new Error('invalid relationship');
    const id = e.holderId + '>' + e.aboutId;
    if (seen.has(id)) throw new Error('duplicate');
    seen.add(id);
  }
  return [...rows].sort((a, b) => Math.abs(b.score) - Math.abs(a.score) || b.lastTs - a.lastTs);
}
export function signed(n: number) {
  return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
}
export function replayPath(e: Entry) {
  return e.replayAvailable === true &&
    typeof e.lastGameId === 'string' &&
    /^game_[A-Za-z0-9_-]{1,96}$/.test(e.lastGameId)
    ? '/result/' + e.lastGameId
    : null;
}
