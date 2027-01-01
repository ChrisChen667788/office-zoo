import { it, expect } from 'vitest';
import { ROLE_LABELS } from '../../../constants/roles';
import { GAME_PHASES } from '../../../constants/gamePhases';
import { seatRole, joinError, seatReceipt, phaseName } from '../seatText';
import { roomText } from '../relationshipModel';
it.each(['zh-CN', 'en-US', 'ja-JP', 'ko-KR'] as const)(
  'labels every seat and phase, failures and private roles in %s',
  (locale) => {
    const { t } = roomText(locale);
    const labels = Object.keys(ROLE_LABELS).map((id) => seatRole(t, id));
    expect(new Set(labels).size).toBe(Object.keys(ROLE_LABELS).length);
    const phases = Object.entries(GAME_PHASES).map(([id, p]) => phaseName(t, id, p.label));
    expect(new Set(phases).size).toBe(Object.keys(GAME_PHASES).length);
    const notices = [
      joinError(t, 'seats_full'),
      joinError(t, 'seat_taken'),
      joinError(t, 'role_taken'),
      seatReceipt(t, 'vote', 'invalid_target'),
      seatReceipt(t, 'speech', 'already_spoken'),
    ];
    expect(notices[0]).not.toBe(notices[1]);
    expect(seatRole(t, 'unknown_role')).not.toContain('unknown_role');
    if (locale === 'en-US') expect([...phases, ...labels, ...notices].join('')).not.toMatch(/[一-龥]/);
  },
);
