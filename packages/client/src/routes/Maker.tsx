import { topic, regionName } from '../utils/manuscript';
import { useState, useRef, useEffect } from 'react';
import { Desk, Heading, Cover, Notice } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Glyph from '../components/ui/Glyph';
import './identity.css';
const TOKEN_KEY = 'office-zoo.maker.token';

interface PendingEntry {
  id: string;
  userId: string;
  title: string;
  text: string;
  tag: string;
  region?: string;
  modNotes?: string;
  createdAt: number;
}

type Choice = 'approved' | 'rejected';
function meta(item: PendingEntry) {
  return [topic(item.tag), regionName(item.region)].filter(Boolean).join(' · ');
}
function saved() {
  try {
    return !!localStorage.getItem(TOKEN_KEY);
  } catch {
    return false;
  }
}
function reason(status: number) {
  if (status === 401 || status === 403) return '口令无效，请重新输入。';
  if (status === 503) return '当前服务尚未开放审核。';
  return '暂时无法读取队列，请检查网络后重试。';
}
function valid(e: PendingEntry) {
  return (
    [e.id, e.title, e.text, e.userId, e.tag].every((s) => typeof s === 'string') &&
    Number.isFinite(e.createdAt) &&
    [e.region, e.modNotes].every((v) => v == null || typeof v === 'string')
  );
}
export default function Maker() {
  const [legacy, setLegacy] = useState(saved),
    [pass, type] = useState('');
  const [list, setList] = useState<PendingEntry[]>();
  const [query, filter] = useState(''),
    [error, fail] = useState(''),
    [success, say] = useState('');
  const [selected, open] = useState<PendingEntry>();
  const [choice, choose] = useState<Choice>();
  const [drafts, save] = useState(new Map<string, string>());
  const [busy, lock] = useState(false),
    [stale, mark] = useState(false);
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const note = selected ? drafts.get(selected.id) || '' : '';
  const matches = list?.filter((e) =>
    [e.title, e.text, e.tag, e.region, meta(e)].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  );
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  function forget() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      setLegacy(false);
    } catch {
      fail('未能清除旧口令，请检查浏览器存储权限。');
    }
  }
  function close() {
    if (busy) return;
    open(undefined);
    choose(undefined);
    fail('');
    mark(false);
  }
  function leave() {
    close();
    type('');
    setList(undefined);
    save(new Map());
    filter('');
    say('');
    forget();
  }
  async function run(entry?: PendingEntry) {
    if (!pass.trim() || request.current || (entry && !choice)) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    lock(true);
    fail('');
    say('');
    try {
      const headers = { 'X-Maker-Token': pass.trim() };
      const r = entry
        ? await fetch('/api/talkshow/maker/review/' + encodeURIComponent(entry.id), {
            method: 'POST',
            signal: controller.signal,
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: choice,
              rejectionReason: choice === 'rejected' && note.trim() ? note.trim() : undefined,
            }),
          })
        : await fetch('/api/talkshow/maker/pending', {
            headers,
            cache: 'no-store',
            signal: controller.signal,
          });
      const data = await r.json().catch(() => null);
      if (request.current !== controller) return;
      if (!entry) {
        if (!r.ok) {
          fail(reason(r.status));
          return;
        }
        if (!Array.isArray(data?.pending) || !data.pending.every(valid)) throw Error();
        setList(data.pending);
        open(undefined);
        choose(undefined);
        mark(false);
        save(new Map([...drafts].filter(([id]) => data.pending.some((e: PendingEntry) => e.id === id))));
      } else {
        if (r.status === 404 || r.status === 409) {
          fail('这条投稿已处理或已移除，请刷新队列。');
          mark(true);
          return;
        }
        if (r.status === 401 || r.status === 403) {
          fail('口令已失效，请退出后重新进入。');
          mark(true);
          return;
        }
        if (!r.ok || data?.id !== entry.id || data?.status !== choice) throw Error();
        setList((prev) => prev?.filter((e) => e.id !== entry.id));
        save((prev) => {
          const next = new Map(prev);
          next.delete(entry.id);
          return next;
        });
        open(undefined);
        choose(undefined);
        say('《' + entry.title + '》已' + (choice === 'approved' ? '通过' : '退回'));
      }
      requestAnimationFrame(() => heading.current?.focus());
    } catch {
      if (request.current === controller) {
        fail(entry ? '未能确认审核结果。请先刷新队列，仍待审核的稿件会保留退回说明。' : reason(0));
        if (entry) mark(true);
      }
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        lock(false);
      }
    }
  }
  return (
    <Desk tone="stage" back="回大厅" to="/">
      {!list ? (
        <div className="maker-auth desk-stack">
          <Cover title="段子审核" label="OFFICE ZOO　 /　 编辑室">
            <p>查看待审投稿，挑选进入精选池的段子。</p>
          </Cover>
          <form
            className="desk-panel desk-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
            autoComplete="off"
          >
            <Heading icon="lock">审核员入口</Heading>
            <label>
              审核口令
              <input
                className="desk-field mt-2"
                type="password"
                required
                autoComplete="off"
                disabled={busy}
                value={pass}
                onChange={(e) => {
                  type(e.target.value);
                  fail('');
                }}
                placeholder="请输入审核口令"
              />
            </label>
            <p className="desk-detail">点击进入时才验证口令。新输入的口令只在当前页面使用。</p>
            {legacy && (
              <div className="desk-line">
                <button
                  type="button"
                  className="desk-btn"
                  disabled={busy}
                  onClick={() => {
                    try {
                      type(localStorage.getItem(TOKEN_KEY) || '');
                    } catch {
                      fail('无法读取旧口令。');
                    }
                  }}
                >
                  填入旧版保存的口令
                </button>
                <button type="button" className="desk-btn desk-danger" onClick={forget}>
                  清除旧口令
                </button>
              </div>
            )}
            {error && <Notice error>{error}</Notice>}
            <button className="desk-btn" type="submit" data-primary disabled={!pass.trim() || busy}>
              <Glyph name="shield" />
              {busy ? '正在验证…' : '进入审核队列'}
            </button>
          </form>
        </div>
      ) : (
        <section className="desk-panel desk-stack">
          <div className="id-top">
            <h1 ref={heading} tabIndex={-1}>
              待审核 · {list.length}
            </h1>
            <button className="desk-btn" disabled={busy} onClick={leave}>
              退出审核
            </button>
          </div>
          <div className="desk-line">
            <input
              className="desk-field grow"
              aria-label="搜索投稿"
              type="search"
              value={query}
              onChange={(e) => filter(e.target.value)}
              placeholder="搜索标题、正文或标签"
            />
            <button className="desk-btn" disabled={busy} onClick={() => run()}>
              <Glyph name="retry" size={17} />
              刷新
            </button>
          </div>
          {!selected && error && <Notice error>{error}</Notice>}
          {success && <Notice>{success}</Notice>}
          <div className="maker-queue">
            {matches?.length ? (
              matches.map((e) => (
                <button
                  key={e.id}
                  disabled={busy}
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    open(e);
                    fail('');
                    say('');
                  }}
                  aria-haspopup="dialog"
                >
                  <span>
                    <small>
                      {new Date(e.createdAt).toLocaleDateString()} · {meta(e)}
                    </small>
                    {e.title}
                    {drafts.get(e.id) && ' · 有草稿'}
                  </span>
                  <Glyph name="right" />
                </button>
              ))
            ) : list.length ? (
              <div className="desk-empty">
                没有匹配的投稿
                <button className="desk-btn" onClick={() => filter('')}>
                  清空搜索
                </button>
              </div>
            ) : (
              <div className="desk-empty">队列已清空，稍后可刷新查看新投稿。</div>
            )}
          </div>
        </section>
      )}
      {selected && (
        <Sheet title={choice ? '确认审核结果' : '查看投稿'} onClose={close}>
          <div className="desk-confirm">
            <h3 className="text-xl font-bold">{selected.title}</h3>
            <p className="desk-detail">
              {meta(selected)} · {new Date(selected.createdAt).toLocaleString()}
              <br />
              作者 {selected.userId.slice(0, 12)}
            </p>
            <p style={{ whiteSpace: 'pre-wrap' }}>{selected.text}</p>
            {selected.modNotes && <p className="desk-detail">审核提示　{selected.modNotes}</p>}
            {!choice ? (
              <div className="desk-line">
                <button className="desk-btn grow" onClick={() => choose('rejected')}>
                  退回
                </button>
                <button className="desk-btn grow" data-primary onClick={() => choose('approved')}>
                  通过
                </button>
              </div>
            ) : (
              <>
                {choice === 'rejected' ? (
                  <label>
                    退回说明（选填） · {note.length} / 200
                    <textarea
                      className="desk-field mt-2"
                      rows={3}
                      value={note}
                      disabled={busy || stale}
                      maxLength={200}
                      onChange={(e) => save(new Map(drafts).set(selected.id, e.target.value))}
                    />
                  </label>
                ) : (
                  <p>通过后，这条段子将进入精选池。</p>
                )}
                {error && <Notice error>{error}</Notice>}
                {stale ? (
                  <button className="desk-btn" disabled={busy} onClick={() => run()}>
                    刷新队列
                  </button>
                ) : (
                  <div className="desk-line">
                    <button className="desk-btn" disabled={busy} onClick={() => choose(undefined)}>
                      返回修改
                    </button>
                    <button
                      className={'desk-btn grow ' + (choice === 'rejected' ? 'desk-danger' : '')}
                      data-primary={choice === 'approved' || undefined}
                      disabled={busy}
                      onClick={() => run(selected)}
                    >
                      {busy ? '提交中…' : choice === 'approved' ? '确认通过' : '确认退回'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
