// Node 22: node --import tsx scripts/check-stage-track.cjs
// Only ephemeral loopback approvals — never write decisions to a deployment directory.
const { chromium, webkit } = require('playwright'),
  fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { serve } = require('@hono/node-server');
const { Hono } = require('hono');
const { stageManifest, pendingReview } = require('../packages/server/src/review/stageApproval.ts');
const { stageTrack } = require('../packages/server/src/routes/stageTrack.ts');
const dir = path.resolve(process.env.OZ_DIST || 'packages/client/dist'),
  out = process.env.OUT;
assert(out);
fs.mkdirSync(out, { recursive: true });
process.env.DEPLOY_PROFILE = 'local';
process.env.OZ_STAGE_REVIEW = '1';
const data = stageManifest(),
  before = process.env.OZ_BASELINE === '1';
let form, files;
function reset() {
  form = pendingReview(data);
  files = 0;
  for (const item of form.items)
    for (const row of item.reviews)
      Object.assign(row, {
        decision: 'approved',
        at: new Date(Date.now() - 10000).toISOString(),
        expires: new Date(Date.now() + 900000).toISOString(),
        reviewer: 'synthetic-' + row.role,
      });
}
function deny(item, flag = true) {
  form.items.find((x) => x.item === item).reviews[0].decision = flag ? 'revoked' : 'approved';
}
const app = new Hono();
app.use('*', async (c, next) => {
  if (c.req.path.endsWith('/voice')) files++;
  await next();
});
app.route(
  '/api/media/meeting-light',
  stageTrack(
    () => form,
    () => data,
  ),
);
app.get('/api/config', (c) =>
  c.json({ profile: 'local', llm: { keyMode: 'server', serverKeyConfigured: false } }),
);
app.get('/api/*', (c) => c.json({}));
app.get('*', (c) => {
  const file = path.resolve(
    dir,
    c.req.path.startsWith('/talkshow/') ? 'index.html' : '.' + c.req.path,
  );
  if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
    return c.body(null, 404);
  c.header(
    'Content-Type',
    {
      '.html': 'text/html',
      '.mjs': 'text/javascript',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.mp3': 'audio/mpeg',
      '.mp4': 'video/mp4',
      '.woff2': 'font/woff2',
    }[path.extname(file)] || 'application/octet-stream',
  );
  return c.body(new Uint8Array(fs.readFileSync(file)));
});
async function run(base, browser, width, height) {
  reset();
  const engine = browser === webkit ? 'webkit' : 'chrome',
    key = engine + width;
  const b = await browser.launch(
    browser === webkit
      ? process.env.OZ_WK
        ? { executablePath: process.env.OZ_WK }
        : {}
      : { channel: 'chrome' },
  );
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: width < 500,
    reducedMotion: 'reduce',
    locale: 'zh-CN',
  });
  p.setDefaultTimeout(13000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  let broken = false,
    hold = false;
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== base && !u.href.startsWith('blob:')) return r.abort();
    if (u.pathname.endsWith('/availability') && broken) return r.fulfill({ status: 503, body: '' });
    if (u.pathname.endsWith('/voice') && hold)
      await new Promise((resolve) => setTimeout(resolve, 800));
    return r.continue();
  });
  const snap = async (name) =>
    p.screenshot({
      path: path.join(out, key + '-' + name + '.jpg'),
      quality: 92,
      animations: 'disabled',
      fullPage: true,
    });
  const notes = p.locator('.ozTrackNote'),
    cap = p.locator('.ozCue'),
    audio = p.locator('.ozShow audio'),
    button = p.locator('.ozShow button.ozPrimary'),
    range = p.locator('[aria-label="演出进度"]');
  const hint = (txt) => notes.filter({ hasText: txt }).waitFor();
  const choose = (lang) => p.locator('.ozCaptionPicker select').selectOption(lang);
  const use = async (target) => {
    if (width === 390) await target.tap();
    else await target.press('Enter');
  };
  const seek = (t) =>
    range.evaluate((el, t) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, t);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, t);
  const start = async () => {
    await use(button);
    await p.waitForFunction(() => {
      const a = document.querySelector('.ozShow audio');
      return a && !a.paused && a.currentTime > 0.1;
    });
  };
  try {
    if (process.env.OZ_FORK === '1') {
      await require('./check-second-look.cjs')({p, base, key, errors, use, snap});
      return;
    }
    if (process.env.OZ_DUET === '1') {
      await require('./check-rehearsal.cjs')({p, base, width, key, errors, use, snap, audio});
      return;
    }
    await p.goto(base + '/talkshow/first?cut=1', { waitUntil: 'domcontentloaded' });
    await use(p.getByRole('button', { name: '单口剧场', exact: true }));
    await cap.waitFor();
    await choose('both');
    await seek(35.9);
    await cap.getByText(/九分钟/).waitFor();
    if (before) {
      await snap('show');
      console.log('baseline', key);
      return;
    }
    await hint(/无英语配音/);
    assert.equal(files, 0);
    assert.equal(await audio.getAttribute('src'), null);
    assert(!/尊重|respect/.test(await cap.innerText()));
    await snap('show');
    await seek(36.1);
    await cap.getByText(/respect/).waitFor();
    await choose('en');
    await start();
    await use(button);
    await p.waitForFunction(() => document.querySelector('.ozShow audio').paused);
    const mark = Number(await range.inputValue());
    assert(mark > 35 && mark < 42);
    assert.equal(files, 1);
    deny('en-16');
    await hint('本拍显示中文');
    assert(!/respect/.test(await cap.innerText()));
    await snap('fallback');
    await seek(35.9);
    await cap.getByText(/nine minutes/).waitFor();
    await choose('off');
    assert.equal(await cap.innerText(), '');
    await choose('both');
    await seek(36.1);
    await start();
    deny('voice');
    await hint('原声不可用');
    await p.waitForFunction(() => {
      const a = document.querySelector('.ozShow audio');
      return a.paused && !a.hasAttribute('src');
    });
    const lost = Number(await range.inputValue());
    assert(lost >= 36 && lost < 45);
    assert(await button.isDisabled());
    const count = files;
    await snap('stopped');
    const script = p.getByRole('button', { name: '逐句台本' });
    await use(script);
    await p.locator('.ozScript button[aria-current=true]').waitFor();
    await p.keyboard.press('End');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.activeElement?.textContent === '逐句台本');
    deny('voice', false);
    deny('en-16', false);
    const retry = notes.getByRole('button', { name: '重新核对' });
    await use(retry);
    await hint('无英语配音');
    assert(await audio.evaluate((a) => a.paused));
    assert.equal(Number(await range.inputValue()), lost);
    assert.equal(files, count);
    hold = true;
    await use(button);
    await button.filter({ hasText: '暂停' }).waitFor();
    await use(button);
    await p.waitForTimeout(1050);
    hold = false;
    assert(await audio.evaluate((a) => a.paused && !a.hasAttribute('src')));
    await start();
    assert((await audio.evaluate((a) => a.currentTime)) >= lost - 0.3);
    broken = true;
    await hint('原声不可用');
    assert(await audio.evaluate((a) => a.paused && !a.hasAttribute('src')));
    broken = false;
    await use(retry);
    await hint('无英语配音');
    await seek(35.9);
    await cap.getByText(/nine minutes/).waitFor();
    const geometry = await p.evaluate(() => {
      const q = (s) => document.querySelector(s).getBoundingClientRect();
      return {
        width: innerWidth,
        spill: document.documentElement.scrollWidth - innerWidth,
        select: q('.ozCaptionPicker select').height,
        overlap: q('.ozCue').bottom - q('.ozTransport').top,
        button: q('.ozShow .ozPrimary').height,
      };
    });
    assert(
      geometry.spill <= 1 && geometry.select >= 44 && geometry.button >= 44 && geometry.overlap <= 1,
      JSON.stringify(geometry),
    );
    await p.addStyleTag({ content: 'html{font-size:200%!important}' });
    await seek(60);
    await p.waitForTimeout(180);
    await snap('large');
    assert(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1));
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      key,
      JSON.stringify({
        files,
        lost,
        geometry,
        focus: true,
        cancel: true,
        revoked: true,
        unavailable: true,
        manual: true,
      }),
    );
  } catch (e) {
    console.error(
      'FAIL',
      key,
      errors,
      await p
        .locator('body')
        .innerText()
        .then((t) => t.slice(-350)),
    );
    await snap('fail');
    throw e;
  } finally {
    await b.close();
  }
}
(async () => {
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 });
  try {
    await new Promise((r) => server.once('listening', r));
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const [engine, w, h] of [
      [chromium, 1360, 900],
      [webkit, 390, 844],
      [chromium, 320, 640],
      [chromium, 844, 390],
    ]) {
      if (process.env.OZ_WIDTH && Number(process.env.OZ_WIDTH) !== w) continue;
      await run(base, engine, w, h);
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
