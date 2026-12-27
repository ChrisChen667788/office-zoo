import { Link } from 'react-router-dom';
import type { FortuneCard } from '@furball/shared';
import { Desk, LoadState, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Reading from '../components/FortuneShareCardModal';
import { validCard } from '../utils/fortuneShareCard';
import { getUserId } from '../utils/userId';
function decode(data: { date: string; card: FortuneCard }) {
  if (!validCard(data.card) || !/^\d{4}-\d\d-\d\d$/.test(data.date)) throw Error();
  return data;
}
export default function Fortune() {
  const { value, ...state } = useDeskData('/api/fortune/me', decode, getUserId());
  return (
    <Desk tone="deal" back="回大厅" to="/">
      <div className="oracle-top">
        <h1>班味占卜</h1>
        <div className="desk-line">
          <Link className="desk-btn" to="/fortune/history">
            <Glyph name="clock" />
            历史
          </Link>
          <Link className="desk-btn" to="/fortune/gallery">
            <Glyph name="layers" />
            牌库
          </Link>
        </div>
      </div>
      {value ? (
        <div className="desk-panel">
          <Reading {...value} today />
        </div>
      ) : (
        <LoadState label="今日签" {...state} />
      )}
      <p className="desk-detail">每日一签 · 北京时间早上 8 点更新 · 仅供娱乐</p>
    </Desk>
  );
}
