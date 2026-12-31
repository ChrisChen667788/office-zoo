import { createHash, timingSafeEqual } from 'node:crypto';
import type { Context } from 'hono';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Keep example values and legacy development defaults disabled across all Maker routes. */
export function makerAccess(c: Context): 'disabled' | 'denied' | 'allowed' {
  c.header('Cache-Control', 'private, no-store');
  const expected = process.env.MAKER_TOKEN;
  if (
    !expected ||
    expected.length < 16 ||
    !/^[\x21-\x7e]+$/.test(expected) ||
    /^(?:please_set|dev[-_])/i.test(expected)
  )
    return 'disabled';
  const supplied = c.req.header('x-maker-token');
  return supplied && timingSafeEqual(digest(expected), digest(supplied)) ? 'allowed' : 'denied';
}
