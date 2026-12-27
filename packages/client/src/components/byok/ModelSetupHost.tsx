import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
/**
 * ModelSetupHost — v6.167 — 全局挂一次:模型设置弹窗 + 模型问题提示条。
 *
 * 触发来源:
 *   - requireModel()(入口处主动拦:托管版没配 key)
 *   - 服务端回馈:响应头 X-Llm-Error(byok.ts 的 fetch 拦截器)/ game:error{code:'need_key'} /
 *     squad:error{code:'need_key'} / game:llm_error{reason}
 * need_key / 配置无效 → 弹设置;key 被拒 / 欠费 / 限流 → 顶部提示条(同一原因 60 秒内只提示一次)。
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ModelSettingsPanel from './ModelSettingsPanel';
import { peekRuntimeConfig } from '../../utils/runtimeConfig';
import { closeModelSetup, openModelSetup, useModelSetup, localPresetMode } from '../../utils/modelSetup';
import { emitLlmIssue, getByok, onLlmIssue, type LlmIssue } from '../../utils/byok';
import { getSocket } from '../../hooks/useSocket';
import { trackEvent } from '../../utils/analytics';
import { isModelBannerShowing } from '../../utils/modelStatus';

const ISSUE_TEXT: Partial<Record<LlmIssue, string>> = {
  need_key_hint: '正在展示预置内容。生成新内容前，请先设置模型。',
  key_rejected: '密钥被模型商拒绝，暂用预置台词。',
  quota: '模型额度不足，暂用预置台词。',
  rate_limited: '请求过于频繁，请稍后重试。',
};

export default function ModelSetupHost() {
  const setup = useModelSetup();
  const navigate = useNavigate();
  const [toast, setToast] = useState<LlmIssue | null>(null);
  const lastShown = useRef<Partial<Record<LlmIssue, number>>>({});
  const [samples, setSamples] = useState<Array<{ gameId: string }>>([]);

  useEffect(() => onLlmIssue((issue) => {
    if (issue === 'need_key') { openModelSetup('need_key', 'server'); return; }
    if (issue === 'invalid_config') { if (getByok()) openModelSetup('invalid_config', 'server'); return; }
    const now = Date.now();
    // 缺 key 的轻提示每次打开页面只出一次;其余同一原因 60 秒内只提示一次
    if (issue === 'need_key_hint' && lastShown.current.need_key_hint) return;
    // 首屏横幅已经在说同一件事,不再叠一条提示条(v6.169.5)
    if (issue === 'need_key_hint' && isModelBannerShowing()) return;
    if ((lastShown.current[issue] ?? 0) > now - 60_000) return;
    lastShown.current[issue] = now;
    setToast(issue);
  }), []);

  // Socket 侧的同类回馈
  useEffect(() => {
    const s = getSocket();
    const onGameError = (d: { code?: string }) => { if (d?.code === 'need_key') emitLlmIssue('need_key'); };
    const onLlmError = (d: { reason?: string }) => {
      // A running local trial already disclosed scripted dialogue. Opening
      // settings on its first fallback line would take focus from the player.
      // Creation failures above still block, even if config is stale.
      if (d?.reason === 'need_key' && localPresetMode(peekRuntimeConfig(), !!getByok())) return;
      if (d?.reason === 'key_rejected' || d?.reason === 'quota' || d?.reason === 'rate_limited' || d?.reason === 'need_key') emitLlmIssue(d.reason);
    };
    s.on('game:error', onGameError);
    s.on('squad:error', onGameError);
    s.on('game:llm_error', onLlmError);
    return () => { s.off('game:error', onGameError); s.off('squad:error', onGameError); s.off('game:llm_error', onLlmError); };
  }, []);

  // 弹窗打开时取一次示例对局列表:没 key 的访客可以先看一局
  useEffect(() => {
    if (!setup.open || samples.length) return;
    fetch('/api/replay/samples').then((r) => (r.ok ? r.json() : null))
      .then((j: { samples?: Array<{ gameId: string }> } | null) => setSamples(j?.samples ?? []))
      .catch(() => {});
  }, [setup.open, samples.length]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast === 'need_key_hint' ? 6000 : 8000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {toast && ISSUE_TEXT[toast] && (
        <div role="status" className="oz-toast" data-issue={toast} data-testid="llm-issue-toast">
          <span>{ISSUE_TEXT[toast]}</span>
          <button onClick={()=>{setToast(null);openModelSetup('manual','toast')}}>检查设置</button>
          <button aria-label="关闭提示" onClick={()=>setToast(null)}><Glyph name="close" size={18}/></button>
        </div>
      )}

      {setup.open && (
        <Sheet title="模型设置" onClose={closeModelSetup}>
          <div className="oz-form" data-testid="model-setup-modal">
            <p className="mb-4 text-sm text-white/75">{setup.reason==='invalid_config'?'配置未通过校验，请检查接口地址和模型名称。':'使用自己的模型生成台词时，费用由对应的服务商收取。'}</p>
            {samples.length > 0 && !getByok() && (
              <button type="button"
                onClick={() => { trackEvent('sample_replay_view', { from: 'model_setup' }); closeModelSetup(); navigate(`/result/${samples[0].gameId}`); }}
                className="w-full mb-4 rounded-xl px-4 py-2.5 text-[12px] text-amber-100 text-left"
                style={{ background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.35)' }}
                data-testid="sample-replay-cta">
                <Glyph name="play" size={16} solid/> 免密钥观看示例对局 <Glyph name="right" size={16}/>
              </button>
            )}

            <ModelSettingsPanel compact onSaved={() => setTimeout(closeModelSetup, 600)} />
          </div>
        </Sheet>
      )}
    </>
  );
}
