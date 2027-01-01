// Usage: OUT=/tmp/d7 node scripts/check-visual.cjs PATH_TO_OFFLINE_HTML
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const wk = process.env.OZ_BROWSER === 'webkit',
  browser = wk ? 'webkit' : 'chrome',
  out = process.env.OUT,
  source = path.resolve(process.argv[2]);
assert(out);
fs.mkdirSync(out, { recursive: true });
async function check(b, w, h) {
  const ctx = await b.newContext({
    viewport: { width: w, height: h },
    hasTouch: w < 1000,
    reducedMotion: 'reduce',
    offline: !wk,
  });
  const p = await ctx.newPage(),
    errors = [];
  // WebKit offline emulation also blocks file: navigation. Keep the file local and deny all HTTP.
  await ctx.route(/^https?:/, (r) => {
    errors.push('network');
    return r.abort();
  });
  p.setDefaultTimeout(5000);
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('network');
  });
  const go = async (f) => {
    await p.goto(pathToFileURL(f).href);
    await p.waitForSelector('[data-act=intro]');
  };
  const find = (id) => p.locator('[data-act=' + id + ']').first();
  async function act(id) {
    if (w < 1000) await find(id).tap();
    else await find(id).click();
  }
  async function verify(label) {
    const m = await p.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return [
        document.documentElement.scrollWidth - innerWidth,
        ...['width', 'height'].map((k) => Math.min(...buttons.map((b) => b.getBoundingClientRect()[k]))),
        buttons.every((el) => getComputedStyle(el).transitionDuration === '0s'),
      ];
    });
    assert(m[0] <= 0 && m[1] >= 44 && m[2] >= 44 && m[3], label + ' ' + m.join('/'));
  }
  const snap = async (name) => {
    await verify(name);
    await p.screenshot({
      path: path.join(out, browser + '-' + name + w + '.jpg'),
      fullPage: true,
      quality: 89,
    });
  };
  const keys = async (id) => {
    for (let i = 0; i < 28; i++) {
      if (await find(id).evaluate((el) => el === document.activeElement)) {
        const t = await find(id).evaluate((el) => getComputedStyle(el).outlineWidth);
        assert.equal(t, '3px', id);
        await p.keyboard.press('Enter');
        return;
      }
      await p.keyboard.press(wk ? 'Alt+Tab' : 'Tab');
    }
    throw Error('keyboard missed ' + id);
  };
  const press = w === 1360 ? keys : act;
  try {
    await go(source);
    assert.match(
      await p.locator('.home').evaluate((el) => getComputedStyle(el).backgroundImage.slice(0, 350)),
      /data:image\/webp/,
    );
    await snap('home');
    await press('gallery');
    for (const [i, name] of [
      [0, 'paper'],
      [1, 'film'],
    ]) {
      await act('look' + i);
      for (const [j, t] of [
        [0, 'speaker'],
        [1, 'profile'],
      ]) {
        await act('page' + j);
        assert.equal(await find('look' + i).getAttribute('aria-pressed'), 'true');
        assert.equal(
          await p.locator('.sheet .hero img').evaluate((el) => el.complete && el.naturalWidth > 0),
          true,
        );
        await snap(name + '-' + t);
      }
    }
    await act('home');
    await press('intro');
    await press('start');
    await p.waitForSelector('.speaker');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('pre').count(), 0);
    await go(source);
    await press('intro');
    await press('start');
    if (w === 375) {
      await p.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await act('pick1');
      assert(await p.locator('.speaker').isVisible());
      await p.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
    }
    const first = await p.locator('.sheet').getAttribute('class');
    for (const round of [0, 1]) {
      if (round) {
        await press('again');
        assert.notEqual(await p.locator('.sheet').getAttribute('class'), first);
      }
      await p.waitForSelector('.speaker');
      await verify('task');
      const top = await p
        .locator('.choices')
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom));
      assert(top <= h, 'first choices below fold ' + top + '/' + h);
      const speaker = await p.locator('.choices button').allInnerTexts();
      const idx = speaker.indexOf('周屿');
      assert(idx !== -1);
      await press('pick' + (round ? idx : (idx + 1) % 3));
      await press('recognize');
      await p.waitForSelector('.recognition');
      assert(!(await p.locator('main').innerText()).includes('周屿'));
      const bottom = await p
        .locator('.choices')
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom));
      assert(bottom <= h, 'recognition below fold ' + bottom + '/' + h);
      await snap('identify');
      const target = await p.evaluate(() =>
        Array.from(document.querySelectorAll('.choices img')).findIndex(
          (el) => el.src === JSON.parse(document.getElementById('portraits').textContent)[0],
        ),
      );
      assert(target >= 0);
      await press('pick' + target);
      await verify('ratings');
      await press('save');
      assert.match(await p.locator('[role=status]').innerText(), /清晰度/);
      await press('rate5');
      await press('share1');
      await press('save');
    }
    await verify('compare');
    await press('prefer2');
    await press('finish');
    assert.match(await p.locator('[role=status]').innerText(), /原因/);
    await press('why0');
    await press('finish');
    const data = JSON.parse(await p.locator('pre').textContent());
    assert.equal(data.interrupted, w === 375);
    assert.equal(data.mode, 'automation');
    assert.equal(data.preferred, 'tie');
    assert.deepEqual(
      data.rounds.map((r) => r.picks.map((t) => t.correct)),
      [
        [false, true],
        [true, true],
      ],
    );
    assert(data.rounds.every((r) => r.clarity === 6 && r.picks.every((x) => x.ms > 0)));
    await p.evaluate(() => {
      const saved = URL.createObjectURL;
      URL.createObjectURL = () => {
        URL.createObjectURL = saved;
        throw Error('denied');
      };
    });
    await press('export');
    assert(await p.locator('pre').isVisible());
    const [dl] = await Promise.all([p.waitForEvent('download'), act('export')]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(), 'utf8')), data);
    await act('home');
    assert.equal(await p.locator('pre').count(), 0);
    if (w === 375) {
      const bad = path.join(out, browser + '-missing.html');
      fs.writeFileSync(
        bad,
        fs.readFileSync(source, 'utf8').replace(/data:image\/jpeg;base64,[a-zA-Z0-9+/=]+/, ''),
      );
      await go(bad);
      await act('intro');
      await act('retry');
      assert(await find('retry').isVisible());
      await act('gallery');
      assert.match(await p.locator('.notice').innerText(), /缺失/);
      await snap('missing');
      await go(source);
      await act('intro');
      assert(await find('start').isVisible());
    }
    if (w === 1360) {
      await act('gallery');
      if (!wk) {
        await p.emulateMedia({ media: 'print' });
        assert.equal(await p.locator('button:visible').count(), 0);
        assert(await p.locator('.sheet').isVisible());
        await p.pdf({ path: path.join(out, 'sheet.pdf'), format: 'A4', printBackground: true });
        await p.emulateMedia({ media: 'screen' });
      }
      await p.evaluate(() => (document.body.style.zoom = '200%'));
      await verify('zoom');
      await snap('zoom');
      await p.evaluate(() => document.body.style.removeProperty('zoom'));
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      browser,
      w,
      h,
      'four views, first-choice accuracy, visibility, escape, validation, denied and saved export, offline',
      w === 1360 ? 'keyboard 3px' : 'touch',
    );
  } finally {
    await ctx.close();
  }
}
(async () => {
  const b = wk ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
  try {
    for (const [w, h] of [
      [320, 640],
      [375, 790],
      [390, 844],
      [768, 390],
      [1360, 860],
    ])
      await check(b, w, h);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
