import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Glyph from '../components/ui/Glyph';
import './maker.css';

interface PendingEntry {
  id: string;
  title: string;
  text: string;
  tag: string;
  createdAt: number;
}
function isEntry(value: unknown): value is PendingEntry {
  const row = value as PendingEntry | null;
  return (
    !!row &&
    typeof row.id === 'string' &&
    !!row.id &&
    typeof row.title === 'string' &&
    typeof row.text === 'string' &&
    typeof row.tag === 'string' &&
    Number.isFinite(row.createdAt)
  );
}

export default function Maker() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');
  const secret = useRef('');
  const [pending, setPending] = useState<PendingEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState('');
  const [reason, setReason] = useState('');
  const active = useRef<AbortController | null>(null);
  const login = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function lock() {
    active.current?.abort();
    active.current = null;
    secret.current = '';
    setPending(null);
    setDraft('');
    setBusy(false);
    setEditing('');
    setReason('');
    setMessage('');
    setError('');
  }
  useEffect(() => {
    try {
      window.localStorage.removeItem('office-zoo.maker.token');
    } catch {
      /* storage unavailable */
    }
    window.addEventListener('pagehide', lock);
    return () => {
      window.removeEventListener('pagehide', lock);
      active.current?.abort();
      secret.current = '';
    };
  }, []);
  function focusPanel() {
    requestAnimationFrame(() => (login.current ?? heading.current)?.focus());
  }

  async function request(action?: { id: string; decision: 'approved' | 'rejected' }) {
    const key = secret.current || draft.trim();
    if (!key || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const path = action ? 'review/' + encodeURIComponent(action.id) : 'pending';
      const res = await fetch('/api/talkshow/maker/' + path, {
        method: action ? 'POST' : 'GET',
        cache: 'no-store',
        redirect: 'error',
        mode: 'same-origin',
        headers: { 'X-Maker-Token': key, ...(action ? { 'Content-Type': 'application/json' } : {}) },
        body: action
          ? JSON.stringify({
              decision: action.decision,
              rejectionReason: action.decision === 'rejected' ? reason.trim() : undefined,
            })
          : undefined,
        signal: controller.signal,
      });
      if (active.current !== controller) return;
      if (res.status === 401 || res.status === 403) {
        lock();
        setError('令牌无效或已更换，请重新输入。');
        focusPanel();
        return;
      }
      if (!res.ok) {
        setError(
          res.status === 503 && !action
            ? '审核暂不可用。请检查服务端令牌和存储后重试。'
            : res.status === 404 && action
              ? '这条投稿可能已处理，请刷新队列。'
              : '请求未成功，请稍后重试。',
        );
        return;
      }
      const data = await res.json();
      if (active.current !== controller) return;
      if (!action) {
        if (!Array.isArray(data?.pending) || !data.pending.every(isEntry)) throw Error();
        secret.current = key;
        setDraft('');
        setPending(data.pending);
        if (!data.pending.some((row: PendingEntry) => row.id === editing)) {
          setEditing('');
          setReason('');
        }
        setMessage('队列已更新。');
        focusPanel();
      } else {
        if (data?.id !== action.id || data?.status !== action.decision) throw Error();
        setPending((rows) => rows?.filter((e) => e.id !== action.id) ?? null);
        setEditing('');
        setReason('');
        setMessage(action.decision === 'approved' ? '已通过这条投稿。' : '已退回这条投稿。');
        focusPanel();
      }
    } catch {
      if (active.current === controller)
        setError(
          action ? '未能确认审核结果。请先刷新队列，核对后再操作。' : '未能读取队列。请检查连接后重试。',
        );
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <main className="maker">
      <div className="maker-shell">
        <header>
          <button data-home-link onClick={() => navigate('/')}>
            <Glyph name="back" />
            返回大厅
          </button>
          {pending && (
            <button
              onClick={() => {
                lock();
                focusPanel();
              }}
            >
              <Glyph name="lock" />
              退出审核
            </button>
          )}
        </header>
        <section className="maker-pane" aria-labelledby="maker-title">
          <div className="maker-kicker">
            <Glyph name={pending ? 'mic' : 'lock'} /> OFFICE ZOO · 单口剧场
          </div>
          <div className="maker-row">
            <h1 id="maker-title" ref={heading} tabIndex={-1}>
              {pending ? '待审核 · ' + pending.length : '投稿审核'}
            </h1>
            {pending && (
              <button disabled={busy} onClick={() => request()}>
                <Glyph name="retry" />
                刷新
              </button>
            )}
          </div>
          {!pending && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void request();
              }}
            >
              <p id="maker-help">仅供审核员使用。令牌只在本页生效，离开后需要重新输入。</p>
              <label htmlFor="maker-key">审核令牌</label>
              <input
                id="maker-key"
                type="password"
                ref={login}
                value={draft}
                autoComplete="off"
                spellCheck={false}
                aria-describedby="maker-help"
                disabled={busy}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError('');
                }}
              />
              <button type="submit" className="maker-primary" disabled={busy || !draft.trim()}>
                {busy ? '正在验证…' : '进入审核'}
                <Glyph name="next" />
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          <div role="status">{busy ? '正在处理…' : message}</div>
          {pending?.length === 0 && (
            <div className="maker-empty">
              <Glyph name="mic" size={28} />
              <strong>暂时没有待审投稿</strong>
              <span>新投稿会按收到的时间排列。</span>
            </div>
          )}
          {pending?.map((e) => (
            <article key={e.id}>
              <span>
                {new Date(e.createdAt).toLocaleString('zh-CN')} · {e.tag}
              </span>
              <h2>{e.title}</h2>
              <p>{e.text}</p>
              {editing === e.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (reason.trim()) void request({ id: e.id, decision: 'rejected' });
                  }}
                >
                  <label>
                    退回原因（投稿者可见）
                    <textarea
                      autoFocus
                      disabled={busy}
                      maxLength={200}
                      value={reason}
                      onChange={(ev) => setReason(ev.target.value)}
                    />
                  </label>
                  <div className="maker-row">
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() => {
                        setEditing('');
                        setReason('');
                      }}
                    >
                      取消
                    </button>
                    <button type="submit" className="maker-primary" disabled={busy || !reason.trim()}>
                      确认退回
                    </button>
                  </div>
                </form>
              ) : (
                <div className="maker-row">
                  <button disabled={busy || !!editing} onClick={() => setEditing(e.id)}>
                    退回修改
                  </button>
                  <button
                    className="maker-primary"
                    disabled={busy || !!editing}
                    onClick={() => request({ id: e.id, decision: 'approved' })}
                  >
                    通过投稿
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
