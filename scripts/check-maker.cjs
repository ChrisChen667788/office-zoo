// Run against an isolated local build. All moderation actions use a fake queue.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const port = Number(process.env.PORT),
  engine = process.env.OZ_BROWSER === 'webkit' ? 'webkit' : 'chromium';
assert(port >= 1024);
const origin = 'http://127.0.0.1:' + port;
async function main() {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch();
  try {
    for (const width of [320, 390, 1360]) {
      const ctx = await browser.newContext({
        viewport: { width, height: 844 },
        hasTouch: width < 500,
        locale: 'zh-CN',
        reducedMotion: 'reduce',
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(6500);
      let reads = 0,
        writes = 0,
        denied = 0;
      const key = randomUUID(),
        oldKey = 'office-zoo.maker.token',
        errors = [];
      const row = {
        id: 'fiction',
        title: '最后一班电梯',
        text: '我跟电梯一起加班。它先下去了，我还在等一句「可以走了」。',
        tag: '加班',
        createdAt: 1735668000000,
      };
      p.on('pageerror', (err) => errors.push(err.name));
      await ctx.addInitScript((k) => localStorage.setItem(k, 'stale-test-value'), oldKey);
      await ctx.route('**/*', async (r) => {
        const u = new URL(r.request().url());
        if (u.origin !== origin) return r.abort();
        if (!u.pathname.startsWith('/api/talkshow/maker/')) return r.continue();
        if (r.request().headers()['x-maker-token'] !== key) {
          denied++;
          return r.fulfill({ status: 401, json: {} });
        }
        if (u.pathname.endsWith('/pending')) {
          reads++;
          if (reads === 1) return r.fulfill({ status: 503, json: {} });
          if (reads === 2) return r.abort();
          if (reads === 3) return r.fulfill({ json: { pending: [null] } });
          if (reads === 6) return r.fulfill({ status: 401, json: {} });
          return r.fulfill({ json: { pending: reads <= 4 ? [row] : [] } });
        }
        writes++;
        const body = r.request().postDataJSON();
        assert.deepEqual(body, { decision: 'rejected', rejectionReason: '请补充结尾' });
        return r.fulfill({ json: { id: row.id, status: writes === 1 ? 'approved' : 'rejected' } });
      });
      const btn = (name) => p.getByRole('button', { name, exact: true });
      const input = p.locator('#maker-key'),
        alert = p.locator('.maker [role=alert]');
      async function shot(name) {
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert(
          await p
            .locator('.maker button:visible')
            .evaluateAll((list) => list.length && list.every((b) => b.getBoundingClientRect().height >= 44)),
        );
        if (process.env.OUT)
          await p.screenshot({
            path: path.join(process.env.OUT, engine + '-' + width + '-' + name + '.png'),
            fullPage: true,
          });
      }
      await p.goto(origin + '/maker');
      await input.waitFor();
      assert.equal(await p.evaluate((k) => localStorage.getItem(k), oldKey), null);
      await shot('lock');
      await input.pressSequentially('bad');
      assert.equal(denied, 0);
      await input.press('Enter');
      await alert.waitFor();
      assert.equal(denied, 1);
      assert.equal(await input.inputValue(), '');
      await input.fill(key);
      assert.equal(reads, 0);
      await input.press('Enter');
      await p.getByText(/审核暂不可用/).waitFor();
      for (let i = 0; i < 2; i++) {
        await btn('进入审核').click();
        await p.waitForFunction(() =>
          document.querySelector('.maker [role=alert]')?.textContent.includes('未能读取队列'),
        );
        assert.equal(await p.getByText('暂时没有待审投稿').count(), 0);
      }
      await btn('进入审核').click();
      await p.getByText(row.title).waitFor();
      assert.equal(reads, 4);
      assert(
        await p.evaluate(
          () => document.activeElement.id === 'maker-title' || document.activeElement === document.body,
        ),
      );
      await shot('pending');
      await btn('退回修改').click();
      const reason = p.locator('.maker textarea');
      await reason.fill('请补充结尾');
      await btn('确认退回').click();
      await alert.waitFor();
      assert.equal(await reason.inputValue(), '请补充结尾');
      await shot('recover');
      await btn('确认退回').click();
      await p.getByText('暂时没有待审投稿').waitFor();
      assert.equal(writes, 2);
      await btn('刷新').click();
      await p.getByText('队列已更新。').waitFor();
      await btn('刷新').click();
      await input.waitFor();
      assert.equal(await input.inputValue(), '');
      await input.fill(key);
      await input.press('Enter');
      await btn('退出审核').click();
      await input.waitFor();
      assert.equal(await input.inputValue(), '');
      assert.equal(await p.evaluate((k) => localStorage.getItem(k), oldKey), null);
      await p.reload();
      await input.waitFor();
      assert.equal(reads, 7);
      assert.equal(denied, 1);
      assert.deepEqual(errors, []);
      console.log(
        width,
        'PASS no automatic submissions, Enter, 401, 503, offline, invalid response, review mismatch, retry, refresh, logout, no saved token',
      );
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
