import { useMemo, useRef, useLayoutEffect, useState, useEffect } from 'react';
import { usePlayers, useSpeechHistory } from '../../stores/gameStore';
import { useT } from '../../utils/i18n';
import { roomText } from './relationshipModel';
import { seatReceipt } from './seatText';
import type { SeatVotePrompt } from '../../utils/seatPrompts';
import { ballotOptions, seatLabel } from './ballotChoices';
import './seatBallot.css';

export function SeatBallot({
  prompt,
  live,
  send,
  restore,
}: {
  prompt: SeatVotePrompt;
  live: boolean;
  send: (targetId: string) => boolean;
  restore: () => void;
}) {
  const { t } = roomText(useT().locale);
  const players = usePlayers(),
    history = useSpeechHistory();
  const [choice, choose] = useState('');
  const [now, tick] = useState(Date.now);
  const section = useRef<HTMLElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  const pending = !!prompt.pending;
  const options = useMemo(
    () => ballotOptions(players, prompt.candidates, history, prompt.round),
    [players, prompt.candidates, history, prompt.round],
  );
  const selected = options.find((p) => p.id === choice);
  const valid = !!selected || choice === 'skip';
  const remaining = Math.max(0, Math.ceil((prompt.expiresAt - now) / 1000));
  const disabled = !live || pending || remaining === 0;
  const abstain = t('弃票', 'Abstain', '棄権', '기권');
  const who = selected
    ? seatLabel(t, selected.number) + ' · ' + selected.name
    : choice === 'skip'
      ? abstain
      : '';
  const heading = t(
    '第 ' + prompt.round + ' 轮投票',
    'Vote · Round ' + prompt.round,
    '第 ' + prompt.round + ' 回投票',
    prompt.round + '라운드 투표',
  );
  const hint = t(
    '先选一席核对，再确认投票。',
    'Select a seat, then confirm.',
    '席を選んでから確定します。',
    '좌석 선택 후 확정하세요.',
  );
  useEffect(() => {
    if (prompt.submitted || !remaining) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.min(1000, Math.max(1, prompt.expiresAt - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [prompt.submitted, prompt.expiresAt, now, remaining]);
  useLayoutEffect(() => {
    if (prompt.submitted && focused.current && document.activeElement === document.body) {
      receipt.current?.focus({ preventScroll: true });
    }
  }, [prompt.submitted]);
  useLayoutEffect(
    () => () => {
      const contained =
        section.current?.contains(document.activeElement) || receipt.current === document.activeElement;
      if (contained)
        queueMicrotask(() => {
          if (document.activeElement === document.body) restore();
        });
    },
    [restore],
  );
  if (prompt.submitted)
    return (
      <div className="oz-turn-receipt" tabIndex={-1} ref={receipt} role="status">
        {t('已投票', 'Vote received', '投票済み', '투표 완료')}
      </div>
    );
  const message =
    pending && !remaining
      ? t(
          '已截止，投票结果尚未确认。',
          'Voting closed. Receipt unknown.',
          '締切。投票結果は未確認です。',
          '마감. 투표 결과 미확인.',
        )
      : !live
        ? t(
            '等待重连，不会自动重投。',
            'Offline. No automatic retry.',
            '再接続待ち。自動再送しません。',
            '연결을 기다리는 중입니다. 자동 재전송하지 않아요.',
          )
        : pending
          ? t(
              '已发出，等待确认。',
              'Sent. Waiting for confirmation.',
              '送信済み。確認待ちです。',
              '전송 완료. 확인 대기 중입니다.',
            )
          : !remaining
            ? t(
                '已截止，等待结果。',
                'Voting closed. Awaiting results.',
                '締切。結果待ちです。',
                '마감. 결과 대기 중입니다.',
              )
            : prompt.error && !choice
              ? seatReceipt(t, 'vote', prompt.error)
              : choice && !valid
                ? t(
                    '该席已离场，请重选。',
                    'Seat unavailable. Choose again.',
                    '退席しました。再選択してください。',
                    '다시 선택하세요.',
                  )
                : null;
  const select = (id: string) => {
    if (!disabled) choose(choice === id ? '' : id);
  };
  return (
    <section
      className="oz-turn oz-turn-vote oz-seat-ballot"
      ref={section}
      aria-label={heading}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) focused.current = false;
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          choose('');
          restore();
        }
      }}
    >
      <div className="oz-turn-heading">
        <span>{heading}</span>
        <span role="timer" aria-live="off">
          {remaining} s
        </span>
      </div>
      <div className="oz-vote-options">
        {options.map((row) => (
          <button
            type="button"
            key={row.id}
            aria-pressed={choice === row.id}
            aria-disabled={disabled}
            onClick={() => select(row.id)}
          >
            <span className="oz-vote-number">{seatLabel(t, row.number)}</span> <bdi>{row.name}</bdi>
            {choice === row.id && <span aria-hidden="true"> ✓</span>}
          </button>
        ))}
        <button
          type="button"
          className="oz-vote-skip"
          aria-pressed={choice === 'skip'}
          aria-disabled={disabled}
          onClick={() => select('skip')}
        >
          {abstain}
          {choice === 'skip' && <span aria-hidden="true"> ✓</span>}
        </button>
      </div>
      <div className="oz-vote-review" role="status" aria-atomic="true">
        {message ||
          (valid ? (
            <>
              <strong>{who}</strong>
              {selected && (
                <p>
                  {selected.quote
                    ? '「' + selected.quote + '」'
                    : t(
                        '本轮暂无发言记录',
                        'No line this round',
                        'この回の発言はありません',
                        '이번 라운드 발언 없음',
                      )}
                </p>
              )}
            </>
          ) : (
            hint
          ))}
      </div>
      <button
        type="button"
        className="oz-vote-confirm"
        aria-disabled={disabled || !valid}
        onKeyDown={(e) => {
          if (e.repeat) e.preventDefault();
        }}
        onClick={() => {
          if (!disabled && valid && Date.now() < prompt.expiresAt && send(choice)) choose('');
        }}
      >
        {t('确认投票', 'Confirm vote', '投票を確定', '투표 확정')}
        {who && ' · ' + who}
      </button>
    </section>
  );
}
