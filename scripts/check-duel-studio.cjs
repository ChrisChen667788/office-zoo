// Requires a disposable local store. Creates two browser players, votes and games.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = 'http://127.0.0.1:' + Number(process.env.PORT || 45975);
const out = process.env.OUT || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'oz-desk-'));
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const click = (p, name) => button(p, name).click();
const visible = (p, t) =>
  p
    .getByText(t, { exact: typeof t === 'string' })
    .first()
    .waitFor();
const errors = [];
const axe = process.env.OZ_AXE === '1' ? require('axe-core').source : null;
let checked = 0,
  targets = 0;
const widthSet = (process.env.SIZES || '390 1360 320 768').split(' ').map(Number);
async function player(browser, w, user) {
  const p = await browser.newPage({
    viewport: { width: w, height: w === 320 ? 690 : w === 390 ? 844 : 900 },
    locale: 'zh-CN',
    reducedMotion: w < 1000 ? 'reduce' : 'no-preference',
    hasTouch: w < 700,
  });
  p.setDefaultTimeout(18000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((user) => {
    localStorage.setItem('office-zoo.user-id', user);
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async () => {
        throw new DOMException('cancel', 'AbortError');
      },
    });
    window.writes = 0;
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('denied');
        },
        write: async () => {
          window.writes++;
          throw Error('denied');
        },
      },
    });
  }, user);
  await p.route('**/*', (r) =>
    r
      .request()
      .url()
      .startsWith(root + '/') ||
    r
      .request()
      .url()
      .startsWith('blob:' + root)
      ? r.continue()
      : r.abort(),
  );
  await p.route('**/api/talkshow/tts', (r) => r.fulfill({ status: 503, json: {} }));
  return p;
}
async function screen(p, id) {
  await p.evaluate(() => document.fonts.ready);
  const info = await p.evaluate(() => {
    const base = document.querySelector('dialog[open]') || document;
    const enabled = [...base.querySelectorAll('button:enabled,a,summary,input,select,textarea')].filter(
      (e) => e.getClientRects().length,
    );
    return {
      count: enabled.length,
      width: document.documentElement.scrollWidth - innerWidth,
      small: enabled
        .filter((e) => Math.min(e.offsetWidth, e.offsetHeight) < 44)
        .map((e) => e.innerText.slice(0, 20)),
      clip: [...base.querySelectorAll('button,h1,h2,h3,p,li,b')]
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 3)
        .map((e) => e.innerText.slice(0, 24)),
    };
  });
  targets += info.count;
  delete info.count;
  if (info.width || info.small.length || info.clip.length) errors.push(id + ' ' + JSON.stringify(info));
  if (axe) {
    await p.evaluate(axe);
    const violations = await p.evaluate(async () =>
      (
        await window.axe.run({
          runOnly: {
            type: 'rule',
            values: [
              'color-contrast',
              'button-name',
              'link-name',
              'label',
              'aria-valid-attr-value',
              'nested-interactive',
              'scrollable-region-focusable',
            ],
          },
        })
      ).violations.map((v) => [v.id, ...v.nodes.map((n) => n.target.join(' '))]),
    );
    if (violations.length) errors.push(id + ' ' + JSON.stringify(violations));
  }
  console.log(id, 'height', await p.evaluate(() => document.documentElement.scrollHeight), errors.length);
  checked++;
  await p.screenshot({ path: path.join(out, id + '.jpg'), quality: 87 });
}
async function poster(p, label, id, w, width) {
  await click(p, label);
  const sheet = p.locator('dialog[open]').last();
  const save = sheet.getByRole('link', { name: '保存图片' });
  await save.waitFor();
  await sheet.locator('img').evaluate((el) => el.decode());
  assert.equal(await sheet.locator('img').evaluate((el) => el.naturalWidth), width);
  await screen(p, id + w);
  let downloaded = 0;
  p.on('download', () => downloaded++);
  await sheet.getByRole('button', { name: '分享', exact: true }).click();
  await p.waitForTimeout(150);
  assert.equal(downloaded, 0);
  assert.equal(await p.evaluate(() => window.writes), 0);
  const copy = sheet.getByRole('button', { name: '复制', exact: true });
  if (await copy.count()) {
    await copy.click();
    await visible(p, /当前无法复制/);
    await p.evaluate(() => (window.writes = 0));
  }
  const [d] = await Promise.all([p.waitForEvent('download'), save.click()]);
  const file = path.join(out, id + w + '.png');
  await d.saveAs(file);
  assert(fs.statSync(file).size > 10000);
  assert.equal(fs.readFileSync(file).readUInt32BE(16), width);
  await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
}
const http = (user, path, body) =>
  fetch(root + '/api/characters/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': user },
    body: JSON.stringify(body),
  });
async function flow(b, w, first) {
  const user = 'demo-' + Date.now() + '-' + w;
  const host = user + '-host',
    guest = user + '-guest';
  const p = await player(b, w, host),
    q = await player(b, w, guest);
  const shot = async (page, name) => {
    const toast = button(page, '关闭成就提示');
    if (await toast.isVisible()) await toast.click();
    await page.waitForTimeout(240);
    await screen(page, name + w);
  };
  const choose = async (page, i, offset = 0) => {
    const person = page.locator('.cast-person').nth(i);
    await person.click();
    if (i === 1) assert(await page.locator('.cast-roster button').first().isDisabled());
    if (!i && !offset) await shot(page, 'cast');
    await page.locator('.cast-roster button').nth(i).click();
    await page.locator('.cast-mood').nth(i).click();
    if (!i && !offset) await shot(page, 'traits');
    await page
      .locator('.cast-options button')
      .nth(i + offset)
      .click();
  };
  const keyCheck = async (page) => {
    const trigger = page.locator('.cast-person').first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.locator('dialog[open]').waitFor();
    await page.keyboard.press('Tab');
    assert(
      await page
        .locator('.cast-roster button')
        .first()
        .evaluate((e) => e === document.activeElement),
    );
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    assert(
      await page
        .locator('.cast-roster button')
        .last()
        .evaluate((e) => e === document.activeElement),
    );
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'hidden' });
    assert(await trigger.evaluate((e) => e === document.activeElement));
  };
  await p.goto(root + '/duel/new');
  await visible(p, '生成邀请链接');
  await shot(p, 'create');
  await keyCheck(p);
  await choose(p, 0);
  await p.reload();
  await visible(p, '已恢复本页选择。');
  await choose(p, 1);
  await choose(p, 2);
  await shot(p, 'ready');
  await p.route(
    '**/votes/duels',
    async (r) => {
      assert((await r.fetch()).ok());
      await r.abort();
    },
    { times: 1 },
  );
  await click(p, '生成邀请链接');
  await visible(p, '重试提交');
  await shot(p, 'retry');
  await p.reload();
  await click(p, '生成邀请链接');
  await visible(p, '等好友应邀');
  const url = p.url(),
    id = url.split('/').pop();
  const list = (await (await http(host, 'votes/duels/me')).json()).duels;
  assert.equal(list.length, 1);
  assert.equal(list[0].duelId, id);
  assert(!('requestId' in list[0]));
  const mine = list[0].hostBallot;
  const join = 'votes/duels/' + id;
  const hidden = await (await http(guest, join)).json();
  assert.equal(hidden.duel.hostBallot, null);
  assert(!('hostUserId' in hidden.duel));
  assert.equal((await http(host, join + '/join', { ballot: mine })).status, 409);
  await shot(p, 'wait');
  await click(p, '分享');
  await click(p, '复制邀请链接');
  assert.equal(await p.locator('input[readonly]').inputValue(), url);
  await shot(p, 'manual');
  await q.goto(url);
  await visible(q, '锁定预测，查看比分');
  await shot(q, 'join');
  for (let i = 0; i < 3; i++) await choose(q, i, 1);
  await q.route('**/join', (r) => r.abort(), { times: 1 });
  await click(q, '锁定预测，查看比分');
  await click(q, '重试提交');
  await visible(q, '本周实时比分');
  await visible(p, '本周实时比分');
  if (first) await visible(p, '所选角色还没有得票');
  await shot(p, 'result');
  await p.route('**/votes/duels/' + id, (r) => r.fulfill({ json: { scores: {} } }), { times: 1 });
  await click(p, '刷新');
  await visible(p, /刷新失败/);
  await shot(p, 'stale');
  await click(p, '刷新');
  await button(p, '刷新').waitFor();
  await click(q, '本周性格榜');
  await q.locator('.cast-tile').first().waitFor();
  await shot(q, 'votes');
  const vote = () => q.locator('.cast-tile').filter({ hasText: 'Tony' }).click();
  await vote();
  await q.locator('dialog .cast-options button').first().click();
  await shot(q, 'vote');
  await q.route('**/Tony/vote', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
  await click(q, '确认投票');
  await click(q, '重试投票');
  await visible(q, /Tony · 已投给/);
  await click(p, '刷新');
  await visible(p, '发起方领先');
  await shot(p, 'score');
  await poster(p, '比分海报', 'poster', w, 1080);
  await vote();
  await q.locator('dialog .cast-options button').nth(1).click();
  await click(q, '确认改票');
  await visible(q, /Tony · 已投给「社恐」/);
  await click(q, /^已投 /);
  assert.equal(await q.locator('.cast-tile').count(), 1);
  await shot(q, 'ballot');
  await click(q, /^全部 /);
  await vote();
  await q.locator('dialog .cast-options button').first().click();
  await click(q, '确认改票');
  await visible(q, /Tony · 已投给「社牛」/);
  const tally = await (await http(guest, 'Tony/votes')).json();
  assert.equal(tally.tally.totalVotes, tally.tally.votes.social_butterfly);
  if (first) {
    const other = await player(b, w, user + '-viewer');
    await other.goto(url);
    await visible(other, /正在围观/);
    assert.equal(await button(other, '再约一局').count(), 0);
    await other.close();
  }
  await click(p, '再约一局');
  await visible(p, /已带入/);
  await shot(p, 'rematch');
  assert.equal(await p.locator('.cast-mood').first().innerText(), '社牛');
  await q.goto(url);
  await click(q, '再约一局');
  await visible(q, /已带入/);
  assert.equal(await q.locator('.cast-mood').first().innerText(), '社恐');
  await q.goto(root + '/duel/notfound0000');
  await visible(q, '找不到这场对决');
  await shot(q, 'missing');
  const quiz = await fetch(root + '/api/quiz/score', {
    method: 'POST',
    headers: { 'X-User-Id': host, 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers: Array.from({ length: 11 }, (_, i) => i % 4) }),
  });
  assert(quiz.ok);
  await p.goto(root + '/profile/me?view=activity');
  await button(p, '沿用选择，再约一局').scrollIntoViewIfNeeded();
  await shot(p, 'profile');
  await click(p, '沿用选择，再约一局');
  await visible(p, /已带入/);
  await p.close();
  await q.close();
}
async function main() {
  assert.equal(process.env.OZ_DISPOSABLE, '1');
  const cfg = await (await fetch(root + '/api/config')).json();
  assert(cfg.profile === 'local' && cfg.llm.keyMode === 'server' && cfg.llm.serverKeyConfigured === false);
  assert.equal(
    (await (await http('empty-local', 'votes/all')).json()).rats.length,
    0,
    'Use a fresh isolated store',
  );
  fs.mkdirSync(out, { recursive: true });
  const b =
    process.env.OZ_BROWSER === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ channel: 'chrome' });
  try {
    for (const w of widthSet) await flow(b, w, w === widthSet[0]);
    assert.deepEqual(errors, []);
    console.log('PASS', checked, 'screens', targets, 'targets', 'axe', !!axe);
  } catch (e) {
    for (const c of b.contexts())
      for (const p of c.pages()) await p.screenshot({ path: path.join(out, 'failure.jpg') }).catch(() => {});
    console.log(errors.slice(0, 12));
    throw e;
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
