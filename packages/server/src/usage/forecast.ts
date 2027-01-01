import { cost, unknown, type Snapshot } from './ledger';

// Read only. No reservation, billing event or retry is caused by a forecast.
// Counts are host API attempts, never vendor credits or speech minutes.
export function forecast(data: Snapshot, requested: number) {
  if (!Number.isSafeInteger(requested) || requested < 0 || requested > 100000)
    throw Error('Invalid call count');
  const w = data.windows[0];
  if (!w) throw Error('No accounting window');
  const rows = data.entries.filter((e) => e.windowId === w.id);
  const held = rows.filter((e) => e.decision !== 'released').length;
  const remaining = Math.max(0, w.plan.limit - held);
  const unresolved = data.entries.filter((e) => unknown(e, data.at));
  const pending = rows.filter((e) => !e.result && !e.decision && !unknown(e, data.at)).length;
  const stale =
    !Number.isSafeInteger(data.at) ||
    data.at < w.started ||
    !Number.isFinite(Date.parse(w.plan.until)) ||
    data.at >= Date.parse(w.plan.until);
  const quota = rows.some((e) => e.result?.outcome === 'quota2056');
  const state = !requested
    ? 'local'
    : stale
      ? 'closed'
      : unresolved.length
        ? 'review'
        : quota
          ? 'paused'
          : requested > remaining
            ? 'exhausted'
            : 'fits';
  return {
    window: w.id,
    until: w.plan.until,
    limit: w.plan.limit,
    held,
    pending,
    remaining,
    requested,
    state,
    review: unresolved.length,
    latestReviewId: unresolved[0]?.id ?? null,
    leftAfter: state === 'fits' ? remaining - requested : state === 'local' ? remaining : null,
  };
}

// A read-only receipt by host-local row number. Never expose raw jobs, user
// labels, per-session references, provider request IDs or any voice content.
export function statement(data: Snapshot, id: number) {
  const row = data.entries.find((item) => item.id === id);
  if (!Number.isSafeInteger(id) || id <= 0 || !row) throw Error('Missing entry');
  const period = data.windows.find((w) => w.id === row.windowId);
  if (!period) throw Error('Missing window');
  const { source, estimate } = cost(row, period);
  const state = row.decision ?? (unknown(row, data.at) ? 'review' : row.result ? 'reported' : 'pending');
  return {
    id,
    window: row.windowId,
    state,
    mode: row.request.mode,
    task: row.request.task,
    attempt: row.request.attempt,
    payer: 'host',
    heldCalls: row.decision === 'released' ? 0 : 1,
    result: row.result?.outcome ?? null,
    billedCharacters: row.result?.billed ?? null,
    audioMs: row.result?.audioMs ?? null,
    priceSource: source,
    estimateMicroCny: estimate,
    confirmedMicroCny: row.decision === 'released' ? 0 : row.actual,
    related: data.entries
      .filter((item) => item.request.job === row.request.job && item.windowId === row.windowId)
      .map((item) => item.id)
      .sort((a, b) => a - b),
  };
}
