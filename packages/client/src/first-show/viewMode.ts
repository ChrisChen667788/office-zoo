export const levels = ['film', 'still', 'reader'] as const;
export type Level = (typeof levels)[number];
export type Fault = 'video' | 'image' | 'pressure';
export type Status = { level: Level; failed: Fault | null };
export function requestedLevel(value: string | null): Level {
  return value === 'reader' || value === 'still' ? value : 'film';
}
export function resolved(level: Level, animation: boolean): Level {
  return level === 'film' && !animation ? 'still' : level;
}
export function degrade(status: Status, fault: Fault): Status {
  if (status.level === 'reader' || (fault !== 'image' && status.level !== 'film')) return status;
  return { level: fault === 'image' ? 'reader' : 'still', failed: fault };
}
export function frameSummary(total: unknown, dropped: unknown) {
  if (
    typeof total !== 'number' ||
    typeof dropped !== 'number' ||
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(dropped) ||
    total <= 0 ||
    dropped < 0 ||
    dropped > total
  )
    return '未测到有效片段';
  return '最近一个片段丢帧 ' + dropped + ' / ' + total;
}

// One shortcut enters reader mode and returns to the previous visual mode.
// Store preference separately from the resolved system motion constraint.
export function quickView(level: Level, last: Level, allow: boolean): Level {
  return level === 'reader' ? resolved(last === 'reader' ? 'still' : last, allow) : 'reader';
}
export function retryView(fault: Fault, allow: boolean): Level {
  return fault === 'image' ? 'still' : resolved('film', allow);
}
