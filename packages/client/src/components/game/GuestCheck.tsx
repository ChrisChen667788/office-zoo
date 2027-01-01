import { TraceView, TraceImport, traceLabels } from './TraceImport';
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { type EventRow, type Stage, addEvent, checkResult, receiptFile } from './connectionLog';
import { roomText } from './relationshipModel';
import { useT } from '../../utils/i18n';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import './guestCheck.css';

type Pending = { id: string; round: number };
export function useGuestCheck(room: string | undefined, live: boolean, socket: Socket) {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [checking, setChecking] = useState(false);
  const start = useRef(0),
    active = useRef(0);
  const record = (state: Stage) => {
    const el = document.activeElement;
    const focus =
      el instanceof HTMLInputElement ? 'entry' : el instanceof HTMLButtonElement ? 'action' : 'table';
    const now = performance.now();
    if (!start.current) start.current = now;
    const ms = now - start.current;
    setRows((old) => addEvent(old, state, ms, focus));
  };
  const cancel = () => {
    active.current++;
    setChecking(false);
  };
  const clear = () => {
    setRows([]);
    start.current = 0;
  };
  useEffect(() => {
    clear();
    cancel();
    return () => {
      active.current++;
    };
  }, [room]);
  useEffect(() => {
    if (!live) cancel();
    else if (rows.at(-1)?.state === 'offline') record('joined');
  }, [live]);
  async function check(pending: Pending, accept: () => void) {
    if (!live || !socket.connected || checking) return;
    const attempt = ++active.current,
      session = socket.id;
    record('check');
    setChecking(true);
    let raw: unknown;
    try {
      raw = await socket.timeout(5000).emitWithAck('game:check_guest', {
        gameId: room,
        round: pending.round,
        receipt: pending.id,
      });
    } catch {}
    if (active.current !== attempt) return;
    setChecking(false);
    if (!socket.connected || socket.id !== session) {
      record('offline');
      return;
    }
    const state = checkResult(raw);
    record(state);
    if (state === 'received') accept();
  }
  return { record, rows, check, checking, cancel, clear };
}

export function GuestCheck({
  log,
  live,
  canCheck,
  onCheck,
  onClear,
}: {
  log: ReturnType<typeof useGuestCheck>;
  live: boolean;
  canCheck: boolean;
  onCheck: () => void;
  onClear: () => void;
}) {
  const { t } = roomText(useT().locale);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const labels = traceLabels(t);
  const state = log.rows.at(-1)?.state;
  if (!state && !canCheck && !open) return null;
  const title = t('发言回执', 'Message receipt', '送信確認', '전송 확인');
  function download() {
    setFailed(false);
    try {
      const link = document.createElement('a');
      link.download = 'office-zoo-connection.json';
      link.href = URL.createObjectURL(new Blob([receiptFile(log.rows)], { type: 'application/json' }));
      try {
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      setFailed(true);
    }
  }
  const check = t('只查回执', 'Check only', '確認のみ', '확인만');
  return (
    <div className="oz-receipt">
      <button
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.currentTarget.focus();
          setOpen(true);
          setFailed(false);
        }}
      >
        <Glyph name="ticket" size={18} />
        {title}
      </button>
      {canCheck && (
        <button type="button" aria-disabled={!live || log.checking} onClick={onCheck}>
          {log.checking ? labels.check : check}
        </button>
      )}
      {state && <span role="status">{labels[state]}</span>}
      {open && (
        <Sheet
          title={title}
          className="oz-check-sheet"
          actionKeys
          closeLabel={t('关闭', 'Close', '閉じる', '닫기')}
          onClose={() => setOpen(false)}
        >
          <main>
            <strong role="status">
              {state ? labels[state] : t('本地记录已清空', 'Log cleared', '消去しました', '기록 삭제됨')}
            </strong>
            <p>
              {t(
                '只查本轮最后一条待确认发言，不会重发。核对编号仅在此标签页有效，发送后 10 分钟内可查，清空记录即忘记。',
                'Checks the last pending message this round without resending. A lookup ID survives reload in this tab for up to 10 minutes. Clear the log to forget it.',
                '今の回の最後の未確認発言だけ確認します。再送しません。このタブの確認番号は送信から10分間有効で、履歴と共に削除されます。',
                '이번 라운드의 마지막 미확인 메시지만 확인해요. 재전송하지 않아요. 이 탭의 확인 번호는 전송 후 10분간 유효하며 기록과 함께 삭제돼요.',
              )}
            </p>
            {canCheck && (
              <button aria-disabled={!live || log.checking} onClick={onCheck}>
                <Glyph name="network" size={18} />
                {check}
              </button>
            )}
            <TraceView rows={log.rows} />
            <p>
              {t(
                '仅保留最近 16 步。下载文件含步骤、相对秒数、状态及焦点类别，不含内容或身份。仅保存在本机。',
                'Last 16 steps, elapsed seconds, status and focus type only. No text or IDs. Local file only.',
                '直近16件の手順・秒数・状態・フォーカス種別のみ。内容やIDは含まず、端末内に保存。',
                '최근 16개 단계, 경과 시간, 상태와 포커스 종류만 기기에 저장해요. 본문과 ID는 제외해요.',
              )}
            </p>
            <footer>
              <button disabled={!state} onClick={download}>
                <Glyph name="ticket" size={17} />
                {t('下载匿名记录', 'Save anonymous log', '匿名ログを保存', '익명 기록 저장')}
              </button>
              <button
                disabled={!state || log.checking || state === 'sent'}
                onClick={(e) => {
                  e.currentTarget.closest('dialog')?.querySelector('button')?.focus();
                  setFailed(false);
                  onClear();
                  log.clear();
                }}
              >
                <Glyph name="bin" size={17} />
                {t('清空记录', 'Clear log', '消去', '기록 삭제')}
              </button>
            </footer>
            <TraceImport key={state ? 'live' : 'cleared'} />
            {failed && (
              <p role="alert">
                {t(
                  '无法下载，记录仍可查看。',
                  'Download unavailable. Log kept.',
                  '保存できません。記録は残っています。',
                  '다운로드 실패. 기록은 남아 있어요.',
                )}
              </p>
            )}
          </main>
        </Sheet>
      )}
    </div>
  );
}
