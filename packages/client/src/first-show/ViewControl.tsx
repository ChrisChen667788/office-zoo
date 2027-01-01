import { RainLight, type Lighting } from './RainLight';
import { useRef, useState, type RefObject } from 'react';
import { levels, frameSummary, type Status, type Level } from './viewMode';
import './viewControl.css';

const words = { film: '动态', still: '静帧', reader: '轻读' };
export function ViewControl({
  status,
  allow,
  change,
  scope,
  lighting,
}: {
  status: Status;
  allow: boolean;
  change: (v: Level) => void;
  lighting?: Lighting;
  scope: RefObject<HTMLDivElement>;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [sample, setSample] = useState('');
  function sampleNow() {
    const video = scope.current?.querySelector('video');
    try {
      const m = video?.getVideoPlaybackQuality?.();
      setSample(frameSummary(m?.totalVideoFrames, m?.droppedVideoFrames));
    } catch {
      setSample('当前浏览器不提供丢帧数据');
    }
  }
  const note =
    status.failed === 'image'
      ? '图片未载入，已切到轻读。'
      : status.failed === 'pressure'
        ? '连续丢帧，已切到静帧。手动选择动态可恢复。'
      : status.failed === 'video'
        ? '动态片段未载入，已切到静帧。'
        : '';
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="ozViewKey"
        aria-haspopup="dialog"
        aria-keyshortcuts="Alt+L"
        aria-label={'画面设置，当前' + words[status.level]}
        onClick={(e) => {
          e.currentTarget.focus();
          sampleNow();
          dialog.current?.showModal();
          dialog.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="14" rx="3" />
          <path d="M7 21h10M6 14l4-4 3 3 2-2 3 3" />
        </svg>
        {words[status.level]}
      </button>
      <span className="ozViewLive" role="status" aria-atomic="true">{words[status.level]}模式</span>
      <dialog
        ref={dialog}
        aria-label="画面设置"
        className="ozViewSheet"
        onClose={() => {
          if (!scope.current?.hidden) trigger.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) {
            const b = dialog.current.getBoundingClientRect();
            if (e.clientX < b.left || e.clientY < b.top || e.clientY > b.bottom || e.clientX > b.right)
              dialog.current.close();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.preventDefault();
            dialog.current?.close();
          }
          if (e.key === 'Tab') {
            const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
            e.preventDefault();
            buttons[(i + buttons.length + (e.shiftKey ? -1 : 1)) % buttons.length]?.focus();
          }
        }}
      >
        <div className="ozViewHeading">
          <h2>画面设置</h2>
          <button onClick={() => dialog.current?.close()}>完成</button>
        </div>
        <p>切换画面保留进度和声音。按 Alt + L 可切到轻读，再按一次返回。</p>
        <div role="group" aria-label="画面模式">
          {levels.map((level) => (
            <button
              type="button"
              key={level}
              data-level={level}
              aria-pressed={status.level === level}
              disabled={level === 'film' && !allow}
              onClick={() => {
                change(level);
                setSample('');
              }}
            >
              <b>{words[level]}</b>
              <span>
                {level === 'film'
                  ? allow
                    ? '播放关键动作短片'
                    : '当前设置已关闭动态镜头'
                  : level === 'still'
                    ? '只保留一张场景图'
                    : '不加载场景图和视频'}
              </span>
              <i aria-hidden="true">{status.level === level ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        {lighting && <RainLight {...lighting} />}
        <div className="ozViewReport" role="status">
          {note || '当前使用' + words[status.level] + '模式。'}
          {sample && <p>{sample} · 仅本机可见</p>}
        </div>
        <button className="ozViewSample" onClick={sampleNow}>
          查看当前丢帧情况
        </button>
      </dialog>
    </>
  );
}
