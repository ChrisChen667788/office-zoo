import FrameDesk from './FrameDesk';
import ClipReview from './ClipReview';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Sheet from '../components/ui/Sheet';
import { captions } from './performance';
import {
  addPeer,
  previewPeer,
  cueId,
  edit,
  impact,
  original,
  pack,
  result,
  summary,
  unpack,
  type Drafts,
} from './rehearsal';
import './rehearsal.css';

const clock = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)].map((x) => String(x).padStart(2, '0')).join(':');
type Copy = { drafts: Drafts; at?: number; saved?: Drafts };
export type Work = Copy & { beforeMerge?: Copy };
export default function RehearsalSheet({
  work,
  setWork,
  initial,
  close,
  listen,
  listenCut,
  unavailable,
  busy,
  error,
  stop,
}: {
  work: Work;
  setWork: (w: Work) => void;
  initial: number;
  close: () => void;
  listen: (n: number) => void;
  listenCut: (at: number, end: number) => void;
  unavailable: boolean;
  busy: boolean;
  error: boolean;
  stop: () => void;
}) {
  const [message, say] = useState('');
  const [pending, check] = useState<Drafts | null>(null);
  const [reading, load] = useState(false);
  const chooser = useRef<HTMLSelectElement>(null);
  const [backup, recordBackup] = useState<Drafts | null>(null);
  const returning = useRef(false);
  useLayoutEffect(() => {
    if (pending || reading) returning.current = true;
    else if (returning.current) {
      returning.current = false;
      chooser.current?.focus();
    }
  }, [pending, reading]);
  const input = useRef<HTMLInputElement>(null),
    serial = useRef(0);
  useEffect(
    () => () => {
      serial.current++;
    },
    [],
  );
  const { drafts } = work;
  const n = work.at ?? initial,
    cue = captions[n],
    pair = drafts[n] ?? original(n);
  const { changed, todo } = summary(drafts);
  const { text, conflict } = result(n, pair);
  const { links, pair: related, seconds, clips } = impact(n);
  const go = (i: number) => {
    stop();
    setWork({ ...work, at: i });
    say('');
  };
  const change = (next: Drafts) => {
    setWork({ drafts: next, at: n });
    say('');
  };
  const save = (merge: boolean) => {
    try {
      const bytes = pack(drafts, merge);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }));
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = 'meeting-light-' + (merge ? 'proposal' : 'pair') + '.json';
        a.click();
        if (!merge) recordBackup(drafts);
        say(merge ? '已请求下载选定台词。双稿请另存。' : '已请求下载双稿，请在下载目录确认。');
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch {
      say('草稿含无效字符或下载失败。请检查台词，仍可在这里修改。');
    }
  };
  async function read(file: File) {
    const id = ++serial.current;
    stop();
    load(true);
    say('');
    try {
      if (file.size > 180000) throw Error();
      const d = unpack(await file.text());
      if (id === serial.current) {
        if (!summary(d).changed.length) throw Error();
        check(d);
      }
    } catch {
      if (id === serial.current) say('无法导入。请选用同版《会议室的灯》双稿文件，现稿已保留。');
    } finally {
      if (id === serial.current) load(false);
    }
  }
  const preview = pending ? previewPeer(drafts, pending) : null;
  function apply(peer: boolean, partial = false) {
    if (!pending) return;
    try {
      const next = partial && preview ? preview.drafts : peer ? addPeer(drafts, pending) : pending;
      if (peer && next === drafts) {
        say('相同台词已在乙稿中，两份稿子均未覆盖。');
        check(null);
        return;
      }
      const { todo, changed } = summary(next);
      setWork({
        drafts: next,
        at: (peer ? preview?.review[0] : undefined) ?? todo[0] ?? changed[0] ?? n,
        saved: peer ? undefined : next,
        beforeMerge: peer ? { drafts, at: n, saved: work.saved } : undefined,
      });
      say(
        partial && preview
          ? '已并入 ' + preview.accepted.length + ' 拍。另有 ' + preview.held.length + ' 拍保留在原文件。'
          : peer
            ? '已并入乙稿，请逐拍核对。'
            : '已打开双稿，可继续编辑。',
      );
    } catch {
      say('对方有待定台词，或本地乙稿已修改。两份稿子均未覆盖。');
    }
    check(null);
  }
  const canOpen = changed.length === 0 || work.saved === drafts;
  return (
    <Sheet className="ozRehearse" title="双稿排练" closeLabel="退出排练" onClose={close}>
      <div className="rhBody">
        <div className="rhStats">
          <span>会议室的灯</span>
          <span aria-live="polite">
            {changed.length} 拍改动　{todo.length} 拍待定
          </span>
        </div>
        <fieldset disabled={!!pending || reading}>
          <div className="rhNav">
            <button onClick={() => go(n - 1)} disabled={!n} aria-label="上一拍">
              上一拍
            </button>
            <select
              ref={chooser}
              aria-label="选择排练拍"
              value={n}
              onChange={(e) => go(Number(e.target.value))}
            >
              {captions.map((c, i) => (
                <option value={i} key={cueId(i)}>
                  {i + 1} / {captions.length} · {clock(c.at)}
                  {todo.includes(i) ? ' 待定' : changed.includes(i) ? ' 已改' : ''}
                </option>
              ))}
            </select>
            <button onClick={() => go(n + 1)} disabled={n === captions.length - 1}>
              下一拍
            </button>
          </div>
          {work.beforeMerge && (
            <div className="rhRow rhUndo">
              <small>可还原到并入前。再次编辑后失效。</small>
              <button
                type="button"
                onClick={() => {
                  if (!work.beforeMerge) return;
                  stop();
                  setWork(work.beforeMerge);
                  chooser.current?.focus();
                  say('已撤销并入，两稿和之前的选择都已还原。');
                }}
              >
                撤销并入
              </button>
            </div>
          )}
          <div className="rhCue">
            <div>
              <small>
                原句　{seconds} 秒 · {cue.prop}
                {clips.length ? ' / ' + clips.join('、') : ''}
              </small>
              <p>{cue.text}</p>
            </div>
            <button onClick={() => (busy ? stop() : listen(n))} disabled={unavailable}>
              {unavailable ? '原声不可用' : busy ? '停止回听' : '回听原声'}
            </button>
          </div>
          {error && <p role="alert">回听中断，请重试。两份草稿仍在。</p>}
          <div className="rhCols">
            {(['a', 'b'] as const).map((key, i) => {
              const count = Array.from(pair[key].trim()).length,
                label = i ? '乙稿' : '甲稿';
              return (
                <div className="rhTake" key={key}>
                  <label htmlFor={'rh-' + key}>
                    {label}
                    <small>
                      {count - Array.from(cue.text).length > 0 ? '+' : ''}
                      {count - Array.from(cue.text).length} 字 · 原时长不变
                    </small>
                  </label>
                  <textarea
                    id={'rh-' + key}
                    aria-label={label}
                    value={pair[key]}
                    maxLength={240}
                    rows={2}
                    onChange={(e) => change(edit(drafts, n, key, e.target.value))}
                  />
                  <div className="rhRow">
                    <button
                      aria-label={label + '还原'}
                      disabled={pair[key] === cue.text}
                      onClick={() => change(edit(drafts, n, key, cue.text))}
                    >
                      还原
                    </button>
                    {conflict && (
                      <button
                        disabled={!pair[key].trim()}
                        aria-pressed={pair.pick === key}
                        onClick={() => {
                          const { pick, ...two } = pair;
                          change({ ...drafts, [n]: pick === key ? two : { ...two, pick: key } });
                        }}
                      >
                        {pair.pick === key ? '撤回选择' : '采用' + label}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="rhResult">
            <span role="status">
              {!text?.trim()
                ? conflict
                  ? '两稿不同，请选择一份非空台词。'
                  : '台词为空，请填写或还原。'
                : drafts[n]
                  ? '拟用　' + text
                  : '双稿均与原句相同'}
            </span>
            {todo.length > 0 && (
              <button onClick={() => go(todo.find((i) => i > n) ?? todo[0])}>下一待定</button>
            )}
          </div>
          {(related.length > 0 || links.length > 0) && (
            <div className="rhRow rhLinks">
              {related.map((i) => (
                <button key={i} onClick={() => go(i)}>
                  同句 · 第 {i + 1} 拍
                </button>
              ))}
              {links.map(({ tag, index }) => (
                <button key={tag} onClick={() => go(index)}>
                  {tag} · 第 {index + 1} 拍
                </button>
              ))}
            </div>
          )}
          <FrameDesk stop={stop} />
          <ClipReview listen={listenCut} busy={busy} stop={stop} unavailable={unavailable} />
          <div className="rhRow rhFile">
            <input
              type="file"
              hidden
              ref={input}
              accept=".json,application/json"
              aria-label="双稿文件"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void read(f);
              }}
            />
            <button onClick={() => input.current?.click()}>导入双稿</button>
            <button onClick={() => save(false)} disabled={!changed.length}>
              保存双稿
            </button>
            <button
              className="rhDone"
              onClick={() => save(true)}
              disabled={!changed.length || todo.length > 0}
            >
              导出选稿
            </button>
          </div>
        </fieldset>
        {backup === drafts && !canOpen && !pending && !reading && (
          <div className="rhImport">
            <p>下载被取消或拦截时，请重新保存。确认文件后才可替换整份草稿。</p>
            <button
              onClick={() => {
                setWork({ ...work, saved: drafts });
                recordBackup(null);
                chooser.current?.focus();
              }}
            >
              已确认双稿文件
            </button>
          </div>
        )}
        {pending && preview && (
          <div className="rhImport">
            <p>
              文件中有 {summary(pending).changed.length} 拍改动。并入时保留甲稿，暂留的台词请在原文件中核对。
              {!canOpen ? '如需替换，请先保存当前双稿。' : ''}
            </p>
            <div className="rhPreview" aria-label="并入预览" role="region" tabIndex={0}>
              <strong>
                可并入 {preview.accepted.length} 拍 · 相同 {preview.same.length} 拍 · 暂留{' '}
                {preview.held.length} 拍
              </strong>
              {preview.held.map(({ n: i, reason }) => (
                <div key={i} className="rhBlocked">
                  <span>
                    第 {i + 1} 拍 · {clock(captions[i].at)} ·{}
                    {reason === 'pending' ? '对方未选定或留空' : '乙稿已有不同台词'}
                  </span>
                  {reason === 'occupied' && <p>本地乙稿　{drafts[i].b.trim() || '（空白）'}</p>}
                  <p>来稿　{result(i, pending[i]).text?.trim() || '请回原文件确认'}</p>
                </div>
              ))}
              {preview.accepted.map((i) => (
                <div key={i}>
                  <span>
                    第 {i + 1} 拍 · {clock(captions[i].at)}　{captions[i].prop} · {impact(i).seconds} 秒
                  </span>
                  {preview.review.includes(i) && <p>保留甲稿，待选　{drafts[i].a.trim() || '（空白）'}</p>}
                  <p>拟入乙稿　{preview.drafts[i].b}</p>
                </div>
              ))}
            </div>
            <div className="rhRow">
              <button autoFocus onClick={() => check(null)}>
                取消导入
              </button>
              {preview.held.length && preview.accepted.length ? (
                <button className="rhDone" onClick={() => apply(true, true)}>
                  只并入可用的 {preview.accepted.length} 拍
                </button>
              ) : (
                <button onClick={() => apply(true)}>并入乙稿</button>
              )}
              {canOpen && (
                <button onClick={() => apply(false)}>{changed.length ? '替换两稿' : '打开双稿'}</button>
              )}
            </div>
          </div>
        )}
        <p role="status" className="rhFeedback">
          {reading ? '正在核对台本…' : message}
        </p>
        <p className="rhHelp">
          只回听在播原声，不会改动演出。关窗后草稿暂留本页，离开前请保存双稿。选稿仅供审阅。
        </p>
      </div>
    </Sheet>
  );
}
