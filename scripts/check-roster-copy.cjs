// Run against a disposable local server with no provider credentials.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
const fs = require('node:fs');
const port = Number(process.env.PORT);
assert(port >= 1024);
const base = 'http://127.0.0.1:' + port;
const out =
  process.env.OUT || fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'oz-copy-'));
fs.mkdirSync(out, { recursive: true });
const api = base + '/api/company-pack';
async function run() {
  const cfg = await (await fetch(base + '/api/config')).json();
  assert(cfg.profile === 'local' && cfg.llm?.serverKeyConfigured === false);
  const browser = await chromium.launch();
  try {
    for (const width of [1360, 390, 320]) {
      const ctx = await browser.newContext({
        viewport: { width, height: 844 },
        hasTouch: width < 500,
        isMobile: width < 500,
        reducedMotion: 'reduce',
      });
      const person = 'team-' + Date.now(),
        seed = 'source-' + Date.now(),
        src = {
          name: '云朵片场的最后一个深夜班次是周四我们都准时下班了没有人缺席哦',
          npcs: Array.from('青桃岚云牧松').map((n) => ({
            name: '小' + n,
            role: 'engineer',
            personality: 'introvert',
            avatar: '🦊',
          })),
        };
      const res = await ctx.request.post(api, { headers: { 'X-User-Id': seed }, data: src });
      assert.equal(res.status(), 200);
      const { pack } = await res.json();
      const pub = await (await ctx.request.get(api + '/' + pack.packId)).json();
      await ctx.addInitScript((id) => localStorage.setItem('office-zoo.user-id', id), person);
      await ctx.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
      const p = await ctx.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(12000);
      const shot = async (name) => {
        await p.screenshot({ path: out + '/after-' + width + '-' + name + '.png', fullPage: true });
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      };
      await p.goto(base + '/company-pack/view/' + pack.packId);
      const imp = p.getByRole('button', { name: /存成我的公司包/ });
      await imp.waitFor();
      await shot('view');
      if (width > 500) await imp.press('Enter');
      else await imp.tap();
      await p.waitForURL(/\/company-pack\/edit\//);
      const target = p.url(),
        id = target.split('/').pop(),
        name = p.getByLabel('公司名称');
      await p.waitForFunction(() => document.querySelector('[aria-label="公司名称"]')?.value);
      await shot('copy');
      const copy = await (await ctx.request.get(api + '/' + id)).json();
      console.log({
        width,
        avatar: copy.pack.npcs[0].avatar || null,
        suffix: copy.pack.name.endsWith('(副本)'),
        ownerInShare: 'ownerUserId' in pub.pack,
      });

      assert.equal('ownerUserId' in pub.pack, false);
      assert.deepEqual(copy.pack.npcs, src.npcs);
      assert(copy.pack.name.endsWith('(副本)'));
      assert.notEqual(id, pack.packId);
      await p.route('**/api/company-pack/' + id, (route) => route.fulfill({ status: 503, body: '{}' }));
      await p.reload();
      await p.getByRole('alert').waitFor();
      assert.equal(await name.count(), 0);
      await shot('retry');
      await p.unroute('**/api/company-pack/' + id);
      await p.getByRole('button', { name: /重试/ }).press('Enter');
      await name.waitFor();
      await name.fill('云朵剧社');
      const save = p.getByRole('button', { name: /更新公司包/ });
      await ctx.setOffline(true);
      await save.press('Enter');
      await p.getByRole('alert').waitFor();
      assert.equal(await name.inputValue(), '云朵剧社');
      await ctx.setOffline(false);
      const other = await ctx.request.post(api, {
        headers: { 'X-User-Id': person },
        data: { ...src, name: '更新过的名单', packId: id },
      });
      assert.equal(other.status(), 200);
      await save.press('Enter');
      const alt = p.getByRole('button', { name: '另存为副本' });
      await alt.waitFor();
      await shot('conflict');
      assert.equal(await name.inputValue(), '云朵剧社');
      await alt.press('Enter');
      await p.waitForURL(base + '/');
      const packs = await (await ctx.request.get(api + '/mine', { headers: { 'X-User-Id': person } })).json();
      assert.equal(packs.total, 2);
      assert.equal(packs.packs.find((t) => t.packId === id).name, '更新过的名单');
      assert(packs.packs.some((t) => t.name.startsWith('云朵剧社')));
      await p.getByRole('button', { name: '设置对局' }).click();
      await p.getByText('管理我的主题包').click();
      await p.getByRole('button', { name: /编辑 · 更新过的名单/ }).click();
      await p.waitForURL(target);
      await name.waitFor();
      const del = p.getByRole('button', { name: /删除这个公司包/ });
      await del.press('Enter');
      await p.getByRole('button', { name: /再点一次确认删除/ }).press('Enter');
      await p.waitForURL(base + '/');
      assert.equal((await ctx.request.get(api + '/' + id)).status(), 404);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log('PASS', width);
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
