import { useState } from 'react';
import { clipPlan, clips, cutList } from './clipPlan';
import lines from './show';
import { timecode } from './story';

type Props = {
  listen: (at: number, end: number) => void;
  stop: () => void;
  busy: boolean;
  unavailable: boolean;
};
export default function ClipReview({ listen, stop, busy, unavailable }: Props) {
  const [id, select] = useState(0);
  const [first, from] = useState<number>(clips[0].setup);
  const [last, to] = useState<number>(clips[0].payoff);
  const [message, say] = useState('');
  const item = clips[id],
    plan = clipPlan(id, first, last);
  const reset = (n: number) => {
    stop();
    select(n);
    from(clips[n].setup);
    to(clips[n].payoff);
    say('');
  };
  function save() {
    try {
      const data = cutList(id, first, last);
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      try {
        link.href = url;
        link.download = 'meeting-light-cut-' + (id + 1) + '.json';
        link.click();
        say('已请求下载剪辑单。请核对下载目录。');
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch {
      say('下载未完成，选段仍在，可重试。');
    }
  }
  return (
    <details
      className="rhCut"
      onToggle={(e) => {
        if (!e.currentTarget.open) stop();
      }}
    >
      <summary>选段与铺垫</summary>
      <p className="rhHelp">只用在播台本。选一处包袱，自动带上前文。剪辑单只含时间码和标题卡。</p>
      <label>
        回扣
        <select value={id} aria-label="选一个回扣" onChange={(e) => reset(+e.target.value)}>
          {clips.map((c, i) => (
            <option key={i} value={i}>
              {c.name} · {timecode(lines[c.payoff].at)}
            </option>
          ))}
        </select>
      </label>
      <div className="rhCover">
        <small>标题卡　／　回到原片 {timecode(plan.cover.at)}</small>
        <p>{plan.cover.text}</p>
      </div>
      <div className="rhCols">
        {(['入点', '出点'] as const).map((label, k) => (
          <label key={k}>
            {label}
            <select
              aria-label={label}
              value={k ? last : first}
              onChange={(e) => {
                stop();
                say('');
                (k ? to : from)(+e.target.value);
              }}
            >
              {lines.map(
                (l, i) =>
                  (k ? i >= item.payoff : i <= item.payoff) && (
                    <option key={i} value={i}>
                      {timecode(k ? l.end : l.at)} · {l.text.slice(0, 12)}
                    </option>
                  ),
              )}
            </select>
          </label>
        ))}
      </div>
      <div className="rhCutPreview" tabIndex={0} role="region" aria-label="选段台词">
        {plan.replay.map((l, i) => (
          <p key={i}>
            <small>{timecode(l.at)}</small>　{l.text}
          </p>
        ))}
      </div>
      <p role="status" className="rhFeedback">
        {plan.missing
          ? '缺少铺垫 · ' + plan.context
          : '前文完整 · ' + (plan.end - plan.start).toFixed(2) + ' 秒'}
        　{message}
      </p>
      <div className="rhRow">
        <button
          onClick={() => {
            stop();
            from(item.setup);
            say('');
          }}
          disabled={first === item.setup}
        >
          补回铺垫
        </button>
        <button disabled={unavailable} onClick={() => (busy ? stop() : listen(plan.start, plan.end))}>
          {unavailable ? '选段原声不可用' : busy ? '停止试听' : '试听选段'}
        </button>
        <button className="rhDone" disabled={plan.missing} onClick={save}>
          保存剪辑单
        </button>
      </div>
    </details>
  );
}
