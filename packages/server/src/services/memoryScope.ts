import type { GameLocale } from '@furball/shared';

// Existing Chinese records retain their key. Never borrow another language's
// free text to fill an empty result. The public graph has its own stable IDs.
export function memoryKey(archetype: string, locale: GameLocale = 'zh') {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(archetype)) throw new Error('Invalid memory identity');
  if (locale === 'zh') return archetype;
  if (locale === 'en' || locale === 'ja' || locale === 'ko') return archetype + '@' + locale;
  throw new Error('Invalid memory locale');
}

export function roundNote(locale: GameLocale, round: number, other?: string, self = false) {
  switch (locale) {
    case 'en':
      return (
        'Round ' +
        round +
        ': ' +
        (self ? 'I was voted out.' : other ? other + ' was voted out. I survived.' : 'No one was voted out.')
      );
    case 'ja':
      return (
        '第' +
        round +
        'ラウンド。' +
        (self
          ? '私は投票で退場した。'
          : other
            ? other + 'が投票で退場し、私は残った。'
            : '投票による退場者はいなかった。')
      );
    case 'ko':
      return (
        round +
        '라운드. ' +
        (self
          ? '나는 투표로 탈락했다.'
          : other
            ? other + ' 탈락. 나는 살아남았다.'
            : '투표로 탈락한 사람은 없었다.')
      );
    default:
      return (
        '第' +
        round +
        '轮会议，' +
        (self ? '我被同事们投票开除了。' : other ? other + '被投票开除，我留下了。' : '无人被投票开除。')
      );
  }
}
