import { useRef, useState } from 'react';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import './offlineTrial.css';

// A scripted, self-contained sample. No session key, BYOK state, storage
// or network required. The caller stays mounted, preserving unsaved edits.
const accounts = [
  { who: '阿岚', at: '21:08', text: '我刷卡进了资料室。阿清当时就在复印机旁。' },
  { who: '阿清', at: '21:12', text: '我回去拿伞时，复印机还亮着。' },
] as const;
const questions = [
  { label: '两人见过面吗？', answer: '不知道。刷卡机只记下了进门的那个人。' },
  { label: '谁在八分进过门？', answer: '阿岚的门卡在 21:08 解锁。另一张卡在四分钟后才有记录。' },
] as const;
const endings = [
  '两次刷卡相隔四分钟。阿清可能更早进去过，也可能中间离开过。两句话还不能互相证实。',
  '你留出了那四分钟。门卡能说明何时开锁，却没记下屋里还有谁。',
];
export function OfflineTrial() {
  const opener = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState<number | null>(null),
    [verdict, setVerdict] = useState<number | null>(null);
  const move = () => requestAnimationFrame(() => next.current?.focus());
  const exit = () => {
    setOpen(false);
    setVerdict(null);
    setQ(null);
  };
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="oz-trial-open"
        onClick={() => {
          opener.current?.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <Glyph name="play" size={18} />
        先试一段推理<span>离线 · 无需密钥</span>
      </button>
      {open && (
        <Sheet title="复印机旁的四分钟" className="oz-trial" actionKeys onClose={exit}>
          <div className="oz-trial-body">
            <div className="oz-trial-stamp">预设剧情　/　不调用模型，不保存选择</div>
            {accounts.map((a) => (
              <article key={a.at}>
                <strong>
                  {a.who} <time>{a.at}</time>
                </strong>
                <p>{a.text}</p>
              </article>
            ))}
            {q !== null && (
              <aside>
                <b>门禁记录</b>
                <p>{questions[q].answer}</p>
              </aside>
            )}
            <h3 tabIndex={-1} ref={next}>
              {verdict !== null
                ? '复盘'
                : q === null
                  ? '只能查一次门禁，你想问什么？'
                  : '现在能确定两人碰过面吗？'}
            </h3>
            {verdict !== null ? (
              <>
                <p role="status">{endings[verdict]}</p>
                <button type="button" onClick={exit}>
                  返回模型设置
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQ(null);
                    setVerdict(null);
                    move();
                  }}
                >
                  换个问法
                </button>
              </>
            ) : (
              (q === null
                ? questions.map((item) => item.label)
                : ['能，两人都提到了复印机', '还不能，缺少同时在场的证据']
              ).map((label, i) => (
                <button
                  type="button"
                  key={label}
                  onClick={() => {
                    if (q === null) setQ(i);
                    else setVerdict(i);
                    move();
                  }}
                >
                  {label}
                  <Glyph name="right" size={17} />
                </button>
              ))
            )}
            <small>本段只演示查证与判断。使用在线模型生成新台词时，才需要可用的模型服务。</small>
          </div>
        </Sheet>
      )}
    </>
  );
}
