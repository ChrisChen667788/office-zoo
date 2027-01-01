import { useEffect, useId, useState } from 'react';
import { useT } from '../../utils/i18n';
import Glyph from '../ui/Glyph';
import { roomText, replayPath, type Entry } from './relationshipModel';

type Phase = 'closed' | 'loading' | 'missing' | 'failed' | 'win' | 'out';
export function BondSource({ entry: e, reload }: { entry: Entry; reload: () => void }) {
  const { locale } = useT();
  const { t } = roomText(locale);
  const [phase, setPhase] = useState<Phase>('closed');
  const id = useId();
  useEffect(() => {
    if (phase !== 'loading') return;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => {
      ctrl.abort();
      setPhase('failed');
    }, 7000);
    const url =
      '/api/relations/' +
      encodeURIComponent(e.holderId) +
      '/' +
      encodeURIComponent(e.aboutId) +
      '/source?' +
      new URLSearchParams({
        game: e.lastGameId,
        at: String(e.lastTs),
        round: String(e.lastRound),
        kind: e.lastKind,
        score: String(e.score),
        count: String(e.count),
        delta: String(e.lastDelta ?? 'none'),
      });
    void (async () => {
      try {
        const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
        if (r.status === 404) {
          if (!ctrl.signal.aborted) setPhase('missing');
          return;
        }
        if (!r.ok) throw Error();
        const { source: s } = await r.json();
        if (
          !s ||
          !Number.isSafeInteger(s.rounds) ||
          s.rounds < 1 ||
          s.rounds > 9999 ||
          !Number.isSafeInteger(s.day) ||
          s.day !== e.lastRound ||
          s.day > s.rounds ||
          !(
            (s.kind === 'win' && s.day === 0 && e.lastKind === 'allied_win') ||
            (s.kind === 'out' && s.day > 0 && ['backstab', 'voted_out'].includes(e.lastKind))
          )
        )
          throw Error();
        if (!ctrl.signal.aborted) setPhase(s.kind);
      } catch {
        if (!ctrl.signal.aborted) setPhase('failed');
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      ctrl.abort();
      clearTimeout(timeout);
    };
  }, [phase, e]);
  // Leaving the page discards the lookup. Expire visible evidence even if the
  // sheet stays open during an archive rotation.
  useEffect(() => {
    if (phase === 'closed') return;
    const close = () => setPhase('closed');
    const hide = () => {
      if (document.hidden) close();
    };
    const timer = setTimeout(close, 60000);
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [phase]);
  const open = phase !== 'closed';
  const verifiedUrl = phase === 'win' || phase === 'out' ? replayPath(e) : null;
  const label =
    phase === 'failed'
      ? t('重试', 'Retry', '再試行', '다시 시도')
      : phase === 'loading'
        ? t('取消核对', 'Cancel', '中止', '취소')
        : open
          ? t('收起', 'Hide', '閉じる', '접기')
          : t('核对这次变化', 'Check this event', '出典を確認', '출처 확인');
  return (
    <div className="oz-bond-source">
      <button
        type="button"
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setPhase(!open || phase === 'failed' ? 'loading' : 'closed')}
      >
        <Glyph name={phase === 'failed' ? 'retry' : 'book'} size={17} />
        {label}
      </button>
      <div id={id} role="status" aria-atomic="true">
        {phase === 'loading' ? (
          t('正在核对终局记录…', 'Checking final record…', '記録を確認中…', '확인 중…')
        ) : phase === 'failed' ? (
          t(
            '记录暂时读不到。可以重试。',
            'Could not load. Retry.',
            '読み込み失敗。再試行できます。',
            '불러오기 실패. 다시 시도하세요.',
          )
        ) : phase === 'missing' ? (
          t(
            '记录已更新或无法唯一对应。请刷新后重新核对。',
            'History changed or ambiguous. Refresh and check again.',
            '記録を特定できません。更新して確認してください。',
            '기록이 불확실해요. 새로고침 후 다시 확인하세요.',
          )
        ) : open ? (
          <>
            <b>
              {phase === 'win'
                ? t(
                    '终局 · 两位同队获胜',
                    'Final · Both won together',
                    '決着 · 同じ陣営で勝利',
                    '종료 · 같은 팀 승리',
                  )
                : t(
                    '第 ' + e.lastRound + ' 轮 · 已核对出局席位',
                    'Round ' + e.lastRound + ' · Eliminated seat verified',
                    '第' + e.lastRound + '回 · 退場した席を確認',
                    e.lastRound + '라운드 · 퇴장 좌석 확인',
                  )}
            </b>
            <code>{e.lastGameId}</code>
            {t(
              '仅核对公开结果。个人选票、私聊和发言均不展示。',
              'Public outcome only. No ballots, chats or quotes.',
              '公開結果のみ。個票・会話は非表示。',
              '공개 결과만 표시해요. 개별 표와 대화는 제외해요.',
            )}
          </>
        ) : null}
      </div>
      {verifiedUrl && (
        <a className="oz-bond-verified" href={verifiedUrl} target="_blank" rel="noopener noreferrer">
          {t(
            '查看这局回放（新标签页）',
            'Open replay in a new tab',
            '別タブで対局を見る',
            '새 탭에서 다시 보기',
          )}
          <Glyph name="external" size={16} />
        </a>
      )}
      {phase === 'missing' && (
        <button onClick={reload} type="button">
          <Glyph name="retry" size={17} />
          {t('刷新关系记录', 'Refresh history', '記録を更新', '기록 새로고침')}
        </button>
      )}
    </div>
  );
}
