import { expect, it } from 'vitest';
import type { CapabilityReport, CapabilityItem } from '@furball/shared';
import { recordCheck, reasonLabel, verifiedReport, summary, type Sample } from '../checkHistory';
import { diagnose } from '../diagnosis';

const connect: CapabilityItem = { id: 'connect', level: 'required', status: 'pass', ms: 10 };
const data = (...items: CapabilityItem[]): CapabilityReport => ({
  v: 1,
  source: 'byok',
  model: 'demo',
  provider: 'sample',
  totalMs: 20,
  checkedAt: 0,
  overall: 'pass',
  items: [connect, ...items],
});
const draft = { custom: false, hosted: false, model: 'demo', address: '', hasKey: true };

it('requires each mandatory step once and rejects false passes', () => {
  expect(verifiedReport(data(connect))).toBeUndefined();
  expect(verifiedReport(data())?.overall).toBe('incomplete');
  expect(diagnose({ ...draft, report: data() }).code).not.toBe('passed');
  const report = verifiedReport(
    data(
      { ...connect, id: 'roleplay', level: 'optional', reason: 'quota', status: 'error' },
      { ...connect, id: 'format', ms: 0, status: 'skipped' },
    ),
  );
  expect(report?.overall).toBe('incomplete');
  expect(diagnose({ ...draft, report })).toMatchObject({
    code: 'limit',
    times: [
      { title: '连接', ms: 10 },
      { title: '扮演', ms: 10 },
    ],
  });
});
it('discards unknown diagnostic strings before caching or rendering', () => {
  const r = verifiedReport(data({ ...connect, id: 'roleplay', status: 'error', reason: 'PRIVATE' }));
  expect(JSON.stringify(r)).not.toContain('PRIVATE');
  expect(reasonLabel('constructor')).toBe('未识别的响应');
});
it('separates elapsed times and retains only the latest 20 samples', () => {
  let h: Sample[] = [];
  for (let n = 1; n <= 21; n++) h = recordCheck(h, n, data());
  h = recordCheck(h, 8111, undefined, 'timeout');
  h = recordCheck(h, 200, undefined, 'PRIVATE');
  expect(h).toHaveLength(20);
  expect(h.at(-1)?.seq).toBe(23);
  expect(summary(h)).toEqual([
    { outcome: '通过', count: 18, p50: 12, p95: 21 },
    { outcome: '超时', count: 1, p50: 8111, p95: 8111 },
    { outcome: '未通过或未测完', count: 1, p50: 200, p95: 200 },
  ]);
  expect(JSON.stringify(h)).not.toContain('PRIVATE');
});
