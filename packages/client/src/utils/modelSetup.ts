/**
 * modelSetup — v6.167 — 「先配置模型」的统一入口。
 *
 *   requireModel(source):托管版(keyMode=byok)且还没配 key → 打开设置弹窗并返回 false,调用方就此停手;
 *   其余情况返回 true。服务端的 need_key 回馈(响应头 / game:error / squad:error)也走同一个弹窗。
 */
import { useSyncExternalStore } from 'react';
import { getByok } from './byok';
import { peekRuntimeConfig, type RuntimeConfig } from './runtimeConfig';
import { trackEvent } from './analytics';

// Explicit local preset mode only. Pending or older configurations must
// never turn a hosted rejection into a local trial.
export function localPresetMode(config: RuntimeConfig | null, hasByok: boolean) {
  return config?.profile === 'local' && config.llm.keyMode === 'server' &&
    config.llm.serverKeyConfigured === false && !hasByok;
}

export interface ModelSetupState {
  open: boolean;
  reason: 'need_key' | 'manual' | 'invalid_config';
  source?: string;
}

let state: ModelSetupState = { open: false, reason: 'manual' };
const listeners = new Set<() => void>();

function set(next: ModelSetupState) {
  state = next;
  for (const l of listeners) l();
}

export function openModelSetup(reason: ModelSetupState['reason'] = 'manual', source?: string): void {
  if (state.open) return;
  trackEvent('byok_open', { reason, source });
  set({ open: true, reason, source });
}

export function closeModelSetup(): void {
  set({ ...state, open: false });
}

export function useModelSetup(): ModelSetupState {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
    () => state,
  );
}

/**
 * 没有可用的模型:托管版没配 key,或者(v6.169.5)本机模式 .env 也没配 key、浏览器也没配。
 * 配置还没到达、或老服务器不报 serverKeyConfigured 时按「不需要」处理(服务端会兜底回 need_key)。
 */
export function needsModelSetup(): boolean {
  const llm = peekRuntimeConfig()?.llm;
  if (!llm || getByok()) return false;
  if (llm.keyMode === 'byok') return true;
  return llm.serverKeyConfigured === false;
}

export function requireModel(source: string): boolean {
  if (!needsModelSetup()) return true;
  openModelSetup('need_key', source);
  return false;
}
