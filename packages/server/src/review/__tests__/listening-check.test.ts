import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { record, fresh, type Pass } from '../listening';
import { inspectListening } from '../listening-check';

function example(i: number, automated = false) {
  const a: Pass = { ...fresh(), spans: [[0, 180]], ended: true, recall: 'said' };
  return record(i, 180, [a, { ...a, recall: 'none' }], (i % 3) as 0 | 1 | 2, automated);
}
describe('E1 | internal evidence checks on fabricated fixtures', () => {
  it('balances a full sample without inferring a punchline from a spoken response', () => {
    const files = Array.from({ length: 24 }, (_, i) => example(i + 1));
    const result = inspectListening(files.reverse());
    expect(result).toMatchObject({
      status: 'manual-review',
      finished: 24,
      firstSet: 12,
      firstMix: 12,
      missing: [],
      interrupted: [],
      eligibleForRelease: false,
      specificRecallVerified: null,
      preference: { set: 8, mix: 8, tie: 8 },
    });
    expect(result.setRecallToListenFor).toEqual(Array.from({ length: 12 }, (_, i) => i * 2 + 1));
  });
  it('keeps gaps, breaks and playback problems separate from choices', () => {
    const file = example(1);
    file.takes[0].errors = 1;
    const gap = record(4, 180, [{ ...fresh(), stoppedAt: 2000, spans: [[0, 2]] }], null, false);
    const x = inspectListening([gap, file]);
    expect(x).toMatchObject({ status: 'incomplete', interrupted: [4], finished: 1, followUp: [1] });
    expect(x.missing.length).toBe(22);
    expect(x.missing).not.toContain(4);
    expect(x.preference).toEqual({ mix: 1, set: 0, tie: 0 });
  });
  it('refuses repeated sessions, automation, mixed runtimes and malformed evidence', () => {
    const raw = example(1);
    for (const f of [
      [],
      [raw, raw],
      [raw, example(2, true)],
      [raw, { ...example(2), durationMs: 182000 }],
      Array(25).fill(raw),
      [null],
      [{ ...raw, notes: 'private' }],
      [{ ...raw, slot: 2 }],
      [{ ...raw, preference: null }],
      [{ ...raw, takes: [raw.takes[0]] }],
    ]) {
      expect(() => inspectListening(f)).toThrow();
    }
  });
  it.each([
    { playedMs: 1000 },
    { atEnd: false },
    { stoppedAtMs: 5 },
    { coverage90: false },
    { exitWishMs: 180001 },
    { recall: 'pending' },
    { backgrounds: -1 },
    { validStart: false },
    { email: 'private' },
  ])('refuses inconsistent takes %o', (change) => {
    const x = example(1);
    Object.assign(x.takes[0], change);
    expect(() => inspectListening([x])).toThrow();
  });
  it('reads only bounded regular files, suppresses sensitive input on error and allows clean retry', () => {
    const pwd = fileURLToPath(new URL('../../../../../', import.meta.url));
    const script = fileURLToPath(new URL('../../scripts/listening-check.ts', import.meta.url));
    const d = mkdtempSync(join(tmpdir(), 'listen-test-'));
    const path = join(d, 'private-slot.json'),
      link = join(d, 'alias.json');
    const execute = (file: string) => {
      try {
        execFileSync(process.execPath, ['--import', 'tsx', script, file], {
          cwd: pwd,
          stdio: 'pipe',
          timeout: 10000,
        });
      } catch (e) {
        const r = e as { status: number; stdout: Buffer; stderr: Buffer };
        expect(String(r.stderr) + String(r.stdout)).not.toMatch(/private-slot|sensitive/);
        return r.status;
      }
      return 0;
    };
    try {
      writeFileSync(path, 'sensitive');
      expect(execute(path)).toBe(2);
      writeFileSync(path, JSON.stringify(example(1, true)));
      expect(execute(path)).toBe(2);
      writeFileSync(path, JSON.stringify(example(1)) + ' '.repeat(16384));
      expect(execute(path)).toBe(2);
      writeFileSync(path, JSON.stringify(example(1)));
      symlinkSync(path, link);
      expect(execute(link)).toBe(2);
      expect(execute(path)).toBe(1);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  }, 20000);
});
