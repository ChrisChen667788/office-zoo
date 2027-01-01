import { useEffect, useState } from 'react';
import Sheet from './Sheet';
import { Notice } from './Desk';
import Glyph from './Glyph';

export default function ImageExport<T>({
  data,
  render,
  filename,
  onClose,
}: {
  data: T;
  render: (data: T) => Promise<Blob>;
  filename: string;
  onClose: () => void;
}) {
  const [image, set] = useState<{ file: File; url: string }>();
  const [error, fail] = useState('');
  const [attempt, bump] = useState(0);
  const [status, say] = useState('');
  useEffect(() => {
    let active = true,
      url = '';
    fail('');
    set(undefined);
    render(data)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        set({ url, file: new File([blob], filename + '.png', { type: 'image/png' }) });
      })
      .catch(() => {
        if (active) fail('生成图片失败，请重试。');
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, render, filename, attempt]);
  async function copy() {
    if (!image) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image.file })]);
      say('图片已复制');
    } catch {
      say('浏览器未允许复制，请下载图片。');
    }
  }
  return (
    <Sheet title={filename} onClose={onClose}>
      <div className="desk-confirm">
        {error ? (
          <>
            <Notice error>{error}</Notice>
            <button className="desk-btn" onClick={() => bump((x) => x + 1)}>
              重新生成
            </button>
          </>
        ) : !image ? (
          <p role="status">正在生成预览…</p>
        ) : (
          <>
            <img
              alt={filename + '预览'}
              src={image.url}
              style={{ maxHeight: '49dvh', margin: 'auto', objectFit: 'contain' }}
            />
            <div className="desk-pair">
              <button className="desk-btn" onClick={copy}>
                复制图片
              </button>
              <a className="desk-btn" data-primary href={image.url} download={image.file.name}>
                <Glyph name="jumpDown" />
                下载 PNG
              </a>
            </div>
            {navigator.canShare?.({ files: [image.file] }) && (
              <button
                className="desk-btn"
                onClick={async () => {
                  try {
                    await navigator.share({ files: [image.file], title: filename });
                  } catch (e) {
                    if ((e as Error).name !== 'AbortError') say('分享不可用，请下载图片。');
                  }
                }}
              >
                系统分享
              </button>
            )}
            <p className="desk-detail" role="status">
              {status || '分享前请核对预览，避免包含个人信息。'}
            </p>
          </>
        )}
      </div>
    </Sheet>
  );
}
