import { useState, useRef, useEffect } from 'react';
import { clips } from './clips';
import { inserts, performanceAt } from './performance';
import { timecode } from './story';
import { framePlan, marks, subjects } from './framePlan';
import './frameDesk.css';

function Frame({ stop }: { stop: () => void }) {
  const [shot, pick] = useState(0),
    [mark, setMark] = useState(1),
    [tall, vertical] = useState(false),
    [wide, mid] = useState(false),
    [guides, guide] = useState(true);
  const [serial, retry] = useState(0);
  const { name, start } = inserts[shot];
  const frame = marks[mark],
    at = (frame + 0.5) / 24,
    source = clips[name],
    layout = framePlan(name, tall, wide);
  const [status, show] = useState<'loading' | 'ready' | 'failed'>('loading');
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current!;
    let active = true;
    show('loading');
    const fail = () => {
      if (active) show('failed');
    };
    const done = () => {
      if (active && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - at) < 0.04) {
        clearTimeout(timer);
        show('ready');
      }
    };
    const seek = () => {
      try {
        v.currentTime = at;
      } catch {
        fail();
      }
    };
    const timer = setTimeout(fail, 4500);
    v.addEventListener('error', fail);
    v.addEventListener('loadedmetadata', seek);
    v.addEventListener('seeked', done);
    v.addEventListener('loadeddata', done);
    if (source) {
      v.src = source;
      v.load();
    } else fail();
    return () => {
      active = false;
      clearTimeout(timer);
      v.removeEventListener('error', fail);
      v.removeEventListener('loadedmetadata', seek);
      v.removeEventListener('seeked', done);
      v.removeEventListener('loadeddata', done);
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [at, source, serial]);
  const choose = (i: number) => {
    stop();
    show('loading');
    pick(i);
    mid(false);
  };
  return (
    <div className="ozFrameDesk">
      <div className="rhRow">
        <label>
          镜头
          <select aria-label="构图镜头" value={shot} onChange={(e) => choose(+e.target.value)}>
            {inserts.map(({ name, start }, i) => (
              <option key={name} value={i}>
                {timecode(start)} · {subjects[name].label}
              </option>
            ))}
          </select>
        </label>
        <div className="rhRow">
          {['横屏 16∶9', '竖屏 9∶16'].map((text, i) => (
            <button type="button" key={text} aria-pressed={tall === !!i} onClick={() => vertical(!!i)}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="ozFrameBox" data-tall={tall} data-state={status} data-mark={frame}>
        <video
          ref={video}
          preload="metadata"
          playsInline
          muted
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          style={{
            left: layout.offset * 100 + '%',
            width: layout.zoom * 100 + '%',
            top: layout.top * 100 + '%',
            visibility: status === 'ready' ? 'visible' : 'hidden',
          }}
        />
        {status === 'ready' ? (
          <>
            {guides && (
              <div
                className="ozFocusBox"
                aria-hidden="true"
                style={{
                  left: layout.safeLeft * 100 + '%',
                  width: (layout.safeRight - layout.safeLeft) * 100 + '%',
                  top: layout.top * 100 + '%',
                  height: layout.size * 100 + '%',
                }}
              />
            )}
            <div className="ozFrameSub">{performanceAt(start + at).text}</div>
          </>
        ) : (
          <span role="status">{status === 'loading' ? '正在定位画面…' : '画面暂不可用，选帧已保留。'}</span>
        )}
      </div>
      <div className="rhRow" role="group" aria-label="按帧查看">
        {marks.map((n, i) => (
          <button
            type="button"
            key={n}
            aria-pressed={i === mark}
            onClick={() => {
              if (i !== mark) {
                setMark(i);
                show('loading');
              }
            }}
          >
            第 {n + 1} 帧
          </button>
        ))}
      </div>
      <div className="rhRow">
        <button type="button" aria-pressed={guides} onClick={() => guide(!guides)}>
          {guides ? '隐藏保护框' : '显示保护框'}
        </button>
        {tall && (
          <button type="button" aria-pressed={wide} onClick={() => mid(!wide)}>
            {wide ? '恢复竖构图' : '退回中景'}
          </button>
        )}
        {status === 'failed' && (
          <button type="button" onClick={() => retry((x) => x + 1)}>
            重试本帧
          </button>
        )}
      </div>
      <p className="rhHelp">
        原片 {(start + at).toFixed(3)} 秒 · 24
        帧/秒。金框标记主体范围，字幕在下方独立区域。仅预览原片，不改母带。
      </p>
    </div>
  );
}
export default function FrameDesk({ stop }: { stop: () => void }) {
  const [on, set] = useState(false);
  return (
    <details
      className="rhCut"
      onToggle={(e) => {
        if (e.currentTarget.open) stop();
        set(e.currentTarget.open);
      }}
    >
      <summary>横竖构图检查</summary>
      {on && <Frame stop={stop} />}
    </details>
  );
}
