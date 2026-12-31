// Use a disposable, keyless local server and its built client. No public providers.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const path = require('node:path'),
  fs = require('node:fs');
const port = Number(process.env.PORT);
assert(port >= 1024);
const base = 'http://127.0.0.1:' + port;
const out = process.env.OUT || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'oz-restore-'));
fs.mkdirSync(out, { recursive: true });
const engine = process.env.OZ_BROWSER === 'webkit' ? 'webkit' : 'chromium';
async function main() {
  const config = await (await fetch(base + '/api/config')).json();
  assert.equal(config.profile, 'local');
  assert.equal(config.llm?.serverKeyConfigured, false);
  const browser = await (engine === 'webkit' ? webkit : chromium).launch();
  try {
    for (const width of [390, 1360, 320]) {
      const ctx = await browser.newContext({
        viewport: { width, height: 844 },
        locale: 'zh-CN',
        hasTouch: width < 500,
        reducedMotion: 'reduce',
      });
      const errors = [],
        sent = [],
        received = [];
      await ctx.route('**/*', (r) =>
        new URL(r.request().url()).origin === base ? r.continue() : r.abort(),
      );
      const p = await ctx.newPage();
      p.setDefaultTimeout(16000);
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('websocket', (s) => {
        for (const [ev, arr] of [
          ['framesent', sent],
          ['framereceived', received],
        ])
          s.on(ev, ({ payload }) => {
            if (typeof payload === 'string' && payload.startsWith('42['))
              arr.push(JSON.parse(payload.slice(2)));
          });
      });
      const shot = async (n, fullPage = false) => {
        await p.screenshot({ path: path.join(out, engine + '-' + width + '-' + n + '.png'), fullPage });
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          'width ' + n,
        );
      };
      const btn = (name) => p.getByRole('button', { name });
      const press = (loc) => (width < 500 ? loc.tap() : loc.press('Enter'));
      try {
        let prefsFail = true,
          memoryFail = true,
          deletes = 0;
        const prefs = {
          counts: { alibaba: 0, pua: 0, direct: 3, posh: 0 },
          dominantLabel: '直球版',
          dominantStyle: 'direct',
          total: 3,
          events: [],
        };
        await p.route('**/api/weekly/preferences', (r) => {
          if (r.request().method() === 'DELETE') {
            const count = ++deletes;
            return r.fulfill({ status: count === 1 ? 503 : 200, json: { cleared: count === 3 } });
          }
          return r.fulfill({ status: prefsFail ? 503 : 200, json: prefsFail ? { error: 'retry' } : prefs });
        });
        await p.route('**/api/memory/stats', (r) =>
          r.fulfill({
            status: memoryFail ? 503 : 200,
            json: memoryFail
              ? {}
              : {
                  userId: r.request().headers()['x-user-id'],
                  total: 6,
                  byArchetype: [{ archetype: 'introvert', count: 6 }],
                },
          }),
        );
        await p.route('**/api/memory/beliefs?*', (r) =>
          r.fulfill({
            json: memoryFail
              ? { archetypes: [null] }
              : { userId: new URL(r.request().url()).searchParams.get('userId'), archetypes: [] },
          }),
        );
        await p.goto(base + '/settings#weekly');
        await btn('重试读取偏好').waitFor();
        await btn('重新读取记忆').waitFor();
        await shot('read-failure', true);
        prefsFail = false;
        memoryFail = false;
        await press(btn('重试读取偏好'));
        await press(btn('重新读取记忆'));
        await p.getByText('6 条记忆', { exact: true }).waitFor();
        for (let i = 1; i <= 3; i++) {
          await press(btn(/^清空周报风格偏好$/));
          await press(btn(/^确认清空我的周报风格偏好$/));
          if (i < 3) {
            await btn(/^清空周报风格偏好$/).waitFor();
            await p.locator('#weekly [role=alert]').waitFor();
            await shot('delete-refused' + i, true);
          } else await p.getByText(/周报偏好已清空/).waitFor();
          assert.equal(deletes, i);
        }
        prefsFail = true;
        await p.goto(base + '/weekly/me');
        await p.getByRole('alert').waitFor();
        prefsFail = false;
        await press(btn(/^重试$/));
        await p
          .getByText(/共 3 次点赞/)
          .first()
          .waitFor();
        await shot('prefs-restored', true);
        const label = p.locator('[data-ai-label="notice"]');
        assert.equal(await label.count(), 1);
        assert.equal(await label.evaluate((el) => getComputedStyle(el).position), 'static');
        await press(btn('管理周报偏好'));
        await p.locator('#weekly:focus').waitFor();
        await btn(/^清空周报风格偏好$/).waitFor();
        assert.equal(await label.count(), 1);
        assert.equal(await label.evaluate((el) => getComputedStyle(el).position), 'static');
        await shot('manage', true);
        assert.equal(deletes, 3);
        console.log(
          width,
          'PASS settings 503, invalid payload, refused DELETE, incomplete confirmation, successful retry, trend recovery',
        );
        await p.route('**/api/config', (r) =>
          r.fulfill({ json: { profile: 'local', llm: { keyMode: 'server', serverKeyConfigured: true } } }),
        );
        let generation = 0,
          likes = 0;
        await p.route('**/api/weekly/generate', (r) =>
          r.fulfill({
            json: {
              results:
                ++generation === 1
                  ? [{ style: 'missing' }]
                  : [
                      {
                        style: 'direct',
                        text: '下雨，晚班照常。',
                        label: '直球版',
                        emoji: '🎟️',
                        description: '简介',
                        error: false,
                      },
                    ],
            },
          }),
        );
        await p.route('**/api/weekly/like', (r) =>
          r.fulfill(++likes === 1 ? { status: 429, json: { error: 'simulated' } } : { json: prefs }),
        );
        await p.goto(base + '/weekly');
        await p.locator('textarea').first().fill('下雨，晚班车照常发车。');
        await press(btn('生成四个版本'));
        await p.getByText(/未能读取生成结果/).waitFor();
        await press(btn('生成四个版本'));
        const like = p.locator('button[title*="给这种风格"]').first();
        await press(like);
        await p.getByText(/未确认点赞结果/).waitFor();
        await press(like);
        await p.getByText(/❤ \+1/).waitFor();
        assert.equal(likes, 2);
        await p.unroute('**/api/config');
        console.log(width, 'PASS malformed weekly response, 429, manual retry');
        const api = base + '/api/company-pack',
          person = 'team-' + Date.now();
        const data = {
          name: '晚班片场',
          npcs: Array.from('青桃岚云牧松').map((n) => ({ name: '小' + n, avatar: '🦊' })),
        };
        const res = await ctx.request.post(api, { headers: { 'X-User-Id': person }, data });
        assert.equal(res.status(), 200);
        const { pack } = await res.json();
        let failLink = true,
          release;
        const barrier = new Promise((r) => {
          release = r;
        });
        await p.route('**/api/company-pack/mine', async (r) => {
          await barrier;
          return r.fulfill({ status: 503, json: {} });
        });
        await p.route('**/api/company-pack/' + pack.packId, (r) =>
          failLink ? r.fulfill({ status: 503, json: {} }) : r.continue(),
        );
        await p.goto(base + '/?pack=' + pack.packId);
        await btn('重试分享名单').waitFor();
        assert(await btn('用预设台词开局').isDisabled());
        failLink = false;
        await press(btn('重试分享名单'));
        await btn(/晚班片场/).waitFor();
        release();
        await btn('重试加载我的主题包').waitFor();
        assert.equal(await btn(/晚班片场/).getAttribute('aria-pressed'), 'true');
        assert.equal(await btn(/^6$/).getAttribute('aria-pressed'), 'true');
        await shot('share');
        await press(btn('用预设台词开局'));
        await p.waitForURL(/\/classic\//);
        // Navigation can complete before the first socket snapshot. Unlike tap,
        // keyboard press will not wait for a disabled button to become enabled.
        await p.locator('.oz-roster-open:enabled').waitFor();
        await press(btn(/^查看在职名单，6 人在职，共 6 人/));
        await p.locator('.oz-rollcall li').first().waitFor();
        const text = await p.locator('.oz-rollcall').innerText();
        for (const n of data.npcs) assert(text.includes(n.name), n.name);
        assert.equal(sent.find((x) => x[0] === 'game:create')?.[1]?.companyPackId, pack.packId);
        console.log(width, 'PASS link retry, delayed personal list failure, six original names on board');
        await p.goto(base + '/immersive/new');
        await p.waitForURL(/\/immersive\/(?!new)[a-zA-Z0-9_-]+$/);
        const id = p.url().split('/').pop();
        const count = (k) => sent.filter((m) => m[0] === k && m[1] === id).length;
        const created = () =>
          sent.filter((m) => m[0] === 'game:create' && m[1].mode === 'immersive').length;
        const wait = async (check) => {
          for (let i = 0; i < 150 && !check(); i++) await p.waitForTimeout(150);
          assert(check(), String(check));
        };
        await wait(() =>
          received.some((x) => x[0] === 'game:state' && x[1].id === id && x[1].players.length),
        );
        await p.reload();
        await wait(() => count('game:join') === 1);
        await p.getByText(/正在返回原来的房间/).waitFor({ state: 'hidden' });
        assert.equal(created(), 1);
        assert.equal(count('game:start'), 1);
        await p.waitForTimeout(800);
        await shot('rejoined');
        await p.goto(base + '/immersive/expired-room');
        await btn('重试连接').waitFor();
        await press(btn('重试连接'));
        await wait(() => sent.filter((m) => m[0] === 'game:join' && m[1] === 'expired-room').length === 2);
        await btn('重试连接').waitFor();
        await shot('expired');
        await press(btn('回到大厅'));
        await p.waitForURL(base + '/');
        assert.equal(created(), 1);
        console.log(width, 'PASS immersive 1 create, 1 start, refresh join, expired retry and exit');
        assert.deepEqual(errors, []);
      } catch (e) {
        console.error(width, errors, sent.map((x) => x[0]).slice(-10));
        await p.screenshot({ path: path.join(out, engine + '-failed.png') }).catch(() => {});
        throw e;
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
