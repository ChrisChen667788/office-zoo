import AiNoticeBar from '../components/AiNoticeBar';
import Glyph from '../components/ui/Glyph';
/**
 * Settings — v5.8.2 minimum-viable settings surface.
 *
 * Sections: v6.167 模型设置(BYOK)+ AI memory controls. Will accumulate
 * other preferences (locale, sfx, etc.) as they come along.
 *
 * Why a separate page (vs settings drawer):
 *  - Forget AI memory needs an explicit confirmation step + a count
 *    of what's about to be deleted. That's too much UX for a drawer.
 *  - URL is shareable for support / docs ("go to /settings, click the
 *    forget button").
 *
 * The forget UI honours the chunky-style model (RFC §5.4):
 *   - GLOBAL forget for THIS user — drops everything in memory_entries
 *     where target_user_id = me. Other users' AI agents unaffected.
 *   - Per-archetype: drop one personality at a time.
 *
 * Server endpoints:
 *   GET  /api/memory/stats → counts scoped by X-User-Id
 *   POST /api/memory/forget → {targetUserId, archetype?} delete scoped
 */

import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readPreferences } from '../utils/weeklyPreferences';
import { getUserId } from '../utils/userId';
import EventPill from '../components/EventPill';
import ModelSettingsPanel from '../components/byok/ModelSettingsPanel';

interface MemoryStats {
  userId: string;
  total: number;
  byArchetype: Array<{ archetype: string; count: number }>;
}

interface BeliefBundle {
  userId: string;
  archetypes: Array<{
    archetype: string;
    beliefs: Array<{
      content: string;
      ts: string;
      importance: number;
      sourceGameId: string | null;
    }>;
  }>;
}

// Personality archetype labels — mirror the enum in shared but kept local
// because importing the entire personality module pulls in unused trait
// metadata. 8 entries, low maintenance burden.
const PERSONALITY_LABEL: Record<string, string> = {
  social_butterfly:    '社牛 🦋',
  introvert:           '社恐 🐢',
  contrarian:          '杠精 🗡️',
  sycophant:           '舔狗 🐶',
  passive_aggressive:  '阴阳人 🐍',
  hot_tempered:        '暴躁老哥 🔥',
  smooth_operator:     '老狐狸 🦊',
  workaholic:          '卷王 🥇',
};

function archetypeLabel(id: string): string {
  return PERSONALITY_LABEL[id] ?? id;
}

export default function Settings() {
  const hash = useLocation().hash;
  const section = hash || '#model';
  const navigate = useNavigate();
  useEffect(() => {
    if (!['#weekly', '#model', '#memory'].includes(hash)) return;
    const target = document.getElementById(hash.slice(1));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [hash]);
  const myId = useMemo(() => getUserId(), []);
  const [stats, setStats] = useState<MemoryStats | null>(null);
  const [beliefs, setBeliefs] = useState<BeliefBundle | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const [revision, refresh] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const read = async (url: string) => {
      const r = await fetch(url, { headers: { 'X-User-Id': myId }, signal: ctrl.signal, cache: 'no-store' });
      if (!r.ok) throw new Error();
      return r.json();
    };
    setUnavailable(false);
    setStats(null);
    setBeliefs(null);
    const failed = () => { if (!ctrl.signal.aborted) setUnavailable(true); };
    read('/api/memory/stats').then((d: MemoryStats) => {
      if (d?.userId !== myId || !Number.isSafeInteger(d.total) || d.total < 0 || !Array.isArray(d.byArchetype) ||
          !d.byArchetype.every(row => typeof row?.archetype === 'string' && Number.isSafeInteger(row.count) && row.count >= 0) ||
          d.byArchetype.reduce((sum,row) => sum + row.count, 0) !== d.total) throw new Error();
      if (!ctrl.signal.aborted) setStats(d);
    }).catch(failed);
    read(`/api/memory/beliefs?userId=${encodeURIComponent(myId)}`).then((d: BeliefBundle) => {
      if (d?.userId !== myId || !Array.isArray(d.archetypes) || !d.archetypes.every(g =>
          typeof g?.archetype === 'string' && Array.isArray(g.beliefs) &&
          g.beliefs.every(b => typeof b?.content === 'string'))) throw new Error();
      if (!ctrl.signal.aborted) setBeliefs(d);
    }).catch(failed);
    return () => ctrl.abort();
  }, [revision, myId]);

  const forget = async (archetype: string | null) => {
    if (busy) return;
    setBusy(archetype ?? 'all');
    setMsg(null);
    try {
      const body: Record<string, string> = { targetUserId: myId };
      if (archetype) body.archetype = archetype;
      // v6.162 — 服务端以 X-User-Id 认人(请求体里的 targetUserId 只对管理员生效)。
      const resp = await fetch('/api/memory/forget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': myId },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error(`forget ${resp.status}`);
      const json = await resp.json() as { deleted?: number };
      const n = json?.deleted;
      if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new Error();
      setMsg(`✓ 已清空 ${n} 条记忆${archetype ? ` (${archetypeLabel(archetype)})` : ''}`);
      refresh(n => n + 1);
    } catch {
      setMsg('清空失败, 请重试');
    } finally {
      setBusy(null);
      setConfirmKey(null);
    }
  };

  return (
    <div className="oz-page oz-prefs">
      <header><button onClick={()=>navigate('/')}><Glyph name="back"/> 返回大厅</button><AiNoticeBar inline /></header>
      <main>
        <h1>设置</h1>
        <nav className="oz-tabs" aria-label="设置分区">
          {Object.entries({'#model':'模型与声音', '#memory':'同事记忆', '#weekly':'周报偏好'}).map(([href,label]) =>
            <a key={href} href={href} aria-current={section===href?'location':undefined}>{label}</a>)}
        </nav>
        {/* v6.167 — BYOK:配置你自己的模型 key */}
        <section tabIndex={-1} className="mt-4 mb-8" id="model">
          <h2 className="text-base font-black text-white/95 mb-1">模型与声音</h2>
          <p className="text-[11px] text-white/55 leading-relaxed mb-4">
            使用自己的模型生成台词、对话或剧本时，费用由对应的服务商收取。
          </p>
          <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.10)' }}>
            <ModelSettingsPanel />
          </div>
        </section>

        <section tabIndex={-1} id="memory" className="mt-4">
          <h2 className="text-base font-black text-white/95 mb-1">AI 同事记忆</h2>
          <p className="text-[11px] text-white/55 leading-relaxed mb-4">
            经典局里的 AI 同事可能记住之前的互动。你可以按人格清除记忆，或全部清空。
          </p>

          {unavailable && <div className="oz-pref-alert" role="alert">
            部分记忆暂时无法读取。请检查记忆服务或网络连接。
            <button className="oz-reload" disabled={!!busy} onClick={() => refresh(n => n + 1)}>重新读取记忆</button>
          </div>}
          {/* Personal summary */}
          <div className="rounded-2xl p-4 mb-4"
            style={{
              background: 'rgba(176,134,255,0.08)',
              border: '1px solid rgba(176,134,255,0.32)',
            }}>
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-[10px] tracking-[0.22em] uppercase" style={{ color: '#b086ff' }}>
                与我有关的记忆
              </span>
              <span className="text-[10px] text-white/45 tabular-nums">
                {stats && `来自 ${stats.byArchetype.length} 种人格`}
              </span>
            </div>
            <div className="text-3xl font-black text-white tabular-nums"
              style={{ textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>
              {stats ? stats.total : unavailable ? '暂不可用' : '…'}
            </div>
            <div className="text-[10px] text-white/40 mt-1">
              只统计当前浏览器身份下的记录。清空不会影响其他玩家。
            </div>
          </div>

          {/* v6.0.0 — belief panel. Shows the high-level judgments each
              AI archetype has formed about you. Empty until reflection
              fires (round 5 of any classic game with your userId). */}
          {beliefs && beliefs.archetypes.length > 0 && (
            <div className="mb-5">
              <div className="text-[10px] tracking-[0.22em] uppercase mb-2"
                style={{ color: '#9be6ff' }}>
                💭 他们对你的判断
              </div>
              <div className="space-y-2.5">
                {beliefs.archetypes.map((g) => (
                  <div key={g.archetype}
                    className="rounded-xl p-3"
                    style={{
                      background: 'linear-gradient(135deg, rgba(155,230,255,0.08), rgba(255,255,255,0.03))',
                      border: '1px solid rgba(155,230,255,0.25)',
                    }}>
                    <div className="text-xs font-bold text-white/95 mb-2">
                      {archetypeLabel(g.archetype)}
                    </div>
                    <ul className="space-y-1">
                      {g.beliefs.map((b, i) => (
                        <li key={i} className="text-[12px] text-white/85 leading-relaxed">
                          <span className="text-white/40 mr-1.5">·</span>
                          {b.content}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-white/40 mt-2 leading-relaxed">
                这些判断来自过往对局，可能影响同事下一局对你的态度。
              </p>
            </div>
          )}
          {beliefs && beliefs.archetypes.length === 0 && stats && stats.total > 0 && (
            <div className="mb-5 text-center text-[11px] text-white/45 py-4 rounded-xl"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.15)' }}>
              已有互动记录，同事暂时还没形成判断。
            </div>
          )}

          {/* Per-archetype list */}
          {stats && stats.byArchetype.length > 0 && (
            <div className="space-y-2 mb-4">
              {stats.byArchetype.map((row) => {
                const label = archetypeLabel(row.archetype);
                const isConfirm = confirmKey === row.archetype;
                const isBusy = busy === row.archetype;
                return (
                  <div key={row.archetype}
                    className="flex items-center gap-3 rounded-xl p-3"
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.10)',
                    }}>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white/90 truncate">{label}</div>
                      <div className="text-[10px] text-white/45 tabular-nums">{row.count} 条记忆</div>
                    </div>
                    {isConfirm ? (
                      <div className="flex gap-1.5">
                        <button onClick={() => forget(row.archetype)} disabled={isBusy}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white disabled:opacity-50"
                          style={{ background: '#ef4444' }}>
                          {isBusy ? '清空中…' : '确认清空'}
                        </button>
                        <button onClick={() => setConfirmKey(null)} disabled={isBusy}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] text-white/70 hover:text-white"
                          style={{ background: 'rgba(255,255,255,0.06)' }}>
                          取消
                        </button>
                      </div>
                    ) : (
                      <button disabled={!!busy} onClick={() => setConfirmKey(row.archetype)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-rose-300/85 hover:text-rose-200"
                        style={{
                          background: 'rgba(239,68,68,0.08)',
                          border: '1px solid rgba(239,68,68,0.25)',
                        }}>
                        清空
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Nuclear option */}
          <div className="rounded-2xl p-4 mt-6"
            style={{
              background: 'rgba(239,68,68,0.05)',
              border: '1px solid rgba(239,68,68,0.20)',
            }}>
            <div className="text-[10px] tracking-[0.22em] uppercase mb-2 text-rose-300/85">
              清除当前用户的记忆
            </div>
            <p className="text-xs text-white/70 mb-3 leading-relaxed">
              清空 <span className="font-bold text-white/95">所有人格</span> 对你的记忆。
              清空后，正在生成的旧判断也会作废。
            </p>
            {confirmKey === '__ALL__' ? (
              <div className="flex gap-2">
                <button onClick={() => forget(null)} disabled={busy === 'all'}
                  className="flex-1 py-2.5 rounded-xl text-xs font-black text-white disabled:opacity-50"
                  style={{ background: '#ef4444' }}>
                  {busy === 'all' ? '清空中…' : '确认清空我的全部记忆'}
                </button>
                <button onClick={() => setConfirmKey(null)} disabled={busy === 'all'}
                  className="px-4 rounded-xl text-xs text-white/70"
                  style={{ background: 'rgba(255,255,255,0.06)' }}>
                  取消
                </button>
              </div>
            ) : (
              <button disabled={!!busy} onClick={() => setConfirmKey('__ALL__')}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-rose-300/95"
                style={{
                  background: 'rgba(239,68,68,0.10)',
                  border: '1px solid rgba(239,68,68,0.40)',
                }}>
                清空所有 AI 同事对我的记忆
              </button>
            )}
          </div>

          {msg && (
            <div role="status" className="oz-pref-alert">{msg}</div>
          )}
        </section>

        {/* v6.6 — 周报风格偏好 forget section */}
        <WeeklyPrefsForget userId={myId} />
      </main>
    </div>
  );
}

interface WeeklyPrefs {
  counts: { alibaba: number; pua: number; posh: number; direct: number };
  dominantStyle: string | null;
  dominantLabel: string | null;
  total: number;
}

function WeeklyPrefsForget({ userId }: { userId: string }) {
  const [prefs, setPrefs] = useState<WeeklyPrefs | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    setFailed(false);
    fetch('/api/weekly/preferences', { headers: { 'X-User-Id': userId }, signal: ctrl.signal })
      .then(readPreferences)
      .then(p => { if (!ctrl.signal.aborted) setPrefs(p); })
      .catch(() => { if (!ctrl.signal.aborted) setFailed(true); });
    return () => ctrl.abort();
  }, [userId, retry]);

  const forget = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const resp = await fetch('/api/weekly/preferences', {
        method: 'DELETE',
        headers: { 'X-User-Id': userId },
      });
      if (!resp.ok || (await resp.json())?.cleared !== true) throw new Error();
      setMsg('周报偏好已清空。下次生成时不再优先使用之前的风格。');
      setPrefs({ counts: { alibaba: 0, pua: 0, posh: 0, direct: 0 }, dominantStyle: null, dominantLabel: null, total: 0 });
    } catch {
      setMsg('清空失败, 请重试');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!prefs || prefs.total === 0) return (
    <section tabIndex={-1} id="weekly" className="mt-8">
      <h2>周报风格偏好</h2>
      {failed ? <div role="alert" className="oz-pref-alert">
        暂时无法读取偏好。<button className="oz-reload" onClick={() => setRetry(n => n + 1)}>重试读取偏好</button>
      </div> : <p role="status">{msg || (prefs ? '还没有点赞记录。给周报点赞后，可以在这里管理偏好。' : '正在读取偏好…')}</p>}
    </section>
  );

  return (
    <section tabIndex={-1} id="weekly" className="mt-8">
      <h2 className="text-base font-black text-white/95 mb-1">周报风格偏好</h2>
      <p className="text-[11px] text-white/55 leading-relaxed mb-4">
        点赞达到 3 次后，生成周报时会优先考虑你点赞最多的风格。
        清空后重新累计。
      </p>
      <div className="rounded-2xl p-4 mb-3"
        style={{
          background: 'rgba(255,215,0,0.06)',
          border: '1px solid rgba(255,215,0,0.32)',
        }}>
        <div className="text-[10px] tracking-[0.22em] uppercase mb-2" style={{ color: '#FFD58A' }}>
          ✦ 当前累积
        </div>
        <div className="grid grid-cols-4 gap-2 mb-2">
          {(['alibaba','pua','posh','direct'] as const).map((s) => {
            const labels = { alibaba: '🧩 阿里', pua: '🎭 PUA', posh: '🎩 装腔', direct: '💢 直球' };
            const isDom = prefs.dominantStyle === s;
            return (
              <div key={s} className="text-center py-2 rounded-lg"
                style={{
                  background: isDom ? 'linear-gradient(135deg, rgba(255,215,0,0.20), rgba(255,169,71,0.10))' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${isDom ? 'rgba(255,215,0,0.55)' : 'rgba(255,255,255,0.10)'}`,
                }}>
                <div className="text-xs font-bold" style={{ color: isDom ? '#FFD58A' : 'rgba(255,255,255,0.65)' }}>
                  {labels[s]}
                </div>
                <div className="text-base font-black mt-0.5"
                  style={{ color: isDom ? '#FFD700' : 'rgba(255,255,255,0.85)' }}>
                  {prefs.counts[s]}
                </div>
              </div>
            );
          })}
        </div>
        <div className="text-[10px] text-white/55 text-center">
          {prefs.dominantLabel
            ? <>当前主导 · <span className="font-bold" style={{ color: '#FFD58A' }}>{prefs.dominantLabel}</span> 将优先使用</>
            : <>共 {prefs.total} 次点赞 · 至少点赞 3 次后启用偏好</>}
        </div>
      </div>
      {confirming ? (
        <div className="flex gap-2">
          <button onClick={forget} disabled={busy}
            className="flex-1 py-2.5 rounded-xl text-xs font-black text-white disabled:opacity-50"
            style={{ background: '#ef4444' }}>
            {busy ? '清空中…' : '确认清空我的周报风格偏好'}
          </button>
          <button onClick={() => setConfirming(false)} disabled={busy}
            className="px-4 rounded-xl text-xs text-white/70"
            style={{ background: 'rgba(255,255,255,0.06)' }}>
            取消
          </button>
        </div>
      ) : (
        <button onClick={() => setConfirming(true)}
          className="w-full py-2.5 rounded-xl text-xs font-bold text-rose-300/95"
          style={{
            background: 'rgba(239,68,68,0.10)',
            border: '1px solid rgba(239,68,68,0.40)',
          }}>
          清空周报风格偏好
        </button>
      )}
      {msg && (
        <div role="alert" className="oz-pref-alert">{msg}</div>
      )}
    </section>
  );
}
