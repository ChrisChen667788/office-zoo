import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { example, renderReport, present } from '../report';
import { traceLines } from '../traces';
import { anonymousId, ledgerName, startWindow, reserve, snapshot, finish } from '../ledger';

it('exports a standalone demo with synthetic prices, separate actual charges and unknowns', () => {
  const data = example(),
    view = present(data),
    html = renderReport(data, true);
  expect(view.rows).toHaveLength(11);
  expect(view.rows.filter((e) => e.hold)).toHaveLength(1);
  expect(view.rows.filter((e) => e.actual !== null)).toHaveLength(1);
  expect(view.rows.filter((e) => e.decision === 'released')).toHaveLength(1);
  expect(view.rows.filter((e) => e.estimate !== null)).toHaveLength(6);
  expect(html).toContain('"demo":true');
  expect(html).not.toContain('<!--snapshot-->');
  expect(html).not.toMatch(/<script [^>]*src=|https?:\/\//);
  expect(html).toContain("default-src 'none'");
});
it('regroups retries without serializing raw sessions, job ids, custom attributes or prompts to OTLP', () => {
  const data = example();
  const raw = traceLines(data);
  for (const e of data.entries) {
    expect(raw).not.toContain(e.request.session);
    expect(raw).not.toContain(e.request.job);
  }
  const spans = raw
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line).resourceSpans[0].scopeSpans[0].spans[0]);
  expect(spans).toHaveLength(11);
  expect(spans[1].traceId).toMatch(/^[0-9a-f]{32}$/);
  expect(spans[1].traceId).toBe(spans[2].traceId);
  expect(spans[1].spanId).not.toBe(spans[2].spanId);
  expect(spans[0].status.code).toBe(2);
  expect(raw).toBe(traceLines(data));
  expect(raw).not.toMatch(/prompt|url|audio_file|completion|gen_ai|apiKey/);
});
it('rejects corrupt or unapproved fields before rendering traces and HTML', () => {
  const dir = mkdtempSync(join(process.env.FURBALL_TEST_DATA_DIR!, 'view-'));
  startWindow(dir, { limit: 5, until: new Date(Date.now() + 100000).toISOString() }, true);
  const ref = reserve(dir, {
    mode: 'talkshow',
    session: anonymousId(),
    task: 'TTS',
    job: anonymousId(),
    model: 'speech-2.8-hd',
    chars: 301,
    attempt: 1,
  });
  expect(traceLines(snapshot(dir))).toBe('');
  finish(dir, ref, { outcome: 'ok', elapsed: 100 });
  const db = new DatabaseSync(join(dir, ledgerName));
  try {
    db.exec("UPDATE calls SET request=json_set(request,'$.raw','</script><script>')");
  } finally {
    db.close();
  }
  expect(() => snapshot(dir)).toThrow();
});
