/**
 * AchievementsPanel — v6.30 P4. Renders the 12-achievement grid
 * on /profile/me, locked items dimmed. Re-evaluates on mount + on
 * window focus so users who unlock something in another tab see it
 * fresh when they switch back.
 */
import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, getUnlocked, refreshAuto } from '../../utils/achievements';

import { Heading } from '../ui/Desk';
import Glyph from '../ui/Glyph';
export default function AchievementsPanel() {
  const [unlocked, setUnlocked] = useState<Set<string>>(() => getUnlocked());

  useEffect(() => {
    const refresh = () => {
      refreshAuto();
      setUnlocked(getUnlocked());
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('achievement:unlocked', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('achievement:unlocked', refresh);
    };
  }, []);

  const total = ACHIEVEMENTS.length;
  const got = unlocked.size;
  const pct = total > 0 ? Math.round((got / total) * 100) : 0;

  const [view, select] = useState('all');
  const shown = ACHIEVEMENTS.filter((a) => view === 'all' || unlocked.has(a.id) === (view === 'earned'));
  return (
    <section className="desk-panel desk-stack">
      <Heading
        icon="medal"
        aside={
          <span>
            {got} / {total}　{pct}%
          </span>
        }
      >
        班味成就
      </Heading>
      <div className="desk-line" role="group" aria-label="按成就状态筛选">
        {Object.entries({ all: '全部', earned: '已解锁', locked: '未解锁' }).map(([key, label]) => (
          <button className="desk-btn" key={key} aria-pressed={view === key} onClick={() => select(key)}>
            {label}
          </button>
        ))}
      </div>
      <div className="id-medals">
        {shown.map((a) => (
          <div key={a.id} data-earned={unlocked.has(a.id)}>
            <Glyph name={unlocked.has(a.id) ? 'medal' : 'lock'} size={19} />
            <div>
              <strong>
                <span className="sr-only">{unlocked.has(a.id) ? '已解锁' : '未解锁'}</span>
                {a.label}
              </strong>
              <p>{a.desc}</p>
            </div>
          </div>
        ))}
        {!shown.length && (
          <p role="status">
            {view === 'earned' ? '完成一项挑战，就能点亮第一枚勋章。' : '所有成就都已解锁。'}
          </p>
        )}
      </div>
    </section>
  );
}
