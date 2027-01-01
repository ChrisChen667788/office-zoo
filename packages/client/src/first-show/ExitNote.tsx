import { useLayoutEffect, useRef, useState } from 'react';
import { choices, exitText, type Reason } from './exitText';
import './exitNote.css';

// No page state, transcript, storage or network. Drafts never survive closing the sheet.
export function ExitNote() {
  const trigger = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(false);
  const [reason, choose] = useState<Reason>();
  const [context, include] = useState(false);
  const [failed, fail] = useState(false);
  const [exported, mark] = useState(false);
  function forget() {
    choose(undefined);
    include(false);
    fail(false);
    mark(false);
  }
  function close() {
    modal.current?.close?.();
    forget();
    setActive(false);
    if (!trigger.current?.closest('[hidden]')) trigger.current?.focus();
  }
  useLayoutEffect(() => {
    const d = modal.current;
    if (!d || !active) return;
    if (typeof d.showModal === 'function') {
      try {
        d.showModal();
      } catch {
        d.open = true;
      }
    } else d.open = true;
    d.querySelector('input')?.focus();
    const hide = () => {
      if (document.hidden) close();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', close);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', close);
    };
  }, [active]);
  const preview = exitText(reason, context);
  function save() {
    if (!preview) return;
    let url: string | undefined;
    try {
      const a = document.createElement('a');
      url = URL.createObjectURL(new Blob([preview], { type: 'text/plain;charset=utf-8' }));
      a.href = url;
      a.download = 'office-zoo-note.txt';
      document.body.append(a);
      try {
        a.click();
      } finally {
        a.remove();
      }
      fail(false);
      mark(true);
    } catch {
      mark(false);
      fail(true);
    } finally {
      if (url) {
        const objectURL = url;
        window.setTimeout(() => URL.revokeObjectURL(objectURL), 4000);
      }
    }
  }
  return (
    <>
      <button
        type="button"
        className="ozNoteOpen"
        ref={trigger}
        aria-haspopup="dialog"
        onClick={() => {
          forget();
          setActive(true);
        }}
      >
        记录问题（可选）
      </button>
      {active && (
        <dialog
          className="ozExitNote"
          ref={modal}
          aria-label="记录问题"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onClose={() => {
            forget();
            setActive(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <h2>留一份本地记录</h2>
          <p>不上传，不含姓名、对白或选择记录。</p>
          <fieldset>
            <legend>遇到了什么？</legend>
            {choices.map(([id, label]) => (
              <label key={id}>
                <input
                  type="radio"
                  name="issue"
                  value={id}
                  checked={reason === id}
                  onChange={() => {
                    choose(id);
                    fail(false);
                    mark(false);
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label>
            <input
              type="checkbox"
              checked={context}
              onChange={(e) => {
                include(e.currentTarget.checked);
                fail(false);
                mark(false);
              }}
            />
            附上场景名《晚班车》
          </label>
          <div className="ozNotePreview" role="status">
            {preview || '选择后可在这里核对文件全文。'}
          </div>
          <p>关闭清空草稿，已下载的文件仍在本机。</p>
          {failed && <p role="alert">下载失败。可复制上文或重试。</p>}
          {exported && <p role="status">请在浏览器中确认下载。</p>}
          <div className="ozNoteActions">
            <button type="button" onClick={close}>
              清空并关闭
            </button>
            <button type="button" onClick={save} className="ozPrimary" disabled={!preview}>
              {failed ? '重试下载' : '保存到本机'}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
