const actions = [
  'unsent',
  'sent',
  'restored',
  'timeout',
  'offline',
  'joined',
  'check',
  'unknown',
  'expired',
  'busy',
  'received',
  'rejected',
  'retry',
  'unavailable',
] as const;
export type Stage = (typeof actions)[number];
export type EventRow = { step: number; second: number; state: Stage; focus: 'entry' | 'action' | 'table' };
export function addEvent(
  rows: EventRow[],
  state: Stage,
  elapsedMs: number,
  focus: EventRow['focus'],
): EventRow[] {
  if (!actions.includes(state) || !['entry', 'action', 'table'].includes(focus)) return rows;
  const last = rows.at(-1);
  // Initial join may deliver two state snapshots before React commits the first.
  if (last?.state === 'restored' && state === 'restored') return rows;
  const second = Math.max(
    last?.second ?? 0,
    Math.min(86400, Number.isFinite(elapsedMs) ? Math.floor(elapsedMs / 1000) : 0),
  );
  return [...rows.slice(-15), { step: (last?.step ?? 0) + 1, second, state, focus }];
}
// Only local event order and coarse elapsed seconds, never raw socket payloads.
export function receiptFile(rows: EventRow[]) {
  const events = rows
    .slice(-16)
    .filter(
      (e) =>
        actions.includes(e.state) &&
        ['entry', 'action', 'table'].includes(e.focus) &&
        Number.isSafeInteger(e.step) &&
        Number.isSafeInteger(e.second),
    )
    .map(({ step, second, state, focus }) => ({ step, second, state, focus }));
  return JSON.stringify({ format: 'oz-guest-1', events }, null, 2);
}
export function checkResult(raw: unknown) {
  return raw === 'received' || raw === 'expired' || raw === 'unknown' || raw === 'busy'
    ? raw
    : 'unavailable';
}

export const logByteLimit = 8 * 1024;
export const comparisonLimit = 3;

// Read a diagnostic trace, never a receipt. No service call, ID or arbitrary labels.
export function parseTrace(raw: string): EventRow[] | null {
  if (!raw || raw.length > logByteLimit) return null;
  try {
    const data = JSON.parse(raw);
    if (
      data?.format !== 'oz-guest-1' ||
      Object.keys(data).length !== 2 ||
      !Array.isArray(data.events) ||
      !data.events.length ||
      data.events.length > 16
    )
      return null;
    const rows: EventRow[] = [];
    for (const e of data.events) {
      if (
        !e ||
        Object.keys(e).length !== 4 ||
        !actions.includes(e.state) ||
        !['entry', 'action', 'table'].includes(e.focus) ||
        !Number.isSafeInteger(e.step) ||
        e.step < 1 ||
        e.step > 1000000 ||
        !Number.isSafeInteger(e.second) ||
        e.second < 0 ||
        e.second > 86400
      )
        return null;
      const prev = rows.at(-1);
      if (prev && (e.step !== prev.step + 1 || e.second < prev.second)) return null;
      rows.push({ step: e.step, second: e.second, state: e.state, focus: e.focus });
    }
    return rows;
  } catch {
    return null;
  }
}

export function traceStats(rows: EventRow[]) {
  const count = (stage: Stage) => rows.filter((row) => row.state === stage).length;
  const last = rows.at(-1);
  return {
    sends: count('sent') + count('retry'),
    checks: count('check'),
    seconds: (last?.second ?? 0) - (rows[0]?.second ?? 0),
    partial: !!rows.length && (rows[0].step !== 1 || rows[0].state === 'restored'),
  };
}
