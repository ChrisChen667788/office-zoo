import type { SpeechItem } from '../../stores/gameStore';
import type { roomText } from './relationshipModel';
type Seat = { id: string; name: string; isAlive: boolean };
type Translate = ReturnType<typeof roomText>['t'];
export function seatNumber(players: readonly { id: string }[], id: string) {
  const n = players.findIndex((p) => p.id === id);
  return n < 0 ? '' : String(n + 1).padStart(2, '0');
}
export function seatLabel(t: Translate, n: string) {
  return !n ? '' : t(n + ' 号', 'Seat ' + n, n + ' 番', n + '번');
}
export function ballotOptions(players: Seat[], candidates: string[], history: SpeechItem[], round: number) {
  const excerpt = new Map<string, string>();
  for (const s of history) if (s.round === round && s.text.trim()) excerpt.set(s.playerId, s.text.trim());
  return [...new Set(candidates)].flatMap((id) => {
    const p = players.find((p) => p.id === id);
    if (!p?.isAlive || id === 'skip') return [];
    const chars = Array.from(excerpt.get(id) ?? '');
    return [
      {
        id,
        name: p.name,
        number: seatNumber(players, id),
        quote: chars.slice(0, 54).join('') + (chars.length > 54 ? '…' : ''),
      },
    ];
  });
}
