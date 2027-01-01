import { expect, it } from 'vitest';
import { diagnose } from '../diagnosis';
import type { CapabilityReport, CapabilityId } from '@furball/shared';
const draft = {
  custom: true,
  address: 'https://private.example/v1',
  hosted: false,
  model: 'PRIVATE',
  hasKey: true,
};
it.each([
  ['network', 'offline'],
  ['key_rejected', 'auth'],
  ['quota', 'limit'],
  ['site_unreachable', 'site'],
  ['model_not_found', 'model'],
  ['host_not_allowed', 'blocked'],
  ['timeout', 'slow'],
  ['unknown PRIVATE', 'unknown'],
])('maps %s without echoing provider text', (reason, code) => {
  const out = diagnose({ ...draft, reason });
  expect(out.code).toBe(code);
  expect(JSON.stringify(out)).not.toMatch(/private/i);
});
it.each([
  'https://name:PRIVATE@host/v1',
  'https://example/?PRIVATE',
  'file:///PRIVATE',
  'bad address',
  'https://example/v1/chat/completions',
])('rejects malformed or credential-bearing endpoints %#', (address) => {
  const out = diagnose({ ...draft, address });
  expect(out.code).toBe('address');
  expect(JSON.stringify(out)).not.toContain('PRIVATE');
});
it.each(['http://localhost:11434/v1', 'http://127.0.0.1:1234', 'https://192.168.0.1', 'http://[::1]'])(
  'distinguishes hosted from local %#',
  (address) => {
    expect(diagnose({ ...draft, address, hosted: true }).code).toBe('blocked');
    expect(diagnose({ ...draft, address }).code).toBe('ready');
  },
);
it.each(['format', 'roleplay', 'speed', 'concurrency', 'tts'] as CapabilityId[])(
  'reports measured %s problems',
  (id) => {
    const report: CapabilityReport = {
      v: 1,
      overall: 'fail',
      model: 'PRIVATE',
      provider: 'PRIVATE',
      source: 'byok',
      totalMs: 4,
      checkedAt: 1,
      items: [
        { id: 'connect', level: 'required', status: 'pass', ms: 0 },
        { id, status: 'fail', level: 'optional', reason: 'PRIVATE', ms: NaN },
      ],
    };
    const out = diagnose({ ...draft, report, cached: true });
    expect(out.times).toEqual([{ title: '连接', ms: 0 }]);
    expect(out.cached).toBe(true);
    expect(out.code).toBe(
      (
        { format: 'format', roleplay: 'acting', speed: 'slow', concurrency: 'busy', tts: 'voice' } as Record<
          string,
          string
        >
      )[id],
    );
    expect(JSON.stringify(out)).not.toContain('PRIVATE');
  },
);
it('keeps an unknown report distinct from success', () => {
  expect(diagnose({ ...draft, hasKey: false }).code).toBe('setup');
  expect(diagnose({ ...draft, listed: false }).code).toBe('model');
  expect(diagnose({ ...draft, reason: 'error' }).code).toBe('unknown');
});

it.each([
  'http://localhost:0',
  'http://host:65536/v1',
  'https://[::1]:0',
  'http://host:nope',
  'http://host:/v1',
])('locates an invalid port in %s', (address) => {
  expect(diagnose({ ...draft, address })).toMatchObject({ target: 'address', code: 'port' });
});
it.each([
  ['network', 'address', 'offline'],
  ['key_rejected', 'key', 'auth'],
  ['vote_format', 'model', 'format'],
  ['empty', 'model', 'empty'],
  ['timeout', 'model', 'slow'],
  ['quota', 'provider', 'limit'],
])('points %s to the right field', (reason, target, code) => {
  expect(diagnose({ ...draft, reason })).toMatchObject({ target, code });
});
