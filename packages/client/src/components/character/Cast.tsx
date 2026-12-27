import { ALL_CHARACTER_NAMES, CHARACTERS } from '@furball/shared';
import { ALL_PERSONALITY_IDS, PERSONALITY_LABELS_LITE } from '../../constants/personalityLabels';
import { useT } from '../../utils/i18n';
import Glyph from '../ui/Glyph';
import './cast.css';

const traits: Record<string, [string, string]> = {
  social_butterfly: ['社交场合先开口', 'Social butterfly'],
  introvert: ['开会坐最后排', 'Introvert'],
  contrarian: ['先问一句凭什么', 'Contrarian'],
  sycophant: ['永远支持老板', 'Flatterer'],
  passive_aggressive: ['表扬另有深意', 'Backhanded'],
  hot_tempered: ['一点就着', 'Hothead'],
  smooth_operator: ['总有后手', 'Smooth talker'],
  workaholic: ['下班还在改表', 'Workaholic'],
};
export function useCast() {
  const { locale } = useT();
  const zh = locale === 'zh-CN';
  const l = (cn: string, en: string, ja?: string, ko?: string) =>
    zh ? cn : locale === 'ja-JP' ? ja || en : locale === 'ko-KR' ? ko || en : en;
  const trait = (id: string) => (zh ? PERSONALITY_LABELS_LITE[id]?.label : traits[id]?.[1]);
  const info = (name: string) => (zh ? CHARACTERS[name] : CHARACTERS[name]?.i18n?.en || CHARACTERS[name]);
  return { l, trait, info, zh };
}

// Small enamel portrait pins. The character's pin stays the same regardless of the prediction.
const pins = [
  ['#a6ebd6', '#dd9560'],
  ['#ffc891', '#b4bdce'],
  ['#c2b8ff', '#efab94'],
  ['#ace1ff', '#aba5c9'],
  ['#ffd1e1', '#efbe85'],
  ['#fee09b', '#d4957b'],
  ['#8edecf', '#a2bace'],
  ['#cdb3fc', '#dea06d'],
  ['#97c9ff', '#c3b7b0'],
  ['#ffadab', '#dfc5db'],
  ['#f6d28f', '#b6b1d1'],
  ['#9ae2ea', '#e8af92'],
];
export function Pin({ name }: { name: string }) {
  const i = ALL_CHARACTER_NAMES.indexOf(name);
  const [paper, fur] = pins[i % pins.length] || pins[0];
  const ink = '#25243a';
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="cast-pin">
      <rect width="64" height="64" rx="20" fill={paper} />
      <path d="M0 42L58 5L64 17L1 52" fill="#fff" opacity=".22" />
      <g stroke={ink} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 63Q13 46 32 46Q51 46 52 63" fill={ink} />
        <path d="M19 49L32 63L45 49" fill="#fff7df" />
        <path d="M27 51H37L34 57L36 64H28L30 57Z" fill={paper} stroke="none" />
        <g transform={'rotate(' + [-5, 0, 5][i % 3] + ' 32 34)'}>
          {[15, 49].map((x) => (
            <g key={x}>
              <circle cx={x} cy="19" r="11" fill={fur} />
              <circle cx={x} cy="19" r="6.6" fill="#ffb3ad" stroke="none" />
            </g>
          ))}
          <path d="M11 38Q11 14 32 14T53 38C57 55 7 55 11 38Z" fill={fur} />
          <ellipse cx="32" cy="42" rx="13" ry="8" fill="#fff1d9" stroke="none" />
          {[23, 41].map((x) => (
            <g key={x}>
              {i % 4 === 2 ? (
                <path d={'M' + (x - 3) + ' 32q3-5 6 0'} fill="none" />
              ) : (
                <ellipse cx={x} cy="31" rx="2.2" ry="3.3" fill={ink} stroke="none" />
              )}
              {i % 4 === 0 && <circle cx={x} cy="31" r="8" fill="#ffffff26" />}
              {i % 4 === 1 && <path d={'M' + (x - 3) + ' 24h6'} />}
            </g>
          ))}
          {i % 4 === 0 && <path d="M31 31h2" />}
          {i % 4 === 3 && <path fill={paper} d="M31 14Q22 5 18 11L13 20Q27 20 31 14Z" />}
          {i > 7 && <path d="M22 14L26 5L38 5L42 14L49 16H17Z" fill={ink} />}
          <path d="M29 39Q32 37 35 39L32 42Z" fill={ink} />
          <path
            d="M28 44Q30 46 32 43Q34 46 36 44M16 40L6 39M16 44L7 47M48 40L58 39M48 44L57 47"
            fill="none"
            strokeWidth="1.6"
          />
        </g>
      </g>
    </svg>
  );
}

export function Traits({
  value,
  onPick,
  disabled = false,
  counts,
}: {
  value: string;
  onPick: (id: string) => void;
  disabled?: boolean;
  counts?: Record<string, number>;
}) {
  const { zh, trait, l } = useCast();
  return (
    <div className="cast-options">
      {ALL_PERSONALITY_IDS.map((id) => (
        <button
          key={id}
          className="desk-btn"
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => onPick(id)}
        >
          <span className="desk-line">
            {trait(id)}
            {value === id && <Glyph name="check" size={16} />}
          </span>
          {counts ? (
            <small>
              {counts[id] || 0} {l('票', 'votes')}
            </small>
          ) : zh ? (
            <small>{traits[id][0]}</small>
          ) : null}
        </button>
      ))}
    </div>
  );
}
