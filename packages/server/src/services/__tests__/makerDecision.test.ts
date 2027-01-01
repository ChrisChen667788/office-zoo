import { expect, it, vi } from 'vitest';
import { submitTalkshow, reviewSubmission, listPending } from '../talkshowUgcStore';
import { writeJsonAtomic } from '../../utils/atomicJson';
vi.mock('../../utils/atomicJson', () => ({ writeJsonAtomic: vi.fn().mockResolvedValue(undefined) }));
const input = {
  userId: 'review-demo',
  title: '周五的例会',
  text: '下班之前开了个短会，大家都说只讲两句。等轮到我讲的时候，门口的早餐车已经出摊了。',
  tag: 'overtime' as const,
};
it('two open windows cannot reverse an existing decision', async () => {
  const r = await submitTalkshow(input);
  if (!r.ok) throw Error(r.reason);
  const id = r.entry.id;
  const results = await Promise.all([reviewSubmission(id, 'approved'), reviewSubmission(id, 'rejected')]);
  expect(results[0]).toMatchObject({ id, status: 'approved' });
  expect(results[1]).toBeNull(); // Keep the public API's 404 for absent or already decided submissions.
  expect(await reviewSubmission('not-a-submission', 'approved')).toBeNull();
});
it('failed persistence leaves the entry pending', async () => {
  const r = await submitTalkshow(input);
  if (!r.ok) throw Error(r.reason);
  const id = r.entry.id;
  vi.mocked(writeJsonAtomic).mockRejectedValueOnce(new Error('offline'));
  await expect(reviewSubmission(id, 'rejected', '例句')).rejects.toThrow('offline');
  expect((await listPending()).find((x) => x.id === id)).toMatchObject({
    status: 'pending',
    rejectionReason: undefined,
  });
  expect(await reviewSubmission(id, 'approved')).toMatchObject({ status: 'approved' });
});
