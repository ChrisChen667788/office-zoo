import { useState } from 'react';
import { rideEvidence, type Ride } from './story';
import './rideEvidence.css';

export function RideEvidence({ page, ride }: { page: string; ride: Ride }) {
  const [open, expand] = useState(false);
  const facts = rideEvidence(page, ride);
  if (!facts) return null;
  return (
    <div className="ozEvidence" data-outcome={page}>
      <button type="button" aria-expanded={open} onClick={() => expand(!open)}>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d={open ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} />
        </svg>
        {open ? '收起依据' : '查看这次的依据'}
      </button>
      {open && (
        <dl>
          <dt>{facts.source}</dt>
          <dd>{facts.finding}</dd>
          <dt>还没查完</dt>
          <dd>{facts.pending}</dd>
        </dl>
      )}
    </div>
  );
}
