/**
 * userId — pseudonymous per-browser identity for UGC attribution.
 *
 * Used for "我的创作", room membership and per-browser history.
 *
 * NOT a security identity:
 *   - No auth, no signing, no cookie. The id sits in localStorage and is
 *     trivially spoofable. Room roles are advisory. Never authorize
 *     access to secrets, account settings or payments with this id.
 *   - Cleared when the user clears site data; that's the whole privacy
 *     escape hatch.
 *   - Not synced across browsers/devices — by design. A real account
 *     system arrives in v0.7.1+ from the original VERSION_PLAN.md.
 *
 * Wire format: 22-char URL-safe random string. Sent as the `X-User-Id`
 * request header on every UGC create call. Server treats it as opaque.
 */

const STORAGE_KEY = 'office-zoo.user-id';

// The global socket can connect before the first visit to an interactive
// route. Reserve an id in memory, without writing storage just for browsing.
let cached: string | null = null;
let pending = false;
export function socketUserId(): string {
  if (typeof window === 'undefined') return '';
  if (cached) return cached;
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) {
      cached = existing;
      return existing;
    }
  } catch { /* storage unavailable */ }
  cached = mint();
  pending = true;
  return cached;
}

export function getUserId(): string {
  const id = socketUserId();
  if (pending && id) {
    pending = false;
    try {
      // A second tab may already have saved its own identity since our handshake.
      const other = window.localStorage.getItem(STORAGE_KEY);
      if (!other || other.length < 8 || other.length > 64) window.localStorage.setItem(STORAGE_KEY, id);
    } catch { /* the current tab still has a stable in-memory id */ }
  }
  return id;
}

/** Generate a 22-char URL-safe random string. crypto.randomUUID isn't
 *  available everywhere so we fall back to crypto.getRandomValues. Both
 *  give 128 bits of entropy — way more than we need for collision
 *  avoidance at 1k-user scale. */
function mint(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    // Strip dashes → 32 chars, then take 22 to keep header bytes minimal.
    return crypto.randomUUID().replace(/-/g, '').slice(0, 22);
  }
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 22);
  }
  // Last-resort: Math.random — bad entropy, fine for "remember which
  // bits I made in this tab" use case.
  return Math.random().toString(36).slice(2, 24).padEnd(22, '0');
}
