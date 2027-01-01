import { useRef, useState } from 'react';
import {
  type Stage,
  type EventRow,
  parseTrace,
  traceStats,
  logByteLimit,
  comparisonLimit,
} from './connectionLog';
import { roomText } from './relationshipModel';
import { useT } from '../../utils/i18n';
import Glyph from '../ui/Glyph';
import './traceImport.css';

export function traceLabels(t: ReturnType<typeof roomText>['t']) {
  const labels: Record<Stage, string> = {
    unsent: t('本次未发送，连接已断开', 'Not sent. Offline.', '未送信・切断中', '연결 끊김 · 전송 안 됨'),
    restored: t(
      '上次发言待确认',
      'Previous message unconfirmed',
      '前回の送信を確認',
      '이전 메시지 확인 필요',
    ),
    sent: t('已发送，等待确认', 'Awaiting receipt', '確認待ち', '확인 대기'),
    timeout: t('未收到确认', 'No receipt yet', '応答なし', '응답 없음'),
    offline: t('连接中断', 'Disconnected', '切断', '연결 끊김'),
    joined: t('已重新入桌', 'Rejoined', '再接続', '다시 연결됨'),
    check: t('正在核对…', 'Checking…', '確認中…', '확인 중…'),
    received: t('已送达本桌', 'Delivered', '送信済み', '전송됨'),
    rejected: t('未获接受', 'Not accepted', '拒否されました', '거절됨'),
    unknown: t(
      '暂无记录，请核对发言',
      'No match yet. Check the log.',
      '記録未確認。履歴を見てください。',
      '기록을 확인하세요.',
    ),
    unavailable: t(
      '暂时查不到，稍后重试',
      'Unavailable. Try later.',
      '後でもう一度',
      '잠시 후 다시 시도하세요.',
    ),
    expired: t(
      '已换轮，请查看发言记录',
      'Round changed. Check the log.',
      '次の回です。履歴を確認。',
      '라운드 변경. 기록을 확인하세요.',
    ),
    retry: t('用原编号重试', 'Retried with same ID', '同じ番号で再送', '같은 번호로 다시 전송'),
    busy: t('查询频繁，请稍候', 'Too many checks. Wait.', '少しお待ちください', '잠시 기다리세요.'),
  };
  return labels;
}
export function TraceView({ rows, historical = false }: { rows: EventRow[]; historical?: boolean }) {
  const { t } = roomText(useT().locale);
  if (!rows.length) return null;
  const labels = historical ? historicalLabels(t) : traceLabels(t),
    info = traceStats(rows);
  const focus = {
    table: t('桌面', 'Table', '卓', '테이블'),
    entry: t('输入框', 'Input', '入力欄', '입력란'),
    action: t('按钮', 'Button', 'ボタン', '버튼'),
  };
  return (
    <div className="oz-trace">
      <div className="oz-trace-summary">
        <span>
          {t('发送', 'Sends', '送信', '전송')} {info.sends}
        </span>
        <span>
          {t('查询', 'Checks', '確認', '조회')} {info.checks}
        </span>
        <span>
          {t('跨度', 'Span', '時間', '기간')} {info.seconds}s
        </span>
      </div>
      {info.partial && (
        <small>
          {t(
            '仅统计恢复后或截取的片段。',
            'Partial log. Counts cover visible steps only.',
            '一部の記録のみ集計。',
            '표시된 구간만 집계해요.',
          )}
        </small>
      )}
      <ol>
        {rows.map((row) => (
          <li key={row.step}>
            <small>#{row.step}</small>
            <span>
              {labels[row.state]}
              <small>{focus[row.focus]}</small>
            </span>
            <small>+{row.second}s</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function historicalLabels(t: ReturnType<typeof roomText>['t']) {
  return {
    ...traceLabels(t),
    received: t('当时已确认送达', 'Delivery was confirmed', '当時は送信済み', '당시 전송 확인됨'),
  };
}

type Loaded = { n: number; rows: EventRow[] };
export function TraceImport() {
  const { t } = roomText(useT().locale);
  const [list, setList] = useState<Loaded[]>([]);
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    open = useRef<HTMLButtonElement>(null),
    seq = useRef(0);
  const labels = historicalLabels(t);
  const invalid = t(
    '未导入。请用本游戏导出的匿名 JSON，最多 8 KB。',
    'Choose a game log in JSON format, up to 8 KB.',
    'ゲームの匿名 JSON（8 KB 以内）を選んでください。',
    '게임에서 저장한 익명 JSON(최대 8 KB)을 선택하세요.',
  );
  async function read(file: File) {
    if (waiting || list.length >= comparisonLimit) return;
    setWaiting(true);
    setError('');
    try {
      if (file.size > logByteLimit || !file.size) throw Error();
      const rows = parseTrace(await file.text());
      if (!rows) throw Error();
      if (list.some((item) => JSON.stringify(item.rows) === JSON.stringify(rows))) {
        setError(
          t(
            '相同步骤已在对照中。',
            'These steps are already open.',
            '同じ記録が開いています。',
            '이미 같은 기록이 있어요.',
          ),
        );
        return;
      }
      const item = { n: ++seq.current, rows };
      setList((old) => [...old, item]);
    } catch {
      setError(invalid);
    } finally {
      setWaiting(false);
    }
  }
  return (
    <section className="oz-import">
      <h3>{t('跨桌对照', 'Compare logs', 'ログを比較', '기록 비교')}</h3>
      <p>
        {t(
          '每份记录单独显示，最多 3 份。只在本机查看，关窗即清除。文件不能证明本桌送达。',
          'Up to 3 local files. Cleared on close. Files cannot verify live delivery.',
          '3 件まで端末内で比較。閉じると消去。現在の送信確認には使えません。',
          '최대 3개를 기기에서 비교해요. 닫으면 사라지며 현재 전송을 증명하지 않아요.',
        )}
      </p>
      <input
        hidden
        type="file"
        accept="application/json,.json"
        ref={picker}
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (f) void read(f);
        }}
      />
      <button
        ref={open}
        type="button"
        aria-disabled={waiting || list.length >= comparisonLimit}
        onClick={() => {
          if (!waiting && list.length < comparisonLimit) picker.current?.click();
        }}
      >
        <Glyph name="ticket" size={17} />
        {t('导入匿名记录', 'Open anonymous log', '匿名ログを開く', '익명 기록 열기')} · {list.length}/
        {comparisonLimit}
      </button>
      <div role="status">
        {error ||
          (waiting
            ? t('读取中…', 'Reading…', '読込中…', '읽는 중…')
            : list.length >= comparisonLimit
              ? t(
                  '已满，请先移除一份。',
                  'Remove a log to add another.',
                  '先に1件削除してください。',
                  '하나를 먼저 삭제하세요.',
                )
              : null)}
      </div>
      {list.map(({ n, rows }) => {
        const title = t('记录', 'Log', 'ログ', '기록') + ' ' + n;
        const remove = t('移除', 'Remove', '削除', '삭제');
        return (
          <article key={n}>
            <details>
              <summary>
                {title} · {labels[rows[rows.length - 1].state]}
              </summary>
              <TraceView rows={rows} historical />
            </details>
            <button
              type="button"
              aria-label={remove + ' ' + title}
              onClick={() => {
                setList((old) => old.filter((x) => x.n !== n));
                setError('');
                open.current?.focus();
              }}
            >
              {remove}
            </button>
          </article>
        );
      })}
    </section>
  );
}
