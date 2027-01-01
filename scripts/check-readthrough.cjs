// Start a keyless, disposable single-port build on loopback before running this test.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const { OUT, PORT } = process.env;
const base = 'http://127.0.0.1:' + PORT;
const engine = process.env.OZ_BROWSER || 'chrome';
const old = process.argv[2] === 'before';
async function run(browser, w, h) {
  const p = await browser.newPage({
    viewport: { width: w, height: h },
    locale: 'zh-CN',
    hasTouch: w < 1000,
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(6000);
  let errors = [],
    calls = [],
    disconnected = false,
    offlineFetch = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => {
    const url = r.request().url();
    if (!url.startsWith(base + '/')) return r.abort();
    if (disconnected) {
      if (r.request().resourceType() === 'script') offlineFetch.push('script');
      return r.abort();
    }
    if (/talkshow\/(tts|generate)|audio\/synth|api\/story/.test(url)) {
      calls.push('provider');
      return r.abort();
    }
    if (url.includes('/api/talkshow/list')) return r.fulfill({ status: 503, json: {} });
    return r.continue();
  });
  const shot = async (name) => {
    await p.screenshot({ path: OUT + '/' + engine + '-' + name + w + '.jpg', quality: 86 });
  };
  try {
    await p.goto(base + '/talkshow');
    await p.getByText('段子库一时打不开').first().waitFor();
    await p.waitForTimeout(380);
    await shot('list');
    if (old) {
      console.log(w, '503 local readthrough controls', await p.locator('.oz-read-card').count());
      return;
    }
    const button = (name) => p.getByRole('button', { name, exact: true });
    const tap = async (el) => (w < 1000 ? el.tap() : el.click());
    const expectTitle = async (name) => p.getByRole('heading', { name, exact: true }).waitFor();
    const ticket = p.locator('.oz-read-card');
    const safe = async () => {
      const stats = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...Array.from(
          document.querySelectorAll(
            '.oz-reading button,.oz-reading summary,.oz-read-card,.oz-reading a',
          ),
        )
          .filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44)
          .map((b) => b.innerText),
      ]);
      assert.deepEqual(stats, [0]);
    };
    await safe();
    await p
      .getByText(/段子库暂不可用/)
      .first()
      .waitFor();
    await ticket.waitFor();
    disconnected = true;
    await tap(ticket);
    const title = '替我开会的 AI，先学会了下班';
    await expectTitle(title);
    await safe();
    assert.equal(await p.locator('.oz-reading button').first().innerText(), '返回段子库');
    assert.equal(await p.evaluate(() => location.search), '');
    assert.deepEqual(await p.evaluate(() => history.state.usr), {
      actorId: 'zhou-yu',
      publicEpisodeId: 'meeting-light',
      source: 'library',
    });
    await shot('open');
    const line = p.locator('.oz-reading .line');
    const size = await line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    if (w === 1360) {
      await p.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
      const f = await p.evaluate(() => [
        document.activeElement.innerText,
        getComputedStyle(document.activeElement).outlineWidth,
      ]);
      console.log('focus', f);
      assert.equal(f[1], '3px');
    }
    await tap(button('放大正文'));
    await p.locator('.oz-reading .line.large').waitFor();

    await p.waitForFunction(
      (s) => parseFloat(getComputedStyle(document.querySelector('.oz-reading .line p')).fontSize) > s,
      size,
    );
    const grown = await line.evaluate((el) => parseFloat(getComputedStyle(el.firstChild).fontSize));
    console.log('font', w, size, grown);
    assert(grown > size);
    await shot('large');
    await p.keyboard.press('ArrowRight');
    await p.getByText(/声控/).waitFor();
    assert.match(await line.innerText(), /声控/);
    await p.keyboard.press('ArrowLeft');
    await p.getByText(/六点/).waitFor();
    assert.match(await line.innerText(), /六点/);
    await tap(button('标准字号'));
    await p.locator('.oz-reading .line.large').waitFor({ state: 'detached' });
    await tap(p.locator('summary'));
    await p.locator('details[open]').waitFor();
    assert.match(await p.locator('details p').innerText(), /旧车票/);
    await safe();
    for (let i = 1; i <= 11; i++) {
      await p
        .locator('.beats .read')
        .nth(i - 1)
        .waitFor();
      assert.equal(await p.locator('.beats .read').count(), i);
      if (i === 11) await shot('last');
      if (w === 1360) await p.keyboard.press('ArrowRight');
      else await tap(button(i === 11 ? '读完了' : '下一段'));
    }
    await button('下一篇').waitFor();
    assert.match(await line.innerText(), /两分钟/);
    await shot('end');
    await tap(button('下一篇'));
    await expectTitle('谁签走了那两分钟？');
    assert.match(await p.locator('.reading-paper').innerText(), /梁策/);
    assert.equal(await p.locator('details').evaluate((el) => el.open), false);
    await safe();
    await tap(p.locator('nav button').filter({ hasText: '旧段拼盘' }));
    await expectTitle('对齐、庆功和替我开会的 AI');
    await safe();
    for (let j = 0; j < 5; j++) {
      await tap(button(j === 4 ? '读完了' : '下一段'));
      await safe();
    }
    await tap(button('再读一次'));
    await button('下一段').waitFor();
    assert.match(await line.innerText(), /对齐/);
    assert.deepEqual(offlineFetch, []);
    disconnected = false;
    await p.keyboard.press('Escape');
    await ticket.waitFor();
    await p.goto(base + '/talkshow/read');
    await expectTitle(title);
    await p.goto(base + '/talkshow/read?saveId=NOT_FOR_PUBLIC');
    await expectTitle('这份台本无法打开');
    await shot('invalid');
    assert(!(await p.locator('body').innerText()).includes('NOT_FOR_PUBLIC'));
    await tap(button('打开周屿的台本'));
    await expectTitle(title);
    assert.equal(await p.evaluate(() => location.search), '');
    await p.goto(base + '/');
    await p.locator('.oz-modes').waitFor();
    assert.equal(await ticket.count(), 0);
    const modes = await p
      .locator('[data-mode-enter]')
      .evaluateAll((a) => a.map((b) => b.dataset.modeEnter));
    await p.goto(base + '/?preview=readthrough');
    await ticket.waitFor();
    assert.deepEqual(
      await p.locator('[data-mode-enter]').evaluateAll((a) => a.map((b) => b.dataset.modeEnter)),
      modes,
    );
    await shot('preview');
    await tap(ticket);
    await expectTitle(title);
    await tap(button('返回大厅'));
    await p.waitForURL(base + '/');
    if (w === 375) {
      await p.route('**/api/talkshow/list*', (r) => r.fulfill({ status: 200, json: { scripts: [] } }));
      await p.goto(base + '/talkshow');
      await p
        .getByText(/暂时还没有节目/)
        .first()
        .waitFor();
      await ticket.waitFor();
      await shot('empty');
      await tap(ticket);
      await expectTitle(title);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(calls, []);
    console.log(
      'PASS',
      engine,
      w,
      h,
      '503, whitelist, 11 beats, 3 texts, type, keys, exit, malformed link, home order, model-free, offline after entry',
    );
  } catch (e) {
    await shot('fail');
    console.log((await p.locator('body').innerText()).slice(0, 210), errors);
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = engine === 'chrome' ? await chromium.launch({ channel: 'chrome' }) : await webkit.launch();
  try {
    for (const [w, h] of [
      [375, 790],
      [1360, 860],
      [320, 640],
      [768, 390],
    ])
      await run(b, w, h);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
