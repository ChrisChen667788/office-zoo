import { describe, expect, it } from 'vitest';
import { choices, exitText } from '../exitText';

describe('local issue export', () => {
  it('allows only the selected category and an explicit scene opt-in', () => {
    for (const [id, label] of choices) {
      expect(exitText(id, false)).toEqual('问题类型　' + label);
      expect(exitText(id, true)).toEqual('问题类型　' + label + '\n场景　《晚班车》');
      for (const bad of [1, 'true', {}, ['yes'], undefined])
        expect(exitText(id, bad)).toEqual(exitText(id, false));
    }
  });
  it('never echoes user text or converts arbitrary objects', () => {
    for (const v of [
      'identity\nname',
      'identity ',
      '',
      'persist:person',
      '__proto__',
      1,
      null,
      {},
      ['persist'],
      {
        toString() {
          throw Error();
        },
      },
    ]) {
      expect(exitText(v, true)).toBe('');
    }
  });
});
