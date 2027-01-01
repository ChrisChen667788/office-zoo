import { BondSource } from './BondSource';
import { useEffect, useRef, useState } from 'react';
import { bondTier } from '@furball/shared';
import { useT } from '../../utils/i18n';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import { roomText, parseEdges, replayPath, verifiableEvent, signed, type Entry } from './relationshipModel';
import './relationships.css';

export function RelationNetworkButton({
  pulse = false,
  onOpened,
}: { pulse?: boolean; onOpened?: () => void } = {}) {
  const [open, setOpen] = useState(false);
  const { locale } = useT();
  const { t } = roomText(locale);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={ref}
        className="oz-feud"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-new={pulse}
        onClick={() => {
          ref.current?.focus({ preventScroll: true });
          setOpen(true);
          onOpened?.();
        }}
      >
        <Glyph name="network" size={18} />
        <span>{t('恩怨录', 'Bonds', '相関図', '관계도')}</span>
        {pulse && <span className="sr-only">{t('新变动', 'Updated', '更新', '갱신')}</span>}
      </button>
      {open && (
        <RelationNetworkPanel
          onClose={() => {
            setOpen(false);
            ref.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}

export default function RelationNetworkPanel({ onClose }: { onClose: () => void }) {
  const { locale } = useT();
  const { t } = roomText(locale);
  const [entries, setEntries] = useState<Entry[]>();
  const [refresh, setRefresh] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 8000);
    let active = true;
    fetch('/api/relations?minAbs=0', { signal: ctrl.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error('relationship fetch');
        return parseEdges(await r.json());
      })
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      ctrl.abort();
    };
  }, [refresh]);
  return (
    <Sheet
      title={t('恩怨录', 'Office bonds', '相関図', '관계도')}
      actionKeys
      closeLabel={t('关闭', 'Close', '閉じる', '닫기')}
      className="oz-bonds"
      onClose={onClose}
    >
      {entries?.length ? (
        <Directory entries={entries} reload={() => {
          document.querySelector<HTMLButtonElement>('dialog.oz-bonds header button')?.focus();
          setEntries(undefined);
          setFailed(false);
          setRefresh(n => n + 1);
        }} />
      ) : (
        <div className="oz-bond-empty" role="status">
          <Glyph name={failed ? 'warning' : 'network'} size={30} />
          <strong>
            {failed
              ? t(
                  '没能读到关系记录',
                  'Could not load bonds',
                  '記録を読み込めません',
                  '기록을 불러오지 못했어요',
                )
              : entries
                ? t('还没有共同往事', 'No shared history yet', 'まだ記録がありません', '아직 기록이 없어요')
                : t('正在翻阅记录…', 'Loading records…', '読み込み中…', '불러오는 중…')}
          </strong>
          {failed ? (
            <button
              className="oz-main"
              onClick={() => {
                setFailed(false);
                setRefresh((i) => i + 1);
              }}
            >
              <Glyph name="retry" />
              {t('重试', 'Retry', '再試行', '다시 시도')}
            </button>
          ) : (
            entries && (
              <p>
                {t(
                  '玩完一局，回来看看谁投了谁，谁一起赢过。',
                  'Finish a game to see who voted whom out or won together.',
                  '一局終わると、投票や勝利の記録が残ります。',
                  '게임을 마치면 투표와 공동 승리 기록이 남아요.',
                )}
              </p>
            )
          )}
        </div>
      )}
    </Sheet>
  );
}

function Directory({ entries, reload }: { entries: Entry[]; reload: () => void }) {
  const { locale } = useT();
  const { t, name, feeling, reason } = roomText(locale);
  const [active, setActive] = useState(entries[0]);
  const [tab, setTab] = useState<'all' | 'positive' | 'negative'>('all');
  const holders = [...new Set(entries.map((e) => e.holderId))];
  const rows = entries.filter((e) => e.holderId === active.holderId);
  const visible = rows.filter((e) => tab === 'all' || (tab === 'positive' ? e.score > 0 : e.score < 0));
  const reverse = entries.find((e) => e.holderId === active.aboutId && e.aboutId === active.holderId);
  const url = replayPath(active);
  const checkable = verifiableEvent(active);
  const origin =
    Number.isInteger(active.lastRound) && active.lastRound! > 0
      ? t(
          '第 ' + active.lastRound + ' 轮',
          'Round ' + active.lastRound,
          '第' + active.lastRound + 'ラウンド',
          active.lastRound + '라운드',
        )
      : active.lastRound === 0
        ? t('终局', 'Final', '決着', '종료')
        : t('未记录轮次', 'Round unavailable', 'ラウンド不明', '라운드 미기록');
  const time = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(active.lastTs));
  const tabs = [
    ['all', t('全部', 'All', 'すべて', '전체')],
    ['negative', t('有过节', 'Rifts', '不和', '갈등')],
    ['positive', t('有交情', 'Allies', '親密', '우호')],
  ] as const;
  const detail = useRef<HTMLDivElement>(null);
  const scrollToDetail = () =>
    requestAnimationFrame(() => {
      const sheet = detail.current?.closest('dialog');
      if (sheet && detail.current!.getBoundingClientRect().top < sheet.getBoundingClientRect().top + 60)
        sheet.scrollTop = 0;
    });
  const choose = (row: Entry) => {
    setTab('all');
    setActive(row);
    scrollToDetail();
  };
  return (
    <div className="oz-bond-body" lang={locale}>
      <div className="oz-bond-intro">
        {t(
          '按性格汇总已结束的对局。选一位，看看他记住了谁。',
          'By personality, across finished games. Pick a viewpoint.',
          '終了した対局を性格ごとに集計。視点を選んでください。',
          '종료된 게임의 성격별 기록입니다. 관점을 선택하세요.',
        )}
      </div>
      <div className="oz-bond-holders" role="group" aria-label={t('选择视角', 'Viewpoint', '視点', '관점')}>
        {holders.map((id) => (
          <button
            key={id}
            aria-pressed={id === active.holderId}
            onClick={() => choose(entries.find((e) => e.holderId === id)!)}
          >
            {name(id)}
          </button>
        ))}
      </div>
      <div className="oz-bond-story" data-tone={bondTier(active.score).tone} ref={detail}>
        <div className="oz-bond-narrative" role="status" aria-atomic="true">
          <div className="oz-bond-pair">
            <strong>{name(active.holderId)}</strong>
            <Glyph name="right" size={17} />
            <strong>{name(active.aboutId)}</strong>
            <b>{signed(active.score)}</b>
          </div>
          <div className="oz-bond-caption">
            {feeling(active.score)}
            <span>·</span>
            {t(
              '共 ' + active.count + ' 次交集',
              active.count + ' events',
              '接点 ' + active.count + ' 回',
              '총 ' + active.count + '회',
            )}
          </div>
          <p>
            {reason(active)}
            {Number.isInteger(active.lastDelta) && <b> {signed(active.lastDelta!)}</b>}
          </p>
          <div className="oz-bond-meta">
            <span>{origin}</span>
            <time dateTime={new Date(active.lastTs).toISOString()}>{time}</time>
          </div>
        </div>
        {checkable && <BondSource key={JSON.stringify([active.holderId,active.aboutId,active.lastGameId,active.lastTs,active.lastKind,active.lastRound,active.score,active.count,active.lastDelta])} entry={active} reload={reload} />}
        <div className="oz-bond-links">
          {reverse ? (
            <button className="oz-switch-view" onClick={() => choose(reverse)}>
              <Glyph name="swap" size={17} />
              {t('换个视角', 'Reverse', '逆の視点', '관점 전환')} {signed(reverse.score)}
            </button>
          ) : (
            <span>{t('暂无反向记录', 'No reverse record', '逆の記録なし', '반대 기록 없음')}</span>
          )}
          {checkable ? null : url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(
                '仅查看对局，不核实关系，另开标签页',
                'Open game only, without verifying this event',
                '新しいタブで再生',
                '새 탭에서 다시 보기',
              )}
            >
              {t('仅看对局', 'Game only', '対局のみ', '게임만 보기')}
              <Glyph name="external" size={16} />
            </a>
          ) : (
            <span>{t('回放不可用', 'Replay unavailable', '再生不可', '다시 보기 불가')}</span>
          )}
        </div>
      </div>
      <div className="oz-bond-list">
        <div
          className="oz-bond-filters"
          role="group"
          aria-label={t('筛选交集', 'Filter', '絞り込み', '필터')}
        >
          {tabs.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key);
                const matches = (e: Entry) =>
                  key === 'all' || (key === 'positive' ? e.score > 0 : e.score < 0);
                if (!matches(active)) {
                  const first = rows.find(matches);
                  if (first) setActive(first);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="oz-bond-scale">
          <span>{t('疏远', 'Distant', '疎遠', '소원')} −100</span>
          <span>0</span>
          <span>+100 {t('亲近', 'Close', '親密', '친밀')}</span>
        </div>
        {visible.map((e) => (
          <button
            className="oz-bond-line"
            data-tone={bondTier(e.score).tone}
            key={e.aboutId}
            onClick={() => {
              setActive(e);
              scrollToDetail();
            }}
            aria-pressed={e === active}
          >
            <span>{name(e.aboutId)}</span>
            <span className="oz-bond-axis" aria-hidden="true">
              <i style={{ width: Math.abs(e.score) / 2 + '%', left: 50 + Math.min(0, e.score) / 2 + '%' }} />
            </span>
            <b>{signed(e.score)}</b>
            <span>{feeling(e.score)}</span>
          </button>
        ))}
        {!visible.length && (
          <p role="status">
            {t(
              '这个视角下没有符合条件的交集。',
              'No matching bonds.',
              '該当する記録はありません。',
              '조건에 맞는 기록이 없어요.',
            )}
          </p>
        )}
      </div>
    </div>
  );
}
