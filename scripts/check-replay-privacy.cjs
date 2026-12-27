/** Use only with a disposable replay store and loopback hosted server.
 *  OUT=$(mktemp -d); export OUT
 *  node scripts/check-replay-privacy.cjs prepare
 *  Start with DEPLOY_PROFILE=hosted FURBALL_DATA_DIR="$OUT/data" and serve the built client.
 *  PORT=... node scripts/check-replay-privacy.cjs
 */
const { chromium, webkit } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const out = process.env.OUT;
assert(out && path.isAbsolute(out));
const before = process.argv[2] === 'before';
const base = 'http://127.0.0.1:' + Number(process.env.PORT);
const browserName = process.env.OZ_BROWSER === 'webkit' ? 'webkit' : 'chrome';
const id = 'replay-privacy-demo';
const players = ['小许', '周屿', '林可', '老赵'].map((name, i) => ({
  id: 'p' + i,
  name,
  team: i === 2 ? 'dog' : 'cat',
  isAlive: i !== 2,
  role: i === 2 ? 'killer_dog' : 'villager_cat',
}));
const event = (round, type, description) => ({
  round,
  type,
  description,
  timestamp: round,
  phase: 'discussion',
});
const row = (index, text, byHuman, round = 1) => ({
  round,
  text,
  byHuman,
  playerId: 'p' + index,
  playerName: players[index].name,
});
const demo = {
  gameId: id,
  endedAt: 1,
  winner: 'cat_win',
  rounds: 2,
  players,
  timeline: [
    event(1, 'vote_skip', '本轮平票，全员留任。'),
    event(1, 'human_speech', '场边测试句'),
    event(2, 'vote_out', '老赵的时间线对不上，林可出局。'),
  ],
  speeches: [
    row(0, '我离开茶水间时，周屿还在等咖啡。', false),
    row(1, '提交后离开的测试句', true),
    row(2, '旧档未标记的测试句'),
    row(3, '我把时间记反了。', false, 2),
  ],
};
if (process.argv[2] === 'prepare') {
  const dir = path.join(out, 'data');
  fs.mkdirSync(dir, { recursive: true });
  const records = [
    demo,
    { ...demo, gameId: 'replay-empty', timeline: [], speeches: [] },
    {
      ...demo,
      gameId: 'replay-long',
      speeches: [{ ...row(0, '很长的一句'.repeat(65), false), playerName: '财务部同事'.repeat(6) }],
    },
    { ...demo, gameId: 'replay-old', speeches: [row(0, '旧档未标记的测试句')] },
  ];
  fs.writeFileSync(
    path.join(dir, 'replays.json'),
    JSON.stringify({
      byId: Object.fromEntries(records.map((r) => [r.gameId, r])),
      order: records.map((r) => r.gameId),
    }),
    { flag: 'wx' },
  );
  process.exit(0);
}
async function check(browser, width, height) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    locale: 'zh-CN',
    reducedMotion: width === 1360 ? 'no-preference' : 'reduce',
  });
  const page = await ctx.newPage(),
    errors = [];
  page.setDefaultTimeout(6500);
  const snap = async (label) =>
    page.screenshot({ path: path.join(out, browserName + '-' + label + width + '.jpg'), quality: 90 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
  try {
    const url = base + '/result/' + id;
    const data = await page.request.get(base + '/api/replay/' + id);
    const body = await data.text();
    assert(data.ok() && body.includes('周屿还在等咖啡'));
    assert(!body.includes('场边测试句') && !body.includes('提交后离开'));
    assert.equal(body.includes('旧档未标记'), before);
    await page.goto(url);
    const lines = page.locator('[data-replay-speech]');
    await lines.first().waitFor();
    await page.waitForTimeout(900);
    await page.evaluate(() =>
      document
        .querySelector('[data-replay-speech]')
        .closest('section,div.mb-8')
        .scrollIntoView({ block: 'start' }),
    );
    await snap('read');
    if (!before) {
      assert.equal(
        await page.locator('[data-ai-label=notice]').evaluate((n) => getComputedStyle(n).position),
        'static',
      );
      assert(
        !(await page.locator('.oz-report button').evaluateAll((buttons) =>
          buttons.some((b) => {
            const r = b.getBoundingClientRect(),
              a = document.querySelector('[data-ai-label=notice]').getBoundingClientRect();
            return r.right > a.left && a.right > r.left && r.bottom > a.top && a.bottom > r.top;
          }),
        )),
      );
    }
    console.log(
      'view',
      width,
      'legacy text delivered',
      body.includes('旧档未标记'),
      'line font',
      await lines.first().evaluate((e) => getComputedStyle(e).fontSize),
    );
    if (before) return;
    assert.match(data.headers()['cache-control'], /no-store/);
    const measure = async () => {
      const checks = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('.oz-report button,.oz-lost button')).filter(
          (x) => x.getBoundingClientRect().width > 0,
        );
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          small: buttons
            .filter((b) => Math.min(b.offsetWidth, b.offsetHeight) < 44)
            .map((b) => b.textContent),
          clipped: [...document.querySelectorAll('.oz-recap *')].some(
            (el) => el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0,
          ),
        };
      });
      assert.deepEqual(checks, { overflow: 0, small: [], clipped: false });
    };
    assert.equal(await lines.count(), 4);
    assert.equal(await lines.filter({ hasText: '原文已隐藏' }).count(), 2);
    assert.equal(await lines.filter({ hasText: '来源未记录' }).count(), 1);
    assert.equal(await page.getByText(/旧档未标记的测试句/).count(), 0);
    assert.equal(
      await lines
        .first()
        .locator('p')
        .evaluate((e) => getComputedStyle(e).fontSize),
      '16px',
    );
    await measure();
    await page.evaluate(() => {
      let deny = true;
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value) => {
            if (deny) {
              deny = false;
              throw new Error('denied');
            }
            window.lastCopy = value;
          },
        },
      });
    });
    const copy = page.locator('.oz-log-copy button');
    await copy.focus();
    await copy.press('Enter');
    await page.getByText(/可手动复制地址栏链接/).waitFor();
    await copy.press('Space');
    await page.getByText('回放链接已复制').waitFor();
    assert.equal(await page.evaluate(() => window.lastCopy), url);
    for (const variant of ['long', 'old', 'empty']) {
      await page.goto(base + '/result/replay-' + variant);
      await page.locator('.oz-recap').waitFor();
      await measure();
      if (variant === 'old') assert.equal(await page.locator('.oz-recap [data-ai-label]').count(), 0);
      if (variant === 'empty') await page.getByText(/只记录了结局/).waitFor();
    }
    let attempts = 0;
    await page.route(base + '/api/replay/' + id, async (r) => {
      attempts++;
      if (attempts === 1) return r.fulfill({ status: 503, body: '' });
      if (attempts === 2) return r.fulfill({ json: { ...demo, speeches: [null] } });
      if (attempts === 3) return r.fulfill({ status: 404, body: '' });
      await new Promise((resolve) => setTimeout(resolve, 300));
      return r.continue();
    });
    await page.goto(url);
    for (const error of ['暂时无法读取回放', '暂时无法读取回放', '找不到这场回放']) {
      const retry = page.getByRole('button', { name: '重试' });
      await page.getByText(error, { exact: true }).waitFor();
      await measure();
      if (attempts > 1)
        assert(await page.locator('.oz-lost h1').evaluate((e) => e === document.activeElement));
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
      console.log(
        'keyboard',
        browserName,
        await retry.evaluate((e) => [
          document.activeElement?.tagName,
          e === document.activeElement,
          getComputedStyle(e).outlineWidth,
        ]),
      );
      assert(
        await retry.evaluate(
          (e) => e === document.activeElement && getComputedStyle(e).outlineWidth === '3px',
        ),
      );
      if (attempts === 3) await snap('missing');
      await page.keyboard.press('Enter');
    }
    await page.getByText(/正在读取回放/).waitFor();
    await lines.first().waitFor();
    assert.equal(attempts, 4);
    assert(await page.locator('.oz-report h1').evaluate((e) => e === document.activeElement));
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      width,
      height,
      'redaction, labels, copy denied/retry, empty, long, 503, malformed, missing, keyboard, recovery',
    );
  } catch (err) {
    await snap('error');
    throw err;
  } finally {
    await ctx.close();
  }
}
(async () => {
  const b = browserName === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
  try {
    for (const [w, h] of [
      [375, 790],
      [1360, 860],
      [320, 640],
      [768, 390],
    ])
      await check(b, w, h);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
