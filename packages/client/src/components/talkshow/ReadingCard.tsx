import { useNavigate } from 'react-router-dom';
import { publicReading, type ReadSource } from '@furball/shared';
import Glyph from '../ui/Glyph';
import './readthrough.css';
export const rehearsal = import.meta.env.VITE_OZ_READTHROUGH === '1';
const path = '/talkshow/read';
export function ReadingCard({ source }: { source: Exclude<ReadSource, 'curtain'> }) {
  const navigate = useNavigate();
  return (
    <button
      className="oz-read-card"
      onClick={() => navigate(path, { state: publicReading('meeting-light', source) })}
    >
      <span className="paper-glyph">
        <Glyph name="ticket" size={24} />
      </span>
      <span>
        <small>周屿 · AI 角色 · 可离线读</small>
        <strong>替我开会的 AI，先学会了下班</strong>
      </span>
      <b>
        读台本 <Glyph name="right" size={16} />
      </b>
    </button>
  );
}
