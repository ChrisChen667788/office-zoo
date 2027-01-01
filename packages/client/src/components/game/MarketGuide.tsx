import { useState } from 'react';
import { MARKET_STEP, MARKET_WIN, MAX_DUAL_ROUNDS, type CompanyId } from '@furball/shared';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import { roomText } from './relationshipModel';
import { useT } from '../../utils/i18n';
import type { Trail } from './marketTrail';
import './marketGuide.css';

export function MarketGuide({ trail, live }: { trail: Trail; live: boolean }) {
  const [open, setOpen] = useState(false);
  const [side, follow] = useState<CompanyId>('a');
  const { t } = roomText(useT().locale);
  const { previous, current, changedCompany } = trail;
  const gap = current.scores[side] - current.scores[side === 'a' ? 'b' : 'a'];
  const need = Math.ceil((MARKET_WIN - current.scores[side]) / MARKET_STEP);
  const title = t('两家公司怎么赢', 'How the race works', '両社の勝ち方', '두 회사의 승리 조건');
  const change = (k: CompanyId) =>
    previous ? previous.scores[k] + ' → ' + current.scores[k] : String(current.scores[k]);
  return (
    <>
      <button
        className="oz-market-entry"
        type="button"
        aria-haspopup="dialog"
        aria-label={title}
        onClick={() => setOpen(true)}
      >
        <Glyph name="chart" />
      </button>
      {open && (
        <Sheet
          actionKeys
          title={title}
          className="oz-market-sheet"
          closeLabel={t('关闭', 'Close', '閉じる', '닫기')}
          onClose={() => setOpen(false)}
        >
          <div className="oz-market-content">
            <p>
              {t(
                '选一家公司，跟进它的战况。',
                'Follow a company. Public scores only.',
                '公開スコアで応援する会社を選択。',
                '공개 점수로 응원할 회사를 선택하세요.',
              )}
            </p>
            <div
              className="oz-market-side"
              role="group"
              aria-label={t('跟随公司', 'Follow', '応援先', '응원할 회사')}
            >
              {(['a', 'b'] as const).map((k) => (
                <button
                  type="button"
                  key={k}
                  data-side={k}
                  aria-pressed={k === side}
                  onClick={() => follow(k)}
                >
                  {k.toUpperCase()}
                  {t(' 司', ' Co.', ' 社', '사')}
                  {k === side ? <Glyph name="check" size={16} /> : null}
                </button>
              ))}
            </div>
            <section aria-live="polite" aria-atomic="true">
              <h3>
                {side.toUpperCase()}
                {t(' 司', ' Co.', ' 社', '사')} ·{' '}
                {gap === 0
                  ? t('持平', 'Tied', '同点', '동점')
                  : (gap > 0
                      ? t('领先 ', 'Ahead by ', 'リード ', '앞섬 ')
                      : t('落后 ', 'Behind by ', 'ビハインド ', '뒤처짐 ')) + Math.abs(gap)}
              </h3>
              {!live && (
                <p role="status">
                  {t(
                    '连接中断，显示上次战况。',
                    'Offline. Last known scores.',
                    '切断中。前回のスコアです。',
                    '오프라인입니다. 마지막 점수입니다.',
                  )}
                </p>
              )}
              {(['a', 'b'] as const).map((k) => (
                <div className="oz-market-line" data-side={k} key={k}>
                  <div>
                    <b>{k.toUpperCase()}</b>
                    <span>
                      {current.verified
                        ? current.tasks[k] + t(' 项任务', ' tasks', ' 件', '개 과제')
                        : t('公开分', 'Public', '公開', '공개')}
                    </span>
                    <strong>{change(k)}</strong>
                  </div>
                  <div aria-hidden="true">
                    <i style={{ width: Math.min(100, (current.scores[k] * 100) / MARKET_WIN) + '%' }} />
                  </div>
                </div>
              ))}
              <p>
                {!current.verified
                  ? t(
                      '任务数无法核对，仅列公开分。',
                      'Task counts unavailable. Scores only.',
                      '件数が未確認のためスコアのみ。',
                      '과제 수 미확인. 점수만 표시합니다.',
                    )
                  : changedCompany
                    ? t(
                        '有人换了公司，已完成的任务随人转移。',
                        'Completed tasks moved with an employee.',
                        '転職により完了分も移動しました。',
                        '이직으로 완료한 과제도 이동했습니다.',
                      )
                    : previous
                      ? t(
                          '箭头左边是上一次的分数。',
                          'Arrows show the last score change.',
                          '矢印は前回の変動です。',
                          '화살표는 직전 점수 변화입니다.',
                        )
                      : t(
                          '先看两边已完成的任务数。',
                          'Compare completed tasks first.',
                          'まず完了件数を比較。',
                          '완료한 과제 수를 비교하세요.',
                        )}
              </p>
              {current.verified && (
                <strong>
                  {need <= 0
                    ? t(
                        '已到目标线，等待裁定。',
                        'At target. Awaiting result.',
                        '目標到達。判定待ち。',
                        '목표 도달. 판정 대기 중.',
                      )
                    : t(
                        '阵容不变，还差 ' + need + ' 项达标。',
                        need + ' more tasks with this roster.',
                        '今のメンバーであと ' + need + ' 件。',
                        '현재 구성에서 ' + need + '개 더 필요합니다.',
                      )}
                </strong>
              )}
            </section>
            <p>
              {t('每项任务加 ', 'Per task +', '1 件 +', '과제당 +')}
              {MARKET_STEP}
              {t(
                ' 分，先到 ',
                ' per company. First alone to ',
                '。各社別に集計。単独で先に ',
                '점씩 따로 계산합니다. 단독으로 먼저 ',
              )}
              {MARKET_WIN}
              {t(
                ' 分的公司获胜。对手全员离场也能赢。第 ',
                ' wins. Last company standing also wins. Round ',
                ' で勝利。相手全員退場も勝利。第 ',
                '점에 도달하거나 상대가 모두 떠나면 승리합니다. ',
              )}
              {MAX_DUAL_ROUNDS}
              {t(
                ' 轮结束或两名内鬼都出局时，分高者胜。',
                ' or both insiders out: compare scores.',
                ' ラウンドまたは両社の内通者退場で比較。',
                '라운드 또는 양쪽 스파이 탈락 시 점수를 비교합니다.',
              )}
            </p>
          </div>
        </Sheet>
      )}
    </>
  );
}
