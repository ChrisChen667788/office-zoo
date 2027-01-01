import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUserId } from '../utils/userId';
import {
  blank,
  draftProblem,
  readDraft,
  receiptId,
  regionName,
  regions,
  topic,
  topics,
  type Manuscript,
} from '../utils/manuscript';
import { Desk, Cover, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import './manuscript.css';

type Entry = Omit<Manuscript, 'region'> & {
  id: string;
  region?: string;
  likes: number;
  createdAt: number;
  status?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
};
const labels = { pending: '待审核', approved: '已通过', rejected: '未通过' };
const base = '/api/talkshow/ugc/';
function entries(rows: Entry[], mine = false) {
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (e) =>
        e &&
        typeof e.title === 'string' &&
        typeof e.text === 'string' &&
        typeof e.id === 'string' &&
        Number.isFinite(e.likes) &&
        Number.isFinite(e.createdAt) &&
        (!mine || (!!e.status && Object.hasOwn(labels, e.status))),
    )
  )
    throw Error();
  return rows;
}
const featured = (d: { entries: Entry[] }) => entries(d.entries);
const submitted = (d: { submissions: Entry[] }) => entries(d.submissions, true);
function meta(e: { tag: string; region?: string }) {
  return [topic(e.tag), regionName(e.region)].filter(Boolean).join(' · ');
}
function Like({ entry }: { entry: Entry }) {
  const [status, set] = useState<'ready' | 'saving' | 'liked' | 'shared' | 'failed'>('ready');
  const [likes, count] = useState(entry.likes);
  async function like() {
    set('saving');
    try {
      const r = await fetch(base + 'like/' + encodeURIComponent(entry.id), {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 409) {
        set('shared');
        return;
      }
      if (!r.ok) throw Error();
      const data = await r.json();
      if (data.id !== entry.id || !Number.isFinite(data.likes)) throw Error();
      count(data.likes);
      set('liked');
    } catch {
      set('failed');
    }
  }
  return (
    <div className="desk-line">
      <button className="desk-btn" onClick={like} disabled={status !== 'ready' && status !== 'failed'}>
        <Glyph name="heart" solid={status === 'liked'} />
        {
          { ready: '点赞', saving: '发送中', liked: '已点赞', shared: '已点过赞', failed: '重新点赞' }[status]
        }{' '}
        {likes}
      </button>
      <span className="desk-detail" role="status">
        {status === 'shared' ? '当前网络已为这条投稿点过赞。' : status === 'failed' ? '未确认点赞结果。' : ''}
      </span>
    </div>
  );
}

export default function TalkshowUgc() {
  const [params] = useSearchParams();
  const target = params.get('entry');
  const user = getUserId();
  const storage = 'oz:manuscript:' + user;
  const [draft, setDraft] = useState(() => readDraft(storage));
  const [cache, setCache] = useState<'unavailable' | 'restored' | 'saved'>(
    draft === blank ? 'saved' : 'restored',
  );
  const [problem, setProblem] = useState(false);
  const [modal, setModal] = useState<'preview' | 'clear' | Entry | null>(null);
  const [receipt, setReceipt] = useState<{ error: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [edition, setEdition] = useState<'mine' | 'best'>(target ? 'best' : 'mine');
  const mine = useDeskData(base + 'me', submitted, user);
  const best = useDeskData(base + 'monthly?limit=10', featured);
  const list = edition === 'mine' ? mine : best;
  const opened = useRef<string | null>(null);
  const editor = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const hasDraft = !!(draft.title || draft.text);
  const bad = draftProblem(draft);
  const [undo, setUndo] = useState<Manuscript | null>(null);

  useEffect(() => {
    if (!target || !best.value || target === opened.current) return;
    const item = best.value.find((e) => e.id === target);
    if (item) {
      opened.current = target;
      setModal(item);
    }
  }, [target, best.value]);

  function save(next: Manuscript) {
    setDraft(next);
    try {
      if (next.title || next.text) sessionStorage.setItem(storage, JSON.stringify(next));
      else sessionStorage.removeItem(storage);
      setCache('saved');
    } catch {
      setCache('unavailable');
    }
  }
  function change(patch: Partial<Manuscript>) {
    setUndo(null);
    setReceipt(null);
    save({ ...draft, ...patch, requestId: undefined });
  }
  function openEditor(next: Manuscript) {
    setUndo(hasDraft ? draft : null);
    save(next);
    setModal(null);
    setReceipt(null);
    setProblem(false);
    requestAnimationFrame(() => editor.current?.focus());
  }
  function preview() {
    if (busy) return;
    if (bad) {
      setProblem(true);
      (bad === 'title' ? editor : body).current?.focus();
      return;
    }
    setModal('preview');
  }
  async function submit() {
    if (sending.current || bad) return;
    sending.current = true;
    setBusy(true);
    setReceipt(null);
    setUndo(null);
    setModal(null);
    const requestId = draft.requestId ?? receiptId();
    save({ ...draft, requestId });
    try {
      const r = await fetch(base + 'submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': user },
        body: JSON.stringify({
          ...draft,
          title: draft.title.trim(),
          text: draft.text.trim(),
          region: draft.region || undefined,
          requestId,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (r.status === 429) {
        setReceipt({ error: true, message: '当前网络每小时最多投 3 次。正文已保留，请稍后再试。' });
        return;
      }
      const data = await r.json();
      if (!r.ok) {
        if (r.status === 400) {
          setReceipt({
            error: true,
            message: typeof data.error === 'string' ? data.error : '请检查标题和正文。',
          });
          return;
        }
        throw Error();
      }
      if (!data.id || !Object.hasOwn(labels, data.status)) throw Error();
      setEdition('mine');
      mine.retry();
      if (data.status === 'rejected') {
        setReceipt({
          error: true,
          message: '审核未通过，原稿已保留。' + String(data.message || '请修改后再投。').replace(/^✗\s*/, ''),
        });
      } else {
        save(blank);
        setProblem(false);
        setReceipt({
          error: false,
          message: data.status === 'pending' ? '已送审。可在「我的投稿」查看进度。' : '这篇稿件已通过审核。',
        });
      }
    } catch {
      setReceipt({ error: true, message: '还没收到回执。可查看我的投稿，或原样重试，同一份稿件只收一次。' });
      mine.retry();
    } finally {
      sending.current = false;
      setBusy(false);
      requestAnimationFrame(() => alert.current?.focus());
    }
  }
  return (
    <Desk back="班味单口" to="/talkshow" tone="stage">
      <Cover label="开放麦　/　听众投稿" title="把今天写成段子">
        <p>用化名，审核通过后公开。</p>
      </Cover>
      <div className="desk-grid">
        <section className="desk-panel">
          <Heading
            icon="pen"
            aside={
              <span className="ms-saved">
                {cache === 'unavailable'
                  ? '无法暂存，请先复制原稿'
                  : hasDraft
                    ? cache === 'restored'
                      ? '已恢复本页草稿'
                      : '已暂存到当前标签页'
                    : '关闭标签页将清除草稿'}
              </span>
            }
          >
            写一段
          </Heading>
          {import.meta.env.VITE_OZ_FIRST_SHOW === '1' && <a
            href="/talkshow/first?rehearse=1" target="_blank" rel="noopener noreferrer"
            style={{display:'inline-flex',alignItems:'center',minHeight:44,textDecoration:'underline',textUnderlineOffset:4}}
          >另开《会议室的灯》双稿排练 · 不带入投稿</a>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              preview();
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                preview();
              }
            }}
          >
            <fieldset className="desk-fields" disabled={busy}>
              <div>
                <div className="desk-caption" data-error={problem && bad === 'title'}>
                  <label htmlFor="ms-title">标题</label>
                  <span id="ms-title-hint">
                    {draft.title.trim().length < 4 ? '至少 4 字 · ' : ''}
                    {draft.title.trim().length} / 40
                  </span>
                </div>
                <input
                  ref={editor}
                  id="ms-title"
                  aria-describedby="ms-title-hint"
                  aria-invalid={problem && bad === 'title'}
                  value={draft.title}
                  maxLength={40}
                  placeholder="例：一场本可以取消的会"
                  className="desk-field"
                  onChange={(e) => change({ title: e.target.value })}
                />
              </div>
              <div>
                <div className="desk-caption" data-error={problem && bad === 'text'}>
                  <label htmlFor="ms-body">正文</label>
                  <span id="ms-text-hint">
                    {draft.text.trim().length < 30 ? '至少 30 字 · ' : ''}
                    {draft.text.trim().length} / 800
                  </span>
                </div>
                <textarea
                  ref={body}
                  id="ms-body"
                  aria-describedby="ms-text-hint"
                  aria-invalid={problem && bad === 'text'}
                  rows={6}
                  maxLength={800}
                  value={draft.text}
                  placeholder={'组长说，这周要少开点会。\n\n为了讨论怎么少开会，我们又约了三个会。'}
                  className="desk-field"
                  onChange={(e) => change({ text: e.target.value })}
                />
              </div>
              <div className="desk-pair">
                {(['tag', 'region'] as const).map((key) => (
                  <div key={key}>
                    <div className="desk-caption">
                      <label htmlFor={'ms-' + key}>{key === 'tag' ? '话题' : '地区（选填）'}</label>
                    </div>
                    <select
                      id={'ms-' + key}
                      className="desk-field"
                      value={draft[key]}
                      onChange={(e) => change({ [key]: e.target.value })}
                    >
                      {Object.entries(key === 'tag' ? topics : regions).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              {problem && bad && (
                <Notice error>
                  {bad === 'title' ? '标题至少要有 4 个字。' : '正文至少要有 30 个字。'}首尾空格不计入。
                </Notice>
              )}
              {undo && (
                <div className="desk-line" role="status">
                  原稿可恢复
                  <button
                    type="button"
                    className="desk-btn"
                    onClick={() => {
                      save(undo);
                      setUndo(null);
                      editor.current?.focus();
                    }}
                  >
                    <Glyph name="undo" />
                    撤销
                  </button>
                </div>
              )}
              <div className="desk-line">
                {hasDraft && (
                  <button type="button" className="desk-btn" onClick={() => setModal('clear')}>
                    <Glyph name="bin" size={16} />
                    清空
                  </button>
                )}
                <button type="submit" className="desk-btn grow" data-primary>
                  {busy ? '正在送审…' : '预览投稿'}
                  <Glyph name="next" />
                </button>
              </div>
            </fieldset>
          </form>
          <div ref={alert} tabIndex={-1} className="ms-receipt">
            {receipt && <Notice error={receipt.error}>{receipt.message}</Notice>}
          </div>
        </section>
        <section className="desk-panel">
          <div className="ms-switch" role="group" aria-label="稿件列表">
            <button aria-pressed={edition === 'mine'} onClick={() => setEdition('mine')}>
              <Glyph name="book" size={17} />
              我的投稿
            </button>
            <button aria-pressed={edition === 'best'} onClick={() => setEdition('best')}>
              <Glyph name="star" size={17} />
              月度精选
            </button>
          </div>
          <div className="desk-caption">
            <span>{edition === 'best' ? '近 30 天 · 按点赞数排序' : '仅关联当前浏览器'}</span>
            <button className="oz-icon" aria-label="刷新列表" onClick={list.retry}>
              <Glyph name="retry" />
            </button>
          </div>
          {edition === 'best' && target && best.value && !best.value.some((e) => e.id === target) && (
            <p className="desk-detail">这条投稿已不在精选中。</p>
          )}
          {!list.value ? (
            <LoadState {...list} label="稿件" />
          ) : !list.value.length ? (
            <div className="ms-empty">
              <Glyph name={edition === 'mine' ? 'book' : 'mic'} size={32} />
              <strong>{edition === 'mine' ? '还没有投稿' : '本月还没有精选'}</strong>
              <p>
                {edition === 'mine'
                  ? '送审后，来这里看进度和审核意见。'
                  : '通过审核的段子会在这里按点赞数排列。'}
              </p>
            </div>
          ) : (
            list.value.map((e) => (
              <button key={e.id} className="ms-item" disabled={busy} onClick={() => setModal(e)}>
                <span>
                  <strong>{e.title}</strong>
                  <small>
                    {topic(e.tag)} · {new Date(e.createdAt).toLocaleDateString('zh-CN')}
                  </small>
                </span>
                {e.status ? (
                  <span data-status={e.status}>{labels[e.status]}</span>
                ) : (
                  <span>
                    <Glyph name="heart" size={15} />
                    {e.likes}
                  </span>
                )}
                <Glyph name="right" size={16} />
              </button>
            ))
          )}
        </section>
      </div>
      {modal === 'clear' && (
        <Sheet title="清空草稿？" onClose={() => setModal(null)}>
          <div className="desk-confirm">
            <p>只清空当前标签页中的草稿。已提交的稿件会保留。</p>
            <div className="desk-pair">
              <button className="desk-btn" onClick={() => setModal(null)}>
                继续写
              </button>
              <button className="desk-btn desk-danger" onClick={() => openEditor(blank)}>
                清空草稿
              </button>
            </div>
          </div>
        </Sheet>
      )}
      {modal && modal !== 'clear' && (
        <Sheet
          title={modal === 'preview' ? '确认投稿' : modal.status ? '我的投稿' : '月度精选'}
          onClose={() => setModal(null)}
        >
          <div className="desk-confirm">
            <div>
              <div className="desk-detail">{meta(modal === 'preview' ? draft : modal)}</div>
              <h3 className="ms-head">{(modal === 'preview' ? draft : modal).title}</h3>
            </div>
            <p className="ms-copy">{(modal === 'preview' ? draft : modal).text}</p>
            {modal === 'preview' ? (
              <>
                <p className="desk-detail">
                  避免真实姓名、公司名和隐私。每个网络每小时最多提交 3 次，送审后无法自行撤回。
                </p>
                <div className="desk-pair">
                  <button className="desk-btn" onClick={() => setModal(null)}>
                    继续修改
                  </button>
                  <button className="desk-btn" data-primary onClick={submit}>
                    <Glyph name="send" size={16} />
                    确认送审
                  </button>
                </div>
              </>
            ) : modal.status ? (
              <>
                <p>
                  {labels[modal.status]}　{modal.rejectionReason || ''}
                  {modal.status === 'approved' && modal.likes + ' 赞'}
                </p>
                {modal.status === 'rejected' && (
                  <button
                    className="desk-btn"
                    disabled={busy}
                    onClick={() =>
                      openEditor({
                        title: modal.title,
                        text: modal.text,
                        tag: modal.tag,
                        region: modal.region || '',
                      })
                    }
                  >
                    <Glyph name="pen" />
                    {hasDraft ? '替换草稿并修改' : '修改这篇稿件'}
                  </button>
                )}
              </>
            ) : (
              <Like entry={modal} />
            )}
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
