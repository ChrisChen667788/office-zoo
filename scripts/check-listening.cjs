// OUT=/tmp/check node scripts/check-listening.cjs listen.html
// Diagnostic PCM only. Real browser playback for retry, mark, pause & stop.
// Synthetic time ranges exercise the rest of the UI; never a listener study.
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const wk = process.env.OZ_BROWSER === 'webkit',
  browser = wk ? 'webkit' : 'chrome';
const out = process.env.OUT,
  source = pathToFileURL(path.resolve(process.argv[2])).href;
assert(out);
fs.mkdirSync(out, { recursive: true });
async function run(b, width, height) {
  const ctx = await b.newContext({
    viewport: { width, height },
    hasTouch: width < 1000,
    reducedMotion: 'reduce',
    offline: !wk,
  });
  const p = await ctx.newPage(),
    errors = [];
  await ctx.route(/^https?:/, (r) => {
    errors.push('network');
    return r.abort();
  });
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('remote');
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  const id = (n) => p.locator('#' + n);
  const act = (n) => (width < 1000 ? id(n).tap() : id(n).click());
  const keys = async (n) => {
    for (let i = 0; i < 16; i++) {
      if (await id(n).evaluate((e) => document.activeElement === e)) {
        assert.equal(await id(n).evaluate((e) => getComputedStyle(e).outlineWidth), '3px');
        await p.keyboard.press('Enter');
        return;
      }
      await p.keyboard.press(wk ? 'Alt+Tab' : 'Tab');
    }
    throw Error('keyboard missed ' + n);
  };
  const press = width === 1360 ? keys : act;
  const stats = { minTarget: 999, maxOverflow: 0 };
  const snap = async (label) => {
    const { min, overflow, moving } = await p.evaluate(() => {
      const items = Array.from(document.querySelectorAll('button,select,label.slot,.confirm,summary'));
      return {
        min: Math.min(...items.flatMap((e) => [e.offsetWidth, e.offsetHeight])),
        overflow: document.documentElement.scrollWidth - innerWidth,
        moving: items.some((e) => getComputedStyle(e).transitionDuration !== '0s'),
      };
    });
    stats.minTarget = Math.min(stats.minTarget, min);
    stats.maxOverflow = Math.max(stats.maxOverflow, overflow);
    await p.screenshot({
      path: path.join(out, browser + '-' + label + width + '.jpg'),
      fullPage: true,
      quality: 89,
    });
    assert(overflow <= 0 && min >= 44 && !moving, label + ' ' + [overflow, min, moving]);
  };
  const supply = (field, seed = 1, length = 180) =>
    p.evaluate(
      ({ field, seed, length }) => {
        const input = document.getElementById(field);
        const buf = new ArrayBuffer(44 + length * 8000 * 2),
          view = new DataView(buf);
        const ascii = (i, s) => {
          for (let j = 0; j < s.length; j++) view.setUint8(i + j, s.charCodeAt(j));
        };
        ascii(0, 'RIFF');
        view.setUint32(4, buf.byteLength - 8, true);
        ascii(8, 'WAVEfmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, 8000, true);
        view.setUint32(28, 16000, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        ascii(36, 'data');
        view.setUint32(40, buf.byteLength - 44, true);
        // Tiny deterministic noise bursts with no music or human voice.
        for (let i = 0; i < length * 8000; i += 800)
          for (let j = 0; j < 40; j++)
            view.setInt16(44 + (i + j) * 2, ((seed * (j + 1) * 127) % 223) - 111, true);
        const files = new DataTransfer();
        files.items.add(new File([buf], 'secret-source-' + field + '.wav', { type: 'audio/wav' }));
        input.files = files.files;
        input.dispatchEvent(new Event('change'));
      },
      { field, seed, length },
    );
  const finishFixture = async (gap) =>
    p.evaluate((gap) => {
      const a = document.querySelector('audio');
      Object.defineProperty(a, 'played', {
        value: { length: 1, start: () => (gap ? 165 : 0), end: () => 180 },
      });
      a.dispatchEvent(new Event('ended'));
    }, gap);
  const report = async () => JSON.parse(await id('report').textContent());
  const ready = async (length = 180) => {
    await supply('set', 1, length);
    await supply('mix', 2, length);
    await id('slot').selectOption('2');
    await act('ready');
    await press('begin');
    await id('play').waitFor();
  };
  try {
    await p.goto(source);
    await id('begin').waitFor();
    if (process.env.OZ_REAL_PAIR === '1') {
      await ready(171);
      for (const recall of ['said', 'none']) {
        await press('play');
        await p.waitForFunction(() => document.querySelector('audio').currentTime > 3);
        await p.waitForFunction(() => document.querySelector('#said') !== null, null, {
          timeout: 194000,
        });
        await press(recall);
      }
      await press('second');
      const x = await report();
      assert(x.takes.every((t) => t.coverage90 && t.playedMs >= 0.99 * 171000 && t.atEnd));
      assert.equal(x.mode, 'automation');
      assert.equal(x.preference, 'set');
      assert.deepEqual(errors, []);
      console.log(
        JSON.stringify({
          browser,
          width,
          mode: x.mode,
          realMs: x.takes.map((t) => t.playedMs),
          end: x.takes.map((t) => t.atEnd),
          errors,
        }),
      );
      return;
    }
    await snap('setup');
    await press('begin');
    assert.match(await id('notice').innerText(), /选择/);
    await supply('set');
    await supply('mix');
    await act('begin');
    assert.match(await id('notice').innerText(), /勾选/);
    await act('ready');
    await act('begin');
    await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('相同'));
    await snap('same');
    await supply('mix', 3, 179);
    await act('begin');
    await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('不一致'));
    await supply('mix', 2);
    await press('begin');
    await id('play').waitFor();
    assert.doesNotMatch(await p.locator('body').innerText(), /新整场|拼盘|secret-source/);
    await act('flag');
    assert.match(await id('notice').innerText(), /播放后/);
    await p.evaluate(() => {
      const a = document.querySelector('audio');
      a.play = () => {
        delete a.play;
        return Promise.reject(new DOMException('test', 'NotAllowedError'));
      };
    });
    await press('play');
    await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('权限'));
    await snap('denied');
    await press('play');
    await p.waitForFunction(() => document.querySelector('audio').currentTime > 1.05);
    await press('flag');
    await press('flag');
    await press('flag');
    await press('play');
    const elapsed = await p.locator('audio').evaluate((a) => (a.paused ? a.currentTime : 0));
    assert(elapsed > 1);
    await snap('paused');
    await press('play');
    await p.waitForFunction(
      (initial) => document.querySelector('audio').currentTime > initial + 0.25,
      elapsed,
    );
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    assert(await p.locator('audio').evaluate((a) => a.paused));
    await press('play');
    await p.waitForFunction(
      (initial) => document.querySelector('audio').currentTime > initial + 0.5,
      elapsed,
    );
    await p.evaluate(() => document.querySelector('audio').dispatchEvent(new Event('error')));
    assert.match(await id('play').innerText(), /重新加载/);
    await press('play');
    await p.waitForFunction(
      (initial) => document.querySelector('audio').currentTime > initial + 0.9,
      elapsed,
    );
    await press('stop');
    const sample = await report();
    assert.equal(sample.state, 'interrupted');
    assert.equal(sample.preference, null);
    assert.equal(sample.mode, 'automation');
    const t = sample.takes[0];
    assert(
      t.playedMs > 900 && t.exitWishMs >= 1000 && t.backgrounds === 1 && t.errors === 2,
      JSON.stringify(t),
    );
    assert.equal(await p.locator('audio').count(), 0);
    await snap('interrupted');
    await press('reset');
    await ready();
    await finishFixture(true);
    assert.match(await id('notice').innerText(), /九成/);
    assert.equal(await id('first').count(), 0);
    await press('play');
    await p.waitForFunction(() => document.querySelector('audio').currentTime > 0.05);
    await finishFixture(false);
    await snap('recall');
    await press('none');
    assert.match(await p.locator('h1').innerText(), /第二场/);
    assert.equal(await id('first').count(), 0);
    await finishFixture(false);
    await press('said');
    await snap('choice');
    await press('first');
    const data = await report();
    assert.equal(data.preference, 'mix');
    assert.equal(data.mode, 'automation');
    assert.deepEqual(
      data.takes.map((t) => t.recall),
      ['none', 'said'],
    );
    assert.doesNotMatch(JSON.stringify(data), /secret-source|\.wav/);
    await p.evaluate(() => {
      const old = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        HTMLAnchorElement.prototype.click = old;
        throw Error('synthetic');
      };
    });
    await press('save');
    assert.match(await id('notice').innerText(), /无法下载/);
    await snap('copy');
    const [download] = await Promise.all([p.waitForEvent('download'), press('save')]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(), 'utf8')), data);
    await press('reset');
    assert.equal(await id('report').count(), 0);
    await ready();
    await press('play');
    await p.keyboard.press('Escape');
    assert.equal((await report()).state, 'interrupted');
    await press('reset');
    await ready();
    await press('play');
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await p.locator('audio').count(), 0);
    assert.equal(await id('set').evaluate((e) => e.files.length), 0);
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        browser,
        width,
        height,
        ...stats,
        realPlayback: t,
        simulatedNavigation: true,
        network: 0,
        errors,
      }),
    );
  } catch (error) {
    console.error(width, errors, await p.locator('body').innerText());
    throw error;
  } finally {
    await ctx.close();
  }
}
(async () => {
  const b = await (wk ? webkit.launch() : chromium.launch({ channel: 'chrome' }));
  try {
    for (const [w, h] of process.env.OZ_REAL_PAIR === '1'
      ? [[1360, 860]]
      : [
          [375, 812],
          [1360, 860],
          [320, 650],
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
