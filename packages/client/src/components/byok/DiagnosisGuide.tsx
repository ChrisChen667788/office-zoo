import { useState } from 'react';
import { diagnose } from './diagnosis';
import { summary, type Sample } from './checkHistory';

const examples = [
  ['服务未启动', 'network'],
  ['端口无效', 'port'],
  ['权限不足', 'key_rejected'],
  ['协议不兼容', 'format_broken'],
  ['正文为空', 'empty'],
  ['响应超时', 'timeout'],
] as const;
const fields = { key: 'API 密钥', address: '接口地址', provider: '模型服务商', model: '模型名称' };
const button =
  'min-h-11 rounded-xl border border-slate-600 px-3 py-2 text-sm font-semibold text-sky-100 hover:border-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200';
export function DiagnosisGuide({
  current,
  custom,
  history,
  live,
}: {
  current: ReturnType<typeof diagnose>;
  custom: boolean;
  history: Sample[];
  live: boolean;
}) {
  const [example, setExample] = useState('');
  const info = example
    ? diagnose({
        custom: true,
        address: example === 'port' ? 'http://localhost:0/v1' : 'http://localhost:11434/v1',
        model: 'demo',
        hosted: false,
        hasKey: true,
        reason: example,
      })
    : current;
  const target = info.target === 'address' && !custom ? 'provider' : info.target;
  const recent = history.at(-1);
  return (
    <div className="space-y-3 border-t border-slate-700 py-3 leading-relaxed">
      <div role="status" className="space-y-2">
        <p className="text-xs font-semibold text-sky-200">
          {example
            ? '离线示例 · 不代表当前配置'
            : info.cached
              ? '历史检测 · 相同配置'
              : live && recent
                ? '本次检测 #' + recent.seq + ' · ' + recent.ms + ' ms'
                : '本地预检 · 未发送配置'}
        </p>
        <strong className="block text-base">{info.title}</strong>
        <p className="text-slate-200">{info.action}</p>
        {info.times.length > 0 && (
          <dl className="flex flex-wrap gap-3">
            {info.times.map((item) => (
              <div key={item.title}>
                <dt className="text-slate-300">{item.title}</dt>
                <dd className="font-semibold tabular-nums">{item.ms} ms</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {target && (
        <button
          type="button"
          data-testid="repair-field"
          className={button}
          style={{ minHeight: 'max(48px, 3rem)' }}
          onClick={(e) => {
            const field = e.currentTarget
              .closest('[data-testid="model-settings"]')
              ?.querySelector<HTMLElement>('[data-testid="byok-' + target + '"]');
            setExample('');
            field?.focus({ preventScroll: true });
            field?.scrollIntoView?.({ block: 'center' });
          }}
        >
          回到{target==='key'?' API 密钥':fields[target]}
        </button>
      )}
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open) setExample('');
        }}
      >
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-sky-200">
          排查常见故障 · 离线示例
        </summary>
        <p className="mb-2 text-xs text-slate-300">选一项查看处理办法。不会修改配置、调用模型或保存结果。</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {examples.map(([label, code]) => (
            <button
              key={code}
              type="button"
              className={button + ' aria-pressed:border-sky-200 aria-pressed:bg-sky-900'}
              aria-pressed={example === code}
              onClick={() => setExample(example === code ? '' : code)}
            >
              {label}
            </button>
          ))}
        </div>
        {example && (
          <button type="button" className={button + ' mt-2'} onClick={() => setExample('')}>
            查看当前配置
          </button>
        )}
      </details>
      {recent && (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-sky-200">
            本页检测耗时 · 最近 {history.length} 次
          </summary>
          <p className="text-xs text-slate-300">
            不同配置合并统计，最多保留 20
            次手动请求的往返时间。关闭面板即清除。仅统计已收到结果或已结束的请求。
          </p>
          <ul className="mt-2 space-y-2 tabular-nums">
            {summary(history).map((s) => (
              <li key={s.outcome}>
                {s.outcome} · {s.count} 次<br />
                P50 {s.p50} ms · P95 {s.p95} ms
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
