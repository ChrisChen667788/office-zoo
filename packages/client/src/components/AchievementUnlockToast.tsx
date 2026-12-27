import { useEffect, useState } from 'react';
import { onAchievementUnlocked, type Achievement } from '../utils/achievements';
import Glyph from './ui/Glyph';

export default function AchievementUnlockToast() {
  const [current, setCurrent] = useState<Achievement | null>(null);
  useEffect(() => onAchievementUnlocked(setCurrent), []);
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => setCurrent(null), 4200);
    return () => window.clearTimeout(timer);
  }, [current]);

  return <div role="status" aria-atomic="true" className="oz-unlock">
    {current && <div key={current.id}>
      <Glyph name="medal" size={24}/>
      <div><strong>成就解锁 · {current.label}</strong><p>{current.desc}</p></div>
      <button className="oz-icon" aria-label="关闭成就提示" onClick={()=>setCurrent(null)}><Glyph name="close" size={17}/></button>
    </div>}
  </div>;
}
