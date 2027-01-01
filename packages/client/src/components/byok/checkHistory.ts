import { CAPABILITY_LEVELS, CAPABILITY_REASON_ZH, overallOf, type CapabilityReport } from '@furball/shared';

export function reasonLabel(value: string) {
  return Object.prototype.hasOwnProperty.call(CAPABILITY_REASON_ZH, value)
    ? CAPABILITY_REASON_ZH[value]
    : '未识别的响应';
}

// Untrusted proxies can return a success status with an incomplete or inconsistent body.
export function verifiedReport(report?: CapabilityReport | null): CapabilityReport | undefined {
  if (
    !report ||
    !Array.isArray(report.items) ||
    !['pass', 'warn', 'fail', 'incomplete'].includes(report.overall)
  )
    return;
  const seen = new Set<string>();
  for (const row of report.items) {
    if (
      !row ||
      !Object.prototype.hasOwnProperty.call(CAPABILITY_LEVELS, row.id) ||
      seen.has(row.id) ||
      !['pass', 'warn', 'fail', 'error', 'unknown', 'skipped'].includes(row.status)
    )
      return;
    seen.add(row.id);
  }
  const items = report.items.map((row) => ({
    ...row,
    level: CAPABILITY_LEVELS[row.id],
    reason: row.reason
      ? typeof row.reason === 'string' &&
        Object.prototype.hasOwnProperty.call(CAPABILITY_REASON_ZH, row.reason)
        ? row.reason
        : 'unknown'
      : undefined,
  }));
  const computed = overallOf(items);
  const missing = Object.entries(CAPABILITY_LEVELS).some(
    ([id, level]) => level === 'required' && !seen.has(id),
  );
  const overall =
    report.overall === 'fail' || computed === 'fail'
      ? 'fail'
      : missing || computed === 'incomplete' || report.overall === 'incomplete'
        ? 'incomplete'
        : computed === 'warn'
          ? 'warn'
          : report.overall;
  return { ...report, overall, items };
}

type Outcome = '通过' | '未通过或未测完' | '超时';
export type Sample = { seq: number; ms: number; outcome: Outcome };
export function recordCheck(
  previous: Sample[],
  ms: number,
  report?: CapabilityReport,
  reason?: string,
): Sample[] {
  const timedOut =
    reason === 'timeout' || report?.items.some((row) => row.status !== 'pass' && row.reason === 'timeout');
  const passed = report?.overall === 'pass' && !reason;
  const outcome: Outcome = timedOut ? '超时' : passed ? '通过' : '未通过或未测完';
  const seq = (previous.at(-1)?.seq ?? 0) + 1;
  return [...previous.slice(-19), { seq, ms: Math.max(0, Math.round(ms)), outcome }];
}
export function summary(history: Sample[]) {
  return Array.from(new Set(history.map((s) => s.outcome)), (outcome) => {
    const values = history
      .filter((s) => s.outcome === outcome)
      .map((s) => s.ms)
      .sort((a, b) => a - b);
    const percentile = (p: number) => values[Math.ceil(values.length * p) - 1];
    return { outcome, count: values.length, p50: percentile(0.5), p95: percentile(0.95) };
  });
}
