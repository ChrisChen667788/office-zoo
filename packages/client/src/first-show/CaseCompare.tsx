import { compareRoutes, type RouteReceipt } from './caseContrast';
import './caseCompare.css';
export default function CaseCompare({
  initial,
  now,
  clear,
}: {
  initial: RouteReceipt;
  now: RouteReceipt;
  clear: () => void;
}) {
  return (
    <details className="ozCompare">
      <summary>跟第一次相比，哪一查有用？</summary>
      <p>{compareRoutes(initial, now)}</p>
      <div className="ozCompareRoutes">
        {[initial, now].map((route, i) => (
          <section key={i} aria-label={i ? '这次复查' : '第一次交卷'}>
            <b>{i ? '这次复查' : '第一次交卷'}</b>
            <ol>
              {route.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {route.steps.length === 1 && <small>只查了一次</small>}
            <strong>
              {route.remaining.length === 1 ? '仅剩' : '仍可能是'}
              {route.remaining.join('或')}
            </strong>
          </section>
        ))}
      </div>
      <small>只对照已查的录像。换新局后自动清除，不计新一局。</small>
      <button type="button" onClick={clear}>
        清除首次查证记录
      </button>
    </details>
  );
}
