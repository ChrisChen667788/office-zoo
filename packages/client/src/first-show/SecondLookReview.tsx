import { useState } from 'react';
import { people, queries, queryName, clue, type Claim } from './deduction';
import { secondLook } from './secondLook';
import './secondLook.css';

const conclusion = {
  already: '第一查已经足够。再查一次不会改变人选。',
  redundant: '两个假设中只有一个成立。这一查只会重复已知事实。',
  decides: '看到或没看到，都能把人选缩到一个。',
  sometimes: '只有一种结果能排到最后一人。另一种结果还得保留判断。',
  open: '两种结果都无法排到最后一人。',
};
const names = (seats: number[]) => seats.map((i) => people[i]).join('、');
export default function SecondLook({
  statements,
  first,
  prior,
  practice,
}: {
  statements: Claim[];
  first: Claim;
  prior?: number;
  practice: (q: number) => void;
}) {
  const options = queries
    .map((q, id) => ({ q, id }))
    .filter(({ q }) => q.place !== first.place || q.who !== first.who);
  const [selected, select] = useState(prior ?? options[0].id);
  const data = secondLook(statements, first, selected);
  if (!data) return null;
  return (
    <details className="ozFork">
      <summary>换一条录像，能排除谁？</summary>
      <p>保留第一查　{clue(first)}</p>
      <p>只看当时的证据，可能是{names(data.prior)}。下面推演两种结果，不播放新录像。</p>
      <label>
        假设第二查选
        <select
          aria-label="推演第二查"
          value={selected}
          onChange={(e) => select(Number(e.target.value))}
        >
          {options.map(({ id }) => (
            <option key={id} value={id}>
              {queryName(id)}
              {id === prior ? ' · 原选择' : ''}
            </option>
          ))}
        </select>
      </label>
      <section aria-label="两种可能结果" aria-live="polite" aria-atomic="true">
        {data.outcomes.map(({ yes, remaining, ruledOut }) => (
          <div key={String(yes)} className="ozPath">
            <strong>如果{yes ? '看到' : '没看到'}</strong>
            {remaining.length ? (
              <div>
                {remaining.length === 1 ? '只能是' : '仍可能是'}
                {names(remaining)}
                <small>{ruledOut.length ? '排除' + names(ruledOut) : '没有排除新的人选'}</small>
              </div>
            ) : (
              <div>
                不可能出现<small>与证词规则或第一查冲突</small>
              </div>
            )}
          </div>
        ))}
        <p>{conclusion[data.verdict]}</p>
      </section>
      <button onClick={() => practice(selected)}>带着这条假设复查</button>
      <small>保留第一查。你来决定是否查这条，同局练习不计新局。</small>
    </details>
  );
}
