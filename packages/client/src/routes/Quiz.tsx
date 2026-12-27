import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QUIZ_QUESTIONS as questions } from '@furball/shared';
import { getUserId } from '../utils/userId';
import { encodeDraft, readDraft } from '../utils/quizDraft';
import { Cover, Desk, Notice, Heading } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import './identity.css';
const total = questions.length;
export default function Quiz() {
  const navigate = useNavigate();
  const [user] = useState(() => getUserId());
  const key = 'office-zoo.quiz.draft.' + user;
  const [answers, save] = useState<number[]>(() => {
    try {
      return readDraft(sessionStorage.getItem(key));
    } catch {
      return [];
    }
  });
  const [step, go] = useState(-1);
  const [blocked, warn] = useState(false);
  const [restart, confirm] = useState(false);
  const [error, report] = useState('');
  const [wait, count] = useState(0);
  const [busy, lock] = useState(false);
  const active = useRef<AbortController | null>(null);
  const focus = useRef<HTMLHeadingElement>(null);
  const lastEdit = useRef<number | null>(null);
  const guard = useRef(0);
  const current = questions[step];
  function store(list: number[]) {
    save(list);
    try {
      if (list.length) sessionStorage.setItem(key, encodeDraft(list));
      else sessionStorage.removeItem(key);
      warn(false);
    } catch {
      warn(true);
    }
  }
  function back() {
    if (step < 0) navigate('/');
    else if (lastEdit.current !== null && step !== total) go(total);
    else go(-1);
  }
  function pick(i: number) {
    if (!current || !current.answers[i] || performance.now() < guard.current) return;
    guard.current = performance.now() + 185;
    const next = answers.slice();
    next[step] = i;
    store(next);
    report('');
    go(lastEdit.current !== null ? total : step + 1);
  }
  useLayoutEffect(() => {
    const edited = lastEdit.current;
    if (step === total && edited !== null) {
      document.getElementById('review-' + edited)?.focus();
      lastEdit.current = null;
    } else if (step >= 0) {
      window.scrollTo(0, 0);
      focus.current?.focus({ preventScroll: true });
    } else window.scrollTo(0, 0);
  }, [step]);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  useEffect(() => {
    if (wait > 0) {
      const t = setTimeout(() => count(wait - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [wait]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        busy ||
        restart ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        document.querySelector('dialog[open]')
      )
        return;
      if (e.key === 'Escape') back();
      else if (current && /^[1-9]$/.test(e.key)) pick(Number(e.key) - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  async function submit() {
    if (active.current || answers.length !== total || wait) return;
    const ctl = new AbortController();
    active.current = ctl;
    lock(true);
    report('');
    const timer = setTimeout(() => ctl.abort(), 45000);
    try {
      const r = await fetch('/api/quiz/score', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'X-User-Id': user },
        body: JSON.stringify({ answers }),
      });
      const body = await r.json().catch(() => null);
      if (active.current !== ctl) return;
      if (r.status === 429) {
        const seconds = Number(r.headers.get('retry-after') || body?.retryAfterSec);
        count(seconds > 0 && Number.isFinite(seconds) ? Math.ceil(seconds) : 30);
        report('提交太频繁，答案已保留。');
        return;
      }
      if (!r.ok || !body?.profile?.topArchetypes?.length) throw Error();
      // Keep the review mounted with all answers until the router has committed.
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* tab storage is unavailable */
      }
      navigate('/profile/me', { replace: true });
    } catch {
      if (active.current === ctl) report('未能确认生成结果，答案已保留。可以先查看档案或稍后重试。');
    } finally {
      clearTimeout(timer);
      if (active.current === ctl) {
        active.current = null;
        lock(false);
      }
    }
  }
  return (
    <Desk
      tone="report"
      back={step < 0 ? '回大厅' : busy ? '生成中…' : lastEdit.current !== null ? '返回核对' : '暂停答题'}
      to={() => {
        if (!busy) back();
      }}
    >
      <div className="desk-stack quiz-book">
        {step < 0 ? (
          <>
            <Cover label="OFFICE ZOO　 /　 人格测评" title="你的班味有多重？">
              <p>答完 {total} 道职场小题，看看你是哪种职场动物。</p>
            </Cover>
            <section className="desk-panel desk-stack">
              <Heading icon={answers.length ? 'clock' : 'card'}>
                {answers.length ? '上次答到这里' : '按照第一反应选就好'}
              </Heading>
              {answers.length > 0 && (
                <div className="quiz-meter">
                  <progress value={answers.length} max={total} aria-label="已作答" />
                  {answers.length} / {total}
                </div>
              )}
              <p className="desk-detail">没有标准答案。选完自动进入下一题，最后可以逐题修改。</p>
              <div className="desk-line">
                <button className="desk-btn grow" data-primary onClick={() => go(answers.length)}>
                  {answers.length === total ? '核对答案' : answers.length ? '继续答题' : '开始测试'}
                  <Glyph name="right" />
                </button>
                {answers.length > 0 && (
                  <button className="desk-btn" onClick={() => confirm(true)}>
                    重新开始
                  </button>
                )}
              </div>
            </section>
          </>
        ) : current ? (
          <section className="desk-panel desk-stack">
            <div className="quiz-meter">
              <progress aria-label="当前题号" value={step + 1} max={total} />
              {step + 1} / {total}
            </div>
            <h1 ref={focus} tabIndex={-1}>
              {current.prompt}
            </h1>
            <div className="quiz-answers">
              {current.answers.map((a, i) => (
                <button
                  key={current.id + '-' + i}
                  aria-pressed={answers[step] === i}
                  onClick={(e) => {
                    if (e.detail < 2) pick(i);
                  }}
                >
                  <span>{i + 1}</span>
                  {a.text}
                  {answers[step] === i && <Glyph name="check" />}
                </button>
              ))}
            </div>
            <div className="desk-caption">
              {lastEdit.current === null && step > 0 && (
                <button className="desk-btn" onClick={() => go(step - 1)}>
                  <Glyph name="back" />
                  上一题
                </button>
              )}
              <span>
                {lastEdit.current !== null
                  ? '选好后返回核对页'
                  : '也可按数字键 1–' + current.answers.length + ' 作答'}
              </span>
            </div>
          </section>
        ) : (
          <section className="desk-panel desk-stack">
            <h1 tabIndex={-1} ref={focus}>
              核对答案
            </h1>
            <p className="desk-detail">点任意一题修改。生成后，新班味卡会替换上次结果。</p>
            {error && <Notice error>{error}</Notice>}
            <div className="desk-line">
              <button className="desk-btn grow" data-primary disabled={busy || wait > 0} onClick={submit}>
                <Glyph name="card" />
                {busy ? '正在生成班味卡…' : wait ? wait + ' 秒后可重试' : '生成班味卡'}
              </button>
              {error && (
                <button className="desk-btn" onClick={() => navigate('/profile/me')}>
                  查看档案
                </button>
              )}
            </div>
            <div className="quiz-review">
              {questions.map((q, n) => (
                <button
                  id={'review-' + n}
                  key={q.id}
                  disabled={busy}
                  onClick={() => {
                    lastEdit.current = n;
                    go(n);
                  }}
                >
                  <span>
                    <small>
                      {n + 1}. {q.prompt}
                    </small>
                    {q.answers[answers[n]].text}
                  </span>
                  <Glyph name="pen" />
                </button>
              ))}
            </div>
          </section>
        )}
        {blocked ? (
          <Notice error>无法保存进度，请在本页完成测试。</Notice>
        ) : (
          <p className="desk-detail">进度仅保留在当前标签页。关闭标签页会清除草稿。</p>
        )}
        {restart && (
          <Sheet title="重新开始测试？" onClose={() => confirm(false)}>
            <div className="desk-confirm">
              当前 {answers.length} 道题的答案会被清除，已有班味卡不受影响。
              <div className="desk-line">
                <button className="desk-btn" onClick={() => confirm(false)}>
                  保留答案
                </button>
                <button
                  className="desk-btn desk-danger"
                  onClick={() => {
                    store([]);
                    report('');
                    confirm(false);
                    go(0);
                  }}
                >
                  清除并重新开始
                </button>
              </div>
            </div>
          </Sheet>
        )}
      </div>
    </Desk>
  );
}
