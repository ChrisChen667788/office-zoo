const styles = ['alibaba', 'pua', 'posh', 'direct'] as const;
type Style = (typeof styles)[number];
type Summary = {
  counts: Record<Style, number>;
  dominantStyle: Style | null;
  dominantLabel: string | null;
  total: number;
};

export interface WeeklyPreferences extends Summary {
  events: { style: Style; ts: number }[];
  recent?: (Summary & { windowDays: number; differsFromAllTime: boolean }) | null;
}

function validSummary(value: Summary) {
  return (
    value &&
    value.counts &&
    styles.every((k) => Number.isSafeInteger(value.counts[k]) && value.counts[k] >= 0) &&
    styles.reduce((n, k) => n + value.counts[k], 0) === value.total &&
    (value.dominantStyle === null || styles.includes(value.dominantStyle)) &&
    (value.dominantLabel === null || typeof value.dominantLabel === 'string')
  );
}

// Like responses and older servers may omit the activity history.
export async function readPreferences(response: Response): Promise<WeeklyPreferences> {
  if (!response.ok) throw new Error('weekly preferences unavailable');
  const data = (await response.json()) as WeeklyPreferences;
  if (
    !validSummary(data) ||
    (data.events !== undefined &&
      (!Array.isArray(data.events) ||
        data.events.some(
          (e) =>
            !e ||
            !styles.includes(e.style) ||
            !Number.isSafeInteger(e.ts) ||
            !Number.isFinite(new Date(e.ts).getTime()),
        ))) ||
    (data.recent != null && (!validSummary(data.recent) || !Number.isSafeInteger(data.recent.windowDays)))
  ) {
    throw new Error('invalid weekly preferences');
  }
  return { ...data, events: data.events ?? [] };
}
