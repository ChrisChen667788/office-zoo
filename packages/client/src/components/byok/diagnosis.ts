import type { CapabilityReport } from '@furball/shared';
type Input = {
  custom: boolean;
  address: string;
  hosted: boolean;
  model: string;
  hasKey: boolean;
  reason?: string;
  report?: CapabilityReport | null;
  listed?: boolean | null;
  cached?: boolean;
};
const fixes = {
  port: [
    '端口不可用',
    '端口应在 1 到 65535 之间。对照模型服务启动时显示的端口，容器部署请核对映射后的端口。',
  ],
  empty: [
    '模型返回空正文',
    '检查对话接口是否返回了正文。若只返回思考过程，先关闭深度思考或换用普通对话模型。',
  ],
  address: [
    '接口地址不完整',
    '填入服务根地址，例如 http://localhost:11434/v1。不要附带账号、令牌、查询参数或接口名。',
  ],
  blocked: [
    '当前站点不接受该地址',
    '换用站点允许的 HTTPS 服务。自己的电脑上运行的模型请配合本地自建服务使用。',
  ],
  offline: [
    '模型服务没有响应',
    '确认推理服务已启动，检查端口、容器网络与服务地址。浏览器能打开网页不代表后端能访问模型。',
  ],
  site: ['未连上游戏服务', '检查游戏后端和反向代理是否在线，再发起检测。暂时无法判断模型状态。'],
  auth: ['凭据未通过', '核对模型商、密钥有效期和分组权限。不要把密钥发进聊天或截图。'],
  limit: ['调用受限', '先核对额度、窗口和限流记录。请勿连续重试。'],
  model: ['模型不匹配', '对照服务模型列表，检查模型标识和当前令牌可用的分组。'],
  format: ['模型未按约定回答', '改用能按要求返回 JSON 和选票的对话模型，避免把推理过程当成台词。'],
  acting: ['角色扮演未通过', '先用本地预设试玩，切换支持角色对话的模型后再检测。'],
  slow: ['生成可能赶不上投票', '降低并发或选择更快的模型。网络超时时先确认连通情况。'],
  busy: ['并发不足', '减少同场席位，或选择允许更多并行请求的服务。'],
  voice: ['语音暂时不可用', '先选浏览器朗读，再单独核对语音分组。'],
  setup: ['还差模型或凭据', '补齐必填信息。离线检查不会验证密钥有效性。'],
  ready: ['配置格式已就绪', '需要时再点「检测模型」。该操作会向服务发送请求，可能消耗额度。'],
  unknown: ['还不能确定原因', '查看已完成的检查项。未测到的能力不会判作通过。'],
  passed: ['上次检测通过', '实际开局速度还会受房间人数和服务负载影响。'],
} as const;
export function invalidPort(address: string) {
  const part = address.trim().match(/^https?:\/\/(?:\[[^\]]+\]|[^/?#@:\[\]]+):([^/?#@]*)(?=[/?#]|$)/i);
  return !!part && (!/^\d+$/.test(part[1]) || Number(part[1]) < 1 || Number(part[1]) > 65535);
}
function addressType(input: Input) {
  if (!input.custom) return '预设服务';
  try {
    const url = new URL(input.address.trim());
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      /\/(?:completions|responses|models)\/?$/i.test(url.pathname)
    )
      return '地址待修正';
    const h = url.hostname.toLowerCase();
    if (h === 'localhost' || /^127\./.test(h) || h === '[::1]') return '本机地址';
    if (
      /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|\[(?:fc|fd|fe[89ab]))/.test(h) ||
      h.endsWith('.local')
    )
      return '内网地址';
    if (
      input.hosted &&
      (!h.includes('.') || h.endsWith('.localhost') || h.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(h))
    )
      return '托管不支持的地址';
    return url.protocol === 'https:' ? 'HTTPS 接口' : 'HTTP 接口';
  } catch {
    return '地址待修正';
  }
}
export function diagnose(input: Input) {
  const endpoint = addressType(input);
  const items = input.report?.items ?? [];
  const status = (id: string) => items.find((v) => v.id === id)?.status;
  const reason =
    input.reason ??
    items.find((v) => ['connect', 'roleplay', 'format'].includes(v.id) && v.status !== 'pass' && v.reason)
      ?.reason;
  function problem(): keyof typeof fixes {
    if (input.custom && invalidPort(input.address)) return 'port';
    if (endpoint === '地址待修正') return 'address';
    if (input.custom && input.hosted && endpoint !== 'HTTPS 接口') return 'blocked';
    if (!input.hasKey || !input.model.trim()) return 'setup';
    if (reason) {
      if (
        [
          'host_not_allowed',
          'resolves_to_private_address',
          'https_required',
          'custom_base_url_disabled',
        ].includes(reason)
      )
        return 'blocked';
      if (['quota', 'rate_limited', 'dns_busy'].includes(reason)) return 'limit';
      if (reason === 'empty') return 'empty';
      if (['vote_format', 'format_broken', 'format_partial', 'invalid_protocol'].includes(reason))
        return 'format';
      if (reason === 'site_unreachable') return 'site';
      if (['network', 'dns_failed'].includes(reason)) return 'offline';
      if (['bad_key', 'need_key', 'key_rejected'].includes(reason)) return 'auth';
      if (['bad_model', 'model_not_found'].includes(reason)) return 'model';
      if (reason === 'timeout') return 'slow';
    }
    if (input.listed === false && status('connect') !== 'pass') return 'model';
    if (status('format') === 'fail') return 'format';
    if (status('roleplay') === 'fail') return 'acting';
    if (['warn', 'fail'].includes(status('speed') ?? '')) return 'slow';
    if (['warn', 'fail'].includes(status('concurrency') ?? '')) return 'busy';
    if (['fail', 'error'].includes(status('tts') ?? '')) return 'voice';
    if (!reason && !input.report) return 'ready';
    return !reason &&
      input.report?.overall === 'pass' &&
      ['connect', 'roleplay', 'format'].every((id) => status(id) === 'pass')
      ? 'passed'
      : 'unknown';
  }
  const code = problem();
  const times = (
    [
      ['connect', '连接'],
      ['roleplay', '扮演'],
      ['format', '格式'],
      ['speed', '测速'],
      ['concurrency', '并发'],
      ['tts', '语音'],
    ] as const
  ).flatMap(([id, title]) => {
    const n = items.find((v) => v.id === id && !['skipped', 'unknown'].includes(v.status))?.ms;
    return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 3600000
      ? [{ title, ms: n }]
      : [];
  });
  const target: 'key' | 'provider' | 'model' | 'address' | null =
    code === 'auth' || (code === 'setup' && !input.hasKey)
      ? 'key'
      : ['port', 'address', 'blocked', 'offline', 'site'].includes(code)
        ? input.custom
          ? 'address'
          : 'provider'
        : ['setup', 'model', 'format', 'acting', 'empty', 'slow', 'busy'].includes(code)
          ? 'model'
          : ['limit', 'voice', 'unknown'].includes(code)
            ? 'provider'
            : null;
  const timeout = code === 'slow' && reason === 'timeout';
  return {
    code,
    endpoint,
    title: timeout ? '请求已超时' : fixes[code][0],
    action: timeout ? '先确认模型已加载，再试用更快的模型。超时后不会自动重试。' : fixes[code][1],
    target,
    times,
    cached: !!input.cached,
  };
}
