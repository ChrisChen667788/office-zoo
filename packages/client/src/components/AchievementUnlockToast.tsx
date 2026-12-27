import { useT } from '../utils/i18n';
import { roomText } from './game/relationshipModel';
import { useEffect, useState } from 'react';
import { onAchievementUnlocked, type Achievement } from '../utils/achievements';
import { createPortal } from 'react-dom';
import Glyph from './ui/Glyph';

export default function AchievementUnlockToast() {
  const [current, setCurrent] = useState<Achievement | null>(null);
  useEffect(() => onAchievementUnlocked(setCurrent), []);
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => setCurrent(null), 4200);
    return () => window.clearTimeout(timer);
  }, [current]);

  const { t } = roomText(useT().locale);
  const pair =
    current?.id === 'seat_first'
      ? [
          t('第一次占座', 'First seat', '初めての着席', '첫 착석'),
          t(
            '接手角色，亲自参与一局。',
            'You took over a character.',
            'キャラクターを引き継ぎました。',
            '캐릭터를 직접 맡았어요.',
          ),
        ]
      : current?.id === 'guest_first'
        ? [
            t('第一次上桌', 'First guest role', '初ゲスト', '첫 게스트'),
            t(
              '以嘉宾身份加入了对局。',
              'You joined as a guest.',
              'ゲストとして参加しました。',
              '게스트로 참여했어요.',
            ),
          ]
        : null;
  const slot = current?.id === 'profile_visit' && document.getElementById('profile-badge');
  const notice = (
    <div role="status" aria-atomic="true" className="oz-unlock">
      {current && (
        <div key={current.id}>
          <Glyph name="medal" size={24} />
          <div>
            <strong>
              {t('成就解锁', 'Unlocked', '実績解除', '업적 달성')} · {pair?.[0] ?? current.label}
            </strong>
            <p>{pair?.[1] ?? current.desc}</p>
          </div>
          <button
            className="oz-icon"
            aria-label={t('关闭成就提示', 'Dismiss achievement', '実績通知を閉じる', '업적 알림 닫기')}
            onClick={() => setCurrent(null)}
          >
            <Glyph name="close" size={17} />
          </button>
        </div>
      )}
    </div>
  );
  return slot ? createPortal(notice, slot) : notice;
}
