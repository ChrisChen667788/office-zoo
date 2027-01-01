export const choices = [
  ['pressure', '威逼或施压'],
  ['persist', '拒绝后仍被纠缠'],
  ['identity', '被要求透露真实身份'],
  ['other', '其他不适'],
] as const;
export type Reason = (typeof choices)[number][0];

// The entire outbound schema is an enum and an optional fixed scene title.
export function exitText(reason: unknown, context: unknown) {
  const found = choices.find(([id]) => id === reason);
  if (!found) return '';
  return '问题类型　' + found[1] + (context === true ? '\n场景　《晚班车》' : '');
}
