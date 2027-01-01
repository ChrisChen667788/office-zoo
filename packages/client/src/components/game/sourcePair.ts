import { ROOM_RECTS } from '@furball/shared';
import type { SpeechItem } from '../../stores/gameStore';

type Reference = NonNullable<SpeechItem['evidence']>[number];
type PublicLine = Pick<SpeechItem, 'playerId' | 'playerName' | 'text' | 'round'>;
export type Pair = {
  a: PublicLine;
  b: PublicLine;
  first: number;
  second: number;
  ref: Reference;
  gameId: string;
};
function publicLine(s: SpeechItem): PublicLine {
  return { playerId: s.playerId, playerName: s.playerName, text: s.text, round: s.round };
}
function usable(s: SpeechItem) {
  return s.playerId && s.playerName && s.text?.trim() && Number.isSafeInteger(s.round) && s.round! > 0;
}
// Accept a truncated quote only if it identifies one complete, earlier public
// statement by that seat. Never resolve by nickname or hidden role.
export function sourcePair(
  history: readonly SpeechItem[],
  second: number,
  ref: Reference,
  gameId: string,
): Pair | null {
  const b = history[second];
  if (
    !gameId ||
    !b ||
    !usable(b) ||
    !Number.isSafeInteger(second) ||
    !b.evidence?.some(
      (r) =>
        r.refToPlayerId === ref.refToPlayerId &&
        r.refToPlayerName === ref.refToPlayerName &&
        r.kind === ref.kind &&
        r.refToTextSnippet === ref.refToTextSnippet,
    )
  )
    return null;
  const quote = ref.refToTextSnippet;
  if (!quote?.trim() || quote === '…' || b.playerId === ref.refToPlayerId) return null;
  let first = -1;
  for (let i = second - 1; i >= 0; i--) {
    const s = history[i];
    if (s.round !== b.round) break;
    if (!usable(s) || s.playerId !== ref.refToPlayerId || s.playerName !== ref.refToPlayerName) continue;
    if (s.text !== quote && !(quote.endsWith('…') && s.text.startsWith(quote.slice(0, -1)))) continue;
    if (first >= 0) return null;
    first = i;
  }
  if (first < 0) return null;
  return {
    a: publicLine(history[first]),
    b: publicLine(b),
    first,
    second,
    gameId,
    ref: {
      refToPlayerId: ref.refToPlayerId,
      refToPlayerName: ref.refToPlayerName,
      refToTextSnippet: ref.refToTextSnippet,
      kind: ref.kind,
    },
  };
}
export function stillVisible(pair: Pair, history: readonly SpeechItem[], gameId: string) {
  const live = sourcePair(history, pair.second, pair.ref, gameId);
  return live !== null && JSON.stringify(live) === JSON.stringify(pair);
}
export const fields = ['time', 'place'] as const;
export type Field = (typeof fields)[number];
// Only the witness's own complete board sentence is machine-readable.
// Never parse a quoted phrase, user question, prediction or negated assertion.
function claim(line: string) {
  if (!line || line.length > 260) return null;
  const stripped = line
    .replace(/^@[^，「」\n]{1,20}，你说「[^「」\n]{1,64}」/u, '')
    .replace(
      /^(?:我记得，|同一刻，|我的记录在这儿。|我再补个时间。|正好，我也记了这里。|我看到的这一幕呢？)/u,
      '',
    );
  const sentence = stripped.split('。', 1)[0] + '。';
  if (!stripped.startsWith(sentence) || /[否不未没假请逼强迫难道]/u.test(sentence)) return null;
  const rest = stripped.slice(sentence.length);
  if (rest && !/^[^。？！「」!?\n]{1,48}？$/u.test(rest)) return null;
  const m =
    /^(刚开局|第[0-9]{1,3}秒)，([\p{Script=Han}A-Za-z0-9]{1,10}?)在([\p{Script=Han}A-Za-z0-9]{1,12})。$/u.exec(
      sentence,
    );
  if (m && ROOM_RECTS.some((r) => r.id === m[3])) return { time: m[1], person: m[2], place: m[3], sentence };
  const start =
    /^(?:我留意了一下工位图|先对一下时间|我只说我看到的|有个细节我没想通)，这轮刚开始时，图上([\p{Script=Han}A-Za-z0-9]{1,10})还在([\p{Script=Han}A-Za-z0-9]{1,12})。$/u.exec(
      sentence,
    );
  return start && ROOM_RECTS.some((r) => r.id === start[2])
    ? { time: '刚开局', person: start[1], place: start[2], sentence }
    : null;
}
export function checkField(line: string, field: unknown) {
  if (field !== 'time' && field !== 'place') return null;
  return claim(line)?.[field] ?? null;
}

// A shared label alone doesn't establish identity. Ignore position, role,
// faction and private events. Never infer that either statement is true.
export function compareClaims(pair: Pair, roster: readonly { id: string; name: string }[]) {
  const rows = [claim(pair.a.text), claim(pair.b.text)] as const;
  const [a, b] = rows;
  const resolve = (person: string) => {
    if (/^(?:他|她|我|你|他们|她们|大家|有人|谁|自己|对方|那个人)$/.test(person)) return;
    const matches = roster.filter((r) => r.name === person);
    const id = matches[0]?.id;
    return id && matches.length === 1 && roster.filter((r) => r.id === id).length === 1 ? id : undefined;
  };
  function scope() {
    if (!a || !b) return 'incomplete';
    const left = resolve(a.person),
      right = resolve(b.person);
    if (!left || !right) return 'unresolved';
    if (left !== right) return 'different';
    if (a.time !== b.time) return 'later';
    return a.place === b.place ? 'same' : 'split';
  }
  return { rows, scope: scope() };
}
