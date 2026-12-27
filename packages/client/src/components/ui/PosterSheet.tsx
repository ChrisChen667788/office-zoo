import { useState, useEffect } from 'react';
import Sheet from './Sheet';
import Glyph from './Glyph';
import { Notice } from './Desk';
import { trackEvent } from '../../utils/analytics';
export default function PosterSheet({
  render,
  name,
  title,
  onClose,
  kind,
}: {
  render: () => Promise<Blob>;
  name: string;
  title: string;
  onClose: () => void;
  kind: 'fortune' | 'profile' | 'weekly' | 'duel';
}) {
  const [file, setFile] = useState<File>();
  const [src, setSrc] = useState('');
  const [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  const [busy, lock] = useState(false),
    [message, say] = useState('');
  useEffect(() => {
    let live = true,
      url = '';
    fail(false);
    Promise.resolve()
      .then(() => (live ? render() : undefined))
      .then((blob) => {
        if (!blob || !live) return;
        const result = new File([blob], name + '.png', { type: 'image/png' });
        url = URL.createObjectURL(result);
        setFile(result);
        setSrc(url);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [render, name, attempt]);
  function log(action: string) {
    trackEvent('share_card_generated', { card_type: kind, action });
  }
  async function send(action: 'copy' | 'share') {
    if (!file || busy) return;
    lock(true);
    say('');
    try {
      if (action === 'share') await navigator.share({ files: [file], title });
      else {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        say('图片已复制');
      }
      log(action);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError')
        say('当前无法' + (action === 'share' ? '分享' : '复制') + '，可以先保存图片。');
    } finally {
      lock(false);
    }
  }
  return (
    <Sheet actionKeys={kind === 'duel'} title={title} onClose={onClose}>
      <div className="desk-confirm">
        {failed ? (
          <>
            <Notice error>没有生成图片，请重试。</Notice>
            <button className="desk-btn" onClick={() => retry((n) => n + 1)}>
              重新生成
            </button>
          </>
        ) : !file ? (
          <div role="status">正在绘制卡片…</div>
        ) : (
          <>
            <img
              style={{ maxHeight: '50dvh', maxWidth: '100%', borderRadius: 14, margin: 'auto' }}
              src={src}
              alt={title + '预览'}
            />
            <div className="desk-line poster-tools">
              <a
                href={src}
                download={file.name}
                className="desk-btn grow"
                data-primary
                onClick={() => log('download')}
              >
                <Glyph name="download" />
                保存图片
              </a>
              {typeof navigator.clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined' && (
                <button className="desk-btn grow" disabled={busy} onClick={() => send('copy')}>
                  <Glyph name="copy" />
                  复制
                </button>
              )}
              {navigator.canShare?.({ files: [file] }) && (
                <button className="desk-btn grow" disabled={busy} onClick={() => send('share')}>
                  <Glyph name="share" />
                  分享
                </button>
              )}
            </div>
            {message && <div role="status">{message}</div>}
          </>
        )}
      </div>
    </Sheet>
  );
}
export function Invite({ path, label }: { path: string; label: string }) {
  const url = location.origin + path;
  const [state, set] = useState<'ok' | 'manual'>();
  return (
    <div>
      <button
        className="desk-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            set('ok');
          } catch {
            set('manual');
          }
        }}
      >
        <Glyph name="copy" size={17} />
        {label}
      </button>
      {state === 'ok' && (
        <p className="desk-detail" role="status">
          已复制邀请链接
        </p>
      )}
      {state === 'manual' && (
        <label>
          请手动复制链接
          <input className="desk-field" readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
