import Glyph from './Glyph';
import type { CSSProperties, ReactNode } from 'react';

interface EmptyStateProps {
  /** Keep specific illustrations for themed states. */
  emoji: string;
  /** Headline — bold, white. */
  title: string;
  /** Body copy under the title. Optional. */
  body?: ReactNode;
  /** Optional CTA at the bottom. Provide both label + onClick. */
  cta?: { label: string; onClick: () => void };
  /** Glow tint (rgba). Defaults to violet so it slots into both
   *  talkshow + fired layouts without re-tuning. */
  glow?: string;
  /** Extra wrapper styles (margin overrides, etc). */
  style?: CSSProperties;
}

export function EmptyState({
  emoji,
  title,
  body,
  cta,
  glow = 'rgba(124,58,237,0.18)',
  style,
}: EmptyStateProps) {
  return (
    <div
      className="col-span-full flex flex-col items-center justify-center text-center py-12 px-4"
      style={style}
    >
      <div
        className="relative w-24 h-24 grid place-items-center mb-4"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${glow} 0%, transparent 65%)`,
        }}
      >
        <span className="oz-empty-symbol" aria-hidden>
          {cta?.label.includes('重试') ? <Glyph name="retry" size={32}/> :
            emoji==='🔍' ? <Glyph name="search" size={32}/> : emoji}
        </span>
      </div>
      <h3 className="text-base font-bold text-white/90 mb-1.5">{title}</h3>
      {body && (
        <p className="text-sm text-white/75 max-w-xs leading-relaxed">{body}</p>
      )}
      {cta && (
        <button
          onClick={cta.onClick}
          className="oz-secondary mt-4"
        >
          {cta.label}
        </button>
      )}
    </div>
  );
}
