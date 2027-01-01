import { expect, it } from 'vitest';
import { talkshowRoutes } from '../talkshow';

it('charges one slot per submission across simultaneous sends, rejected drafts and lost receipts', async () => {
  const title = '周五的会议室';
  const author = 'author-1-studio';
  const send = (id: string, name = title, user = author) =>
    talkshowRoutes.request('/ugc/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Id': user },
      body: JSON.stringify({
        requestId: id.repeat(20),
        title: name,
        text: '大家开会认真决定了今天应该早点下班，散会的时候才发现已经到了吃晚饭的时间。',
        tag: 'overtime',
      }),
    });
  const batch = await Promise.all(Array.from({ length: 5 }, () => send('a')));
  expect(batch.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
  const ids = await Promise.all(batch.map(async (r) => (await r.json()).id));
  expect(ids[0]).toBeTruthy();
  expect(new Set(ids).size).toBe(1);
  expect((await send('a', '另一篇稿件')).status).toBe(400);
  const rejected = await (await send('b', '温度计与周会')).json();
  expect(rejected.status).toBe('rejected');
  expect((await (await send('a', title, 'author-2-studio')).json()).id).not.toBe(ids[0]);
  expect((await send('c')).status).toBe(429);
  expect((await (await send('a')).json()).id).toBe(ids[0]);
  expect((await (await send('b', '温度计与周会')).json()).id).toBe(rejected.id);
  const own = await talkshowRoutes.request('/ugc/me', { headers: { 'X-User-Id': author } });
  expect(own.headers.get('cache-control')).toContain('no-store');
  const { submissions } = await own.json();
  expect(submissions).toHaveLength(2);
  expect(submissions[0]).not.toHaveProperty('requestId');
});
