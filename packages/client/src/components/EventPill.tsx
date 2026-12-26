import type { ReactNode } from 'react';

/** Plain navigation caption. Legacy stars and pulse props remain accepted for callers.
 * Achievement scores belong to the actual game results only. */
interface EventPillProps {
  children: ReactNode;
  stars?: 0 | 3 | 4 | 5;
  subtle?: boolean;
  pulse?: boolean;
}
export default function EventPill({ children }: EventPillProps) {
  return <span className="oz-caption">{children}</span>
}
