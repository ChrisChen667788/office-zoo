import { expect, it } from 'vitest';
import { mixRain } from '../rideMix';

it('lowers only the bed and restores exactly after overlapping waits', () => {
  const bed = { volume: 1, muted: false } as HTMLAudioElement;
  for (let n = 0; n < 20; n++) {
    expect(mixRain(bed, true)).toBe(0.32);
    expect(mixRain(bed, true)).toBe(0.32);
    expect(mixRain(bed, false)).toBe(1);
    expect(bed.muted).toBe(false);
  }
});
it.each([true, false])('mutes the bed on a locked volume control (throws %s)', (throws) => {
  const bed = Object.defineProperty({ muted: false }, 'volume', {
    get: () => 1,
    set: () => { if (throws) throw new Error('hardware'); },
  }) as HTMLAudioElement;
  expect(mixRain(bed, true)).toBe(0);
  expect(bed.muted).toBe(true);
  expect(mixRain(bed, false)).toBe(1);
  expect(bed.muted).toBe(false);
});
