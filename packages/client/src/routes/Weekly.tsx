import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Desk, Cover, Heading, Notice, LoadState, useDeskData } from '../components/ui/Desk';
import Sheet from '../components/ui/Sheet';
import Glyph from '../components/ui/Glyph';
import ImageExport from '../components/ui/ImageExport';
import WeeklyShareCardModal from '../components/WeeklyShareCardModal';
import { getUserId } from '../utils/userId';
import { requireModel } from '../utils/modelSetup';
import { decodePrefs, styles, names, palette, type Result, mergeResults } from '../utils/weeklyDraft';
import { generateABCompareShareCard, type ABCompareShareCardData } from '../utils/abCompareShareCard';
import type { WeeklyStyle } from '../utils/weeklyShareCard';
import './reports.css';

const samples = [
  '甲方连改三次需求，这周的目标还差一点。',
  '功能晚了一周，设计稿周五才到。',
  '加班四天，老板说进度还能再快一点。',
  '周三开了场复盘会，大家吐槽了三个小时。',
];
function catalog(d: { styles: { id: WeeklyStyle; description: string }[] }) {
  if (!styles.every((s) => d.styles.some((item) => item.id === s && item.description))) throw Error();
  return d.styles;
}
type Draft = { event: string; results: Result[] };
type Action = 'generate' | 'compare' | 'like';
type Message = { error: boolean; text: string; style?: WeeklyStyle };
export default function Weekly() {
  const navigate = useNavigate();
  const input = useRef<HTMLTextAreaElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const uid = getUserId();
  const pref = useDeskData('/api/weekly/preferences', decodePrefs, uid);
  const specs = useDeskData('/api/weekly/styles', catalog);
  const [event, edit] = useState('');
  const [draft, setDraft] = useState<Draft>();
  const [message, say] = useState<Message>();
  const [busy, setBusy] = useState<{ action: Action; style?: WeeklyStyle }>();
  const [compare, select] = useState<Result>();
  const [pair, show] = useState<ABCompareShareCardData>();
  const [exporting, share] = useState<'four' | 'pair'>();
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  const valid = event.trim().length >= 8 && event.length <= 300;
  function closeComparison() {
    active.current?.abort();
    active.current = null;
    setBusy(undefined);
    select(undefined);
    show(undefined);
    say(undefined);
  }
  async function request(action: Action, card?: Result) {
    if (active.current || (!card && !valid)) return;
    if (action !== 'like' && !requireModel('weekly')) return;
    const source = card ? draft!.event : event.trim();
    const style = card?.style;
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), action === 'like' ? 10000 : 90000);
    setBusy({ action, style });
    say(undefined);
    let limited = false;
    try {
      const body =
        action === 'like'
          ? { style }
          : action === 'compare'
            ? { event: source, style }
            : { event: source, styles: style ? [style] : undefined };
      const res = await fetch('/api/weekly/' + action, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-User-Id': uid },
        body: JSON.stringify(body),
      });
      limited = res.status === 429;
      if (!res.ok) throw Error();
      const data = await res.json();
      if (active.current !== controller) return;
      if (action === 'like') {
        decodePrefs(data);
        pref.retry();
        say({ text: '已给' + card!.label + '点赞', error: false, style });
      } else if (action === 'compare') {
        const a = data.plain?.text,
          b = data.boosted?.text;
        if (![a, b].every((t) => typeof t === 'string' && t.trim() && !t.includes('[生成失败]')))
          throw Error();
        show({
          event: source,
          style: style!,
          label: card!.label,
          emoji: card!.emoji,
          plainText: a,
          boostedText: b,
          likes: data.likesForThisStyle,
        });
      } else {
        const results = mergeResults(data.results, draft?.results, style);
        const failed = results.filter((r) => r.error).length;
        if (failed === styles.length && draft && !style) {
          say({ error: true, text: '四种写法都没生成，已保留上一份。' });
          return;
        }
        setDraft({ event: source, results });
        say({
          text: failed ? '还有 ' + failed + ' 种写法没生成，可以单独重试。' : '四种写法都已生成。',
          error: !!failed,
        });
        if (!style || !failed) requestAnimationFrame(() => resultTitle.current?.focus());
      }
    } catch {
      if (active.current === controller)
        say({
          error: true,
          style,
          text: limited
            ? action === 'like'
              ? '点赞太快了，请稍后再试。'
              : '已达到每小时 5 次的上限，请稍后再试。'
            : action === 'like'
              ? '未确认点赞结果，请先查看偏好。'
              : action === 'compare'
                ? '对比没生成完整，请稍后再试。'
                : '没收到生成结果，原文已保留。',
        });
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setBusy(undefined);
      }
    }
  }
  async function copy(card: Result) {
    try {
      await navigator.clipboard.writeText(card.text);
      say({ error: false, style: card.style, text: '已复制' + card.label });
    } catch {
      say({ error: true, style: card.style, text: '未获得剪贴板权限，请长按或选中文字复制。' });
    }
  }
  const allReady = draft?.results.every((c) => !c.error);
  const notice = message && <Notice error={message.error}>{message.text}</Notice>;
  return (
    <Desk back="回大厅" to="/" tone="report">
      <Cover label="周报生成器" title="一件事，四种写法">
        <p>把这周的真心话，写成四版周报。</p>
      </Cover>
      <div className="desk-grid">
        <section className="desk-panel">
          <Heading icon="pen">
            <label htmlFor="report-event">这周发生了什么？</label>
          </Heading>
          <div className="desk-fields">
            <textarea
              ref={input}
              className="desk-field"
              id="report-event"
              placeholder="比如，开了三次会，终于定下了下次开会的时间。"
              value={event}
              maxLength={300}
              aria-describedby="report-count"
              onChange={(e) => edit(e.target.value)}
            />
            <div className="desk-caption" id="report-count">
              <span>{valid ? '请隐去姓名和公司机密' : '至少写 8 个字'}</span>
              {event.length} / 300
            </div>
            <button
              className="desk-btn"
              data-primary
              disabled={!!busy || !valid}
              onClick={() => request('generate')}
            >
              <Glyph name="layers" />
              {busy?.action === 'generate' && !busy.style
                ? '正在写四版…'
                : draft
                  ? '重新生成四版'
                  : '生成四种写法'}
            </button>
            <p className="desk-detail">每小时最多 5 次。单版重试和生成对比也计次。</p>
            {!draft && !busy && notice}
            <details className="desk-details">
              <summary>
                <Glyph name="book" />
                用一句示例试试
                <Glyph name="down" />
              </summary>
              <div className="desk-stack">
                {samples.map((s) => (
                  <button
                    className="desk-btn report-example"
                    key={s}
                    onClick={() => {
                      edit(s);
                      input.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </details>
          </div>
        </section>
        <aside className="desk-panel">
          <Heading icon="heart">写法偏好</Heading>
          <div className="desk-stack">
            {!pref.value ? (
              <LoadState label="偏好" {...pref} />
            ) : (
              <p className="desk-detail">
                {pref.value.dominantLabel
                  ? '你常选' + pref.value.dominantLabel + '，这次会加强这种语气。'
                  : '给喜欢的版本点赞，下次会参考你的偏好。'}
              </p>
            )}
            <button className="desk-btn" onClick={() => navigate('/weekly/me')}>
              <Glyph name="chart" />
              我的偏好曲线
              <Glyph name="next" />
            </button>
            <details className="desk-details">
              <summary>
                <Glyph name="layers" />
                四种写法有什么不同？
                <Glyph name="down" />
              </summary>
              {!specs.value ? (
                <LoadState label="写法说明" {...specs} />
              ) : (
                specs.value.map((s) => (
                  <p key={s.id} className="report-spec">
                    <b style={{ color: palette[s.id] }}>{names[s.id]}</b>　{s.description}
                  </p>
                ))
              )}
            </details>
          </div>
        </aside>
      </div>
      {draft && (
        <>
          <section className="desk-panel desk-stack">
            <div className="desk-caption">
              <h2 tabIndex={-1} ref={resultTitle}>
                本次原文
              </h2>
              {allReady && (
                <button className="desk-btn" disabled={!!busy} onClick={() => share('four')}>
                  <Glyph name="share" />
                  导出四版
                </button>
              )}
            </div>
            <p>{draft.event}</p>
            {draft.event !== event.trim() && (
              <p className="report-hint">输入已修改。下方结果、重试和导出仍使用上面的原文。</p>
            )}
            {!message?.style && notice}
          </section>
          <div className="report-cards">
            {draft.results.map((card) => (
              <article key={card.style} className="desk-panel desk-stack">
                <h3 style={{ color: palette[card.style] }}>
                  {card.label}
                  {card.boosted && ' · 偏好加强'}
                </h3>
                {card.error ? (
                  <>
                    <p className="desk-detail">这版没写完，其他版本会保留。</p>
                    <button className="desk-btn" disabled={!!busy} onClick={() => request('generate', card)}>
                      <Glyph name="retry" />
                      {busy?.style === card.style ? '重试中…' : '重试' + card.label}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="report-text">{card.text}</p>
                    <div className="desk-line">
                      <button
                        className="desk-btn"
                        disabled={!!busy}
                        aria-label={'点赞' + card.label}
                        onClick={() => request('like', card)}
                      >
                        <Glyph name="heart" />
                        {pref.value?.counts[card.style] ?? '赞'}
                      </button>
                      <button
                        className="desk-btn"
                        disabled={!!busy}
                        aria-label={'复制' + card.label}
                        onClick={() => copy(card)}
                      >
                        复制
                      </button>
                      <button
                        className="desk-btn"
                        disabled={!!busy}
                        aria-label={'对比' + card.label}
                        onClick={() => {
                          say(undefined);
                          select(card);
                        }}
                      >
                        对比
                      </button>
                    </div>
                  </>
                )}
                {!compare && message?.style === card.style && notice}
              </article>
            ))}
          </div>
        </>
      )}
      {compare && exporting !== 'pair' && (
        <Sheet title={compare.label + ' · 写法对比'} onClose={closeComparison}>
          <div className="desk-confirm">
            {pair ? (
              <>
                <b>常规写法</b>
                <p className="report-text">{pair.plainText}</p>
                <b>加强语气 · 点赞 {pair.likes} 次</b>
                <p className="report-text">{pair.boostedText}</p>
                <button className="desk-btn" data-primary onClick={() => share('pair')}>
                  <Glyph name="share" />
                  导出对比
                </button>
              </>
            ) : (
              <>
                <p>{draft?.event}</p>
                <p className="desk-detail">
                  重新生成常规和加强两种写法，占用 1 次额度。关闭窗口不会退回已用次数。
                </p>
                {notice}
                <button
                  className="desk-btn"
                  data-primary
                  disabled={!!busy}
                  onClick={() => request('compare', compare)}
                >
                  {busy ? '正在生成…' : '生成对比'}
                </button>
              </>
            )}
          </div>
        </Sheet>
      )}
      {exporting === 'pair' && pair && (
        <ImageExport
          data={pair}
          filename="周报写法对比"
          render={generateABCompareShareCard}
          onClose={() => share(undefined)}
        />
      )}
      <WeeklyShareCardModal
        open={exporting === 'four' && allReady === true}
        data={draft ?? null}
        onClose={() => share(undefined)}
      />
    </Desk>
  );
}
