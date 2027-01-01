import { forecast } from './forecast';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  startWindow,
  reserve,
  finish,
  reconcile,
  cost,
  snapshot,
  unknown,
  type Snapshot,
  type Ticket,
  type Result,
} from './ledger';

export function present(data: Snapshot) {
  const linked = new Set(data.linked);
  const windows = new Map(data.windows.map((w) => [w.id, w]));
  return {
    preview: forecast(data,1),
    at: data.at,
    windows: data.windows,
    rows: data.entries.map((entry) => {
      const period = windows.get(entry.windowId);
      if (!period) throw new Error('Missing period');
      return {
        ...entry,
        linked: linked.has(entry.id),
        ...cost(entry, period),
        hold: unknown(entry, data.at),
      };
    }),
  };
}
export function renderReport(data: Snapshot, demo = false) {
  const template = readFileSync(new URL('./report.html', import.meta.url), 'utf8');
  const payload = JSON.stringify({ ...present(data), demo }).replaceAll('<', '\\u003c');
  return template.replace('<!--snapshot-->', () => payload);
}

// Synthetic data passes through the exact same persistence and reconciliation
// code as a real export. No AI client or local account is loaded for the demo.
export function example() {
  const dir = mkdtempSync(join(tmpdir(), 'zoo-sample-'));
  const now = Date.UTC(2026, 11, 27, 12, 30);
  let clock = now - 10 * 60000;
  let counter = 1000;
  const hex = (value: number) => value.toString(16).padStart(16, '0');
  const prices = [
    { source: 'subscription' as const, model: 'speech-2.8-hd' as const, date: '2026-12-01' },
    { source: 'metered' as const, model: 'gpt-4o-mini' as const, date: '2026-12-01', input: 4, output: 12 },
  ];
  function add(
    n: number,
    mode: Ticket['mode'],
    task: Ticket['task'],
    info: Result,
    model: Ticket['model'] = 'gpt-4o-mini',
    retry = false,
  ) {
    clock += 32000;
    if (!retry) counter++;
    const id = reserve(
      dir,
      {
        mode,
        task,
        model,
        attempt: retry ? 2 : 1,
        chars: task === 'TTS' ? 127 : null,
        session: hex(39887323 + n * 38639),
        job: hex(counter),
      },
      () => clock,
    );
    finish(dir, id, info);
    return id;
  }
  try {
    startWindow(dir, { limit: 5, prices, until: new Date(clock - 1).toISOString() }, true, clock - 3600000);
    clock -= 240000;
    add(6, 'check', 'TTS', { outcome: 'quota2056', elapsed: 214 }, 'speech-2.8-hd');
    clock += 240000;
    startWindow(dir, { limit: 18, prices, until: new Date(now + 7200000).toISOString() }, false, clock);
    add(1, 'bar', 'SPEECH', { outcome: 'ok', elapsed: 870, input: 161, output: 44 }, 'other');
    const billed = add(2, 'fired', 'CHAT_REPLY', {
      outcome: 'ok',
      elapsed: 1490,
      input: 480,
      output: 116,
      first: 328,
    });
    reconcile(dir, billed.id, billed.job, 'charged', 3312);
    add(2, 'fired', 'SCORING', { outcome: 'ok', elapsed: 719, input: 260, output: 32 });
    add(3, 'talkshow', 'CHAT_REPLY', { outcome: 'ok', elapsed: 2140, input: 810, output: 311 });
    add(3, 'talkshow', 'SUGGESTIONS', { outcome: 'ok', elapsed: 750, input: 357, output: 17 });
    add(4, 'talkshow', 'TTS', { outcome: 'ok', elapsed: 1910, audioMs: 30470, billed: 138 }, 'speech-2.8-hd');
    add(5, 'game', 'SPEECH', { outcome: 'ok', elapsed: 2130, input: 617, output: 211, first: 368 });
    const denied = add(5, 'game', 'VOTE', { outcome: 'rejected', elapsed: 118 });
    reconcile(dir, denied.id, denied.job, 'released');
    add(5, 'game', 'VOTE', { outcome: 'ok', elapsed: 780, input: 252, output: 18 }, 'gpt-4o-mini', true);
    add(5, 'game', 'TTS', { outcome: 'timeout', elapsed: 25000 }, 'speech-2.8-hd');
    return snapshot(dir, now);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
