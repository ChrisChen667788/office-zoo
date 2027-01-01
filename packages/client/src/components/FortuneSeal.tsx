import type { FortuneCard } from '@furball/shared';

// Engraved 32-unit motifs. Missing future cards keep a generic diamond.
export const seals: Record<string, string> = {
  'kpi-blessing': 'M16 2 20 11 30 12 22 19 25 29 16 24 7 29 10 19 2 12 12 11Z',
  'silent-hero': 'M5 28V13a11 11 0 1 1 22 0v15l-6-4-5 5-5-5ZM12 13v2m8-2v2',
  'snark-shield': 'M16 2Q10 7 4 7q0 17 12 23Q28 24 28 7 22 7 16 2ZM10 16l4 4 8-9',
  'lunch-godhand': 'M3 14h26q-1 11-13 11T3 14ZM9 28h14M6 10h20M12 6l3-3m4 3 6-4',
  'salary-bonus': 'M3 7h26v19H3ZM3 8l10 8m6 0 10-8M19 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  'lone-wolf-day': 'M1 16Q16-4 31 16 16 36 1 16ZM22 16a6 6 0 1 1-6-6v6z',
  'meeting-marathon': 'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0ZM16 7v10l6 4',
  'dao-of-deflect': 'M2 18h22q-3 9-11 9T2 18ZM24 18l6-5M6 13l14-9m-9 2-2-3',
  'slack-equilibrium': 'M2 16Q11 2 23 14l7-5v14l-7-5Q11 30 2 16ZM10 14v1M16 10l-3 5 3 7',
  'jargon-overflow': 'M3 5h26v18H14l-7 5v-5H3ZM9 14h1m5 0h1m5 0h1',
  'survive-mode': 'M3 16a13 13 0 0 1 26 0q-4-5-9 0-4-5-8 0-5-5-9 0ZM16 2v2m0 10v11a4 4 0 0 1-8 0',
  'deep-breath': 'M2 12h15a5 5 0 1 0-5-5M5 17h20a4 4 0 1 0-4-4M3 22h12a4 4 0 1 1-4 4',
  'group-chat-bait': 'M19 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM19 8v13a7 7 0 1 1-14 0v-6l5 5M25 12l3-5',
  'micro-win': 'M8 4h16q0 17-8 17T8 4ZM16 21v7m-7 0h14M8 7H2q0 9 8 9M24 7h6q0 9-8 9',
  'awkward-elevator': 'M5 29V10h22v19ZM16 10v19M8 6l3-3 3 3m4-3 3 3 3-3',
  'side-hustle-itch': 'M3 10h26v17H3ZM11 10V5h10v5M3 16q13 6 26 0M16 17v5',
  'mom-call-day': 'M4 4l5-2 5 8-4 4 8 8 4-4 8 5-2 5Q7 32 4 4ZM19 3q9 1 10 10M19 8q4 0 5 5',
  'feedback-loop': 'M28 13A12 12 0 0 0 6 9l-2 4m0-8v8h8M4 19a12 12 0 0 0 22 4l2-4m0 8v-8h-8',
  'kpi-storm': 'M9 19a5 5 0 1 1 0-10 8 8 0 0 1 15 1 5 5 0 1 1 0 9ZM10 23l-3 5m10-5-3 5m10-5-3 5',
  'pua-thunderclap': 'M19 2 5 19h10l-3 11 15-18H17Z',
  'do-not-reply': 'M3 9v16h18l6 4V9M3 4l26 25M10 5h18M4 15h8',
  'sneeze-meeting':
    'M5 27a7 7 0 0 1 0-10L17 5a7.07 7.07 0 0 1 10 10L15 27a7 7 0 0 1-10 0ZM11 11l10 10M20 8l-3 3',
  'group-chat-curse': 'M3 5h26v17H16l-7 6v-6H3ZM12 10l8 7m0-7-8 7',
  'late-night-meta': 'M19 3A13 13 0 1 0 29 20 12 12 0 0 1 19 3ZM24 7v6m-3-3h6',
};
export function FortuneSeal({ card }: { card: FortuneCard }) {
  return (
    <svg
      viewBox="0 0 240 180"
      width="240"
      height="180"
      aria-hidden="true"
      className="seal"
      fill="none"
      stroke="#ffdfa5"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="120" cy="90" r="82" opacity=".25" strokeDasharray="1 5" />
      <circle cx="120" cy="90" r="71" opacity=".65" />
      <circle cx="120" cy="90" r="53" fill="#15182b" fillOpacity=".6" />
      {Array.from({ length: 48 }, (_, n) => (
        <path
          key={n}
          transform={'rotate(' + n * 7.5 + ' 120 90)'}
          d={n % 4 ? 'M120 24v5' : 'M120 20v12'}
          opacity={n % 4 ? 0.45 : 0.96}
        />
      ))}
      <g fill="#ffe6b9" stroke="none">
        {[
          [120, 9],
          [120, 171],
          [24, 90],
          [216, 90],
          [39, 33],
          [201, 147],
          [39, 147],
          [201, 33],
        ].map(([x, y], i) => (
          <path
            key={i}
            d="M0-9Q1-1 7 0 1 1 0 9-1 1-7 0-1-1 0-9"
            transform={'translate(' + x + ' ' + y + ') scale(' + (i < 4 ? 1.12 : 0.58) + ')'}
          />
        ))}
      </g>
      <path d="M5 90h10m210 0h10M13 60l21 7m172 46 21 7M13 120l21-7m172-46 21-7" opacity=".6" />
      <path
        transform="translate(80 50) scale(2.5)"
        d={seals[card.id] || 'M16 2 27 16 16 30 5 16Z'}
        strokeWidth="1.42"
        fill={card.gradient[0]}
        fillOpacity=".21"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
