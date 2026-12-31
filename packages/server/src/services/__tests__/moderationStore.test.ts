import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let dir: string;
let file: string;
const draft = {
  userId: 'reader-test',
  title: '加班电梯',
  text: '电梯等了我一整晚。'.repeat(5),
  tag: 'overtime' as const,
};
beforeEach(async () => {
  vi.resetModules();
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'oz-moderate-'));
  file = path.join(dir, 'user_talkshow_submissions.json');
  vi.doMock('../../utils/dataDir', () => ({ DATA_DIR: dir }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.doUnmock('../../utils/dataDir');
  await fs.rm(dir, { force: true, recursive: true });
});

it('does not replace a broken archive with an empty queue and retries after repair', async () => {
  const store = await import('../talkshowUgcStore');
  for (const bad of ['{', '{}', '{"byId":[]}', '{"byId":{"a":null}}']) {
    await fs.writeFile(file, bad);
    await expect(store.listPending()).rejects.toThrow();
    await expect(store.submitTalkshow(draft)).rejects.toThrow();
    expect(await fs.readFile(file, 'utf8')).toBe(bad);
  }
  await fs.writeFile(file, '{"byId":{}}');
  expect((await store.submitTalkshow(draft)).ok).toBe(true);
  expect(await store.listPending()).toHaveLength(1);
});

it('keeps failed approvals out of highlights and commits only one competing decision', async () => {
  const store = await import('../talkshowUgcStore');
  await store.submitTalkshow(draft);
  const [{ id }] = await store.listPending();
  const atomic = await import('../../utils/atomicJson');
  vi.spyOn(atomic, 'writeJsonAtomic').mockRejectedValueOnce(new Error('no space'));
  await expect(store.reviewSubmission(id, 'approved')).rejects.toThrow('no space');
  expect(await store.getMonthlyHighlights()).toHaveLength(0);
  expect(await store.listPending()).toHaveLength(1);
  const [first, second] = await Promise.all([
    store.reviewSubmission(id, 'rejected', '再写一稿'),
    store.reviewSubmission(id, 'approved'),
  ]);
  expect(first?.status).toBe('rejected');
  expect(second).toBeNull();
  expect(JSON.parse(await fs.readFile(file, 'utf8')).byId[id].rejectionReason).toBe('再写一稿');
  expect(await store.reviewSubmission('constructor', 'approved')).toBeNull();
});

it('recovers from failed submissions and likes without creating a phantom entry or vote', async () => {
  const store = await import('../talkshowUgcStore');
  const atomic = await import('../../utils/atomicJson');
  const write = vi.spyOn(atomic, 'writeJsonAtomic');
  write.mockRejectedValueOnce(new Error('no space'));
  await expect(store.submitTalkshow(draft)).rejects.toThrow();
  expect(await store.listPending()).toHaveLength(0);
  await Promise.all([store.submitTalkshow(draft), store.submitTalkshow(draft)]);
  const entries = await store.listPending();
  expect(entries).toHaveLength(2);
  const id = entries[0].id;
  await store.reviewSubmission(id, 'approved');
  write.mockRejectedValueOnce(new Error('no space'));
  await expect(store.likeSubmission(id)).rejects.toThrow();
  expect((await store.getMonthlyHighlights())[0].likes).toBe(0);
  await Promise.all([store.likeSubmission(id), store.likeSubmission(id)]);
  expect(JSON.parse(await fs.readFile(file, 'utf8')).byId[id].likes).toBe(2);
});
