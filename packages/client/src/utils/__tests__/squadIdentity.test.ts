// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
const key = 'office-zoo.user-id';
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  localStorage.clear();
});
it('reserves the host id at handshake without writing storage on passive visits', async () => {
  const { socketUserId, getUserId } = await import('../userId');
  const handshake = socketUserId();
  expect(handshake).toHaveLength(22);
  expect(localStorage.getItem(key)).toBeNull();
  expect(getUserId()).toBe(handshake);
  expect(localStorage.getItem(key)).toBe(handshake);
  expect(socketUserId()).toBe(handshake);
});
it('reuses stored ids even if the user opens an invitation before the landing page', async () => {
  localStorage.setItem(key, 'prior-squad-member');
  const { socketUserId, getUserId } = await import('../userId');
  expect(socketUserId()).toBe('prior-squad-member');
  expect(getUserId()).toBe('prior-squad-member');
});
it('keeps socket and host controls consistent when storage access throws', async () => {
  const { socketUserId, getUserId } = await import('../userId');
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw Error('disabled');
  });
  expect(socketUserId()).toBe(getUserId());
  expect(getUserId()).toHaveLength(22);
});
it('never clobbers another tab opened between handshake and first use', async () => {
  const { socketUserId, getUserId } = await import('../userId');
  const reserved = socketUserId();
  localStorage.setItem(key, 'another-window-id');
  expect(getUserId()).toBe(reserved);
  expect(localStorage.getItem(key)).toBe('another-window-id');
});
