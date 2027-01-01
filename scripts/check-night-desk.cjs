// Run only on an isolated keyless server. The review queue and rate limits are simulated.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = 'http://127.0.0.1:' + Number(process.env.PORT || 45924);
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
async function player(browser, w) {
  const p = await browser.newPage({
    viewport: { width: w, height: w === 320 ? 690 : w === 390 ? 844 : 900 },
    locale: 'zh-CN',
    reducedMotion: w < 1000 ? 'reduce' : 'no-preference',
    hasTouch: w < 700,
  });
  p.setDefaultTimeout(14000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem('office-zoo.user-id', 'sample-user-before');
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
  });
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
async function flow(b, w, first) {
  const p = await player(b, w);
  const shot = async (id) => {
    await p.waitForTimeout(230);
    await screen(p, id + w);
  };
  const goto = (dest) => p.goto(root + '/' + dest);
  if (first) {
    await p.route('**/api/quiz/me', (r) => r.fulfill({ json: { profile: null } }), { times: 1 });
    await goto('profile/me');
    await visible(p, '还没有班味卡');
    await shot('empty');
    await p.route('**/api/quiz/me', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
    await p.reload();
    await visible(p, '个人档案暂时打不开');
    await click(p, '重试');
  } else await goto('profile/me');
  await visible(p, '我的班味卡');
  await shot('me');
  await poster(p, '分享班味卡', 'pass', w, 1620);
  await click(p, '邀请朋友测一测');
  assert.equal(await p.locator('input[readonly]').inputValue(), root + '/quiz');
  await click(p, '成长');
  await visible(p, '分享本周海报');
  await shot('growth');
  await click(p, '未解锁');
  await click(p, '已解锁');
  if (first) await poster(p, '分享本周海报', 'week', w, 1080);
  await click(p, '互动');
  await visible(p, '互动记录');
  await shot('activity');
  await click(p, '全站');
  await visible(p, /全网概览/);
  await visible(p, /人参与|还没人上榜/);
  await shot('stats');
  await p.route('**/api/leaderboard/banwei?*', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
  await click(p, '北漂');
  await visible(p, '榜单暂时打不开');
  await click(p, '重试');
  await visible(p, /人参与|还没人上榜/);
  await click(p, '清空筛选');
  await goto('fortune');
  await visible(p, '分享卡片');
  await shot('fortune');
  await click(p, '标记完成');
  await p.reload();
  await click(p, '已完成，撤销');
  await poster(p, '分享卡片', 'print', w, 1080);
  await click(p, '邀请朋友抽牌');
  assert.equal(await p.locator('input[readonly]').inputValue(), root + '/fortune');
  const title = await p.locator('.oracle h2').innerText();
  await p.getByRole('link', { name: '历史' }).click();
  await p.locator('.oracle-log').first().waitFor();
  await shot('history');
  await p.locator('.oracle-log').first().click();
  await p.locator('dialog .oracle').waitFor();
  assert.equal(await p.locator('dialog .oracle h2').innerText(), title);
  await shot('recall');
  await p.keyboard.press('Escape');
  assert(
    await p
      .locator('.oracle-log')
      .first()
      .evaluate((el) => document.activeElement === el),
  );
  let offline = true;
  await p.route('**/api/fortune/deck', (r) =>
    offline ? r.fulfill({ status: 503, json: {} }) : r.continue(),
  );
  await p.getByRole('link', { name: '牌库' }).click();
  await visible(p, /牌库暂时打不开/);
  offline = false;
  await click(p, '重试');
  await visible(p, /共 24 张/);
  await shot('gallery');
  await click(p, /小吉 3/);
  assert.equal(await p.locator('.oracle-grid button').count(), 3);
  await p.getByRole('searchbox').fill('不存在的牌');
  await click(p, '清空筛选');
  await p.getByRole('searchbox').fill('KPI');
  await p.locator('.oracle-grid button').first().click();
  await visible(p, 'KPI 神助攻');
  assert(p.url().includes('card=kpi-blessing'));
  await shot('detail');
  await p.keyboard.press('Escape');
  await goto('maker');
  let reads = 0,
    posts = 0;
  const item = {
    id: 'sample-1',
    userId: 'local-reader',
    title: '准点下班的秘诀',
    text: '我准时关电脑、准时起身、准时走到门口。老板也准时从门口经过，问我现在方便开个短会吗。',
    tag: 'overtime',
    region: 'beijing',
    createdAt: 1798107000000,
  };
  await p.route('**/api/talkshow/maker/**', (r) => {
    if (r.request().method() === 'GET') {
      reads++;
      return reads === 1 ? r.fulfill({ status: 401, json: {} }) : r.fulfill({ json: { pending: [item] } });
    }
    posts++;
    if (posts === 1) return r.fulfill({ status: 409, json: {} });
    if (posts === 2) return r.abort();
    assert.deepEqual(r.request().postDataJSON(), { decision: 'rejected', rejectionReason: '请补充结尾' });
    return r.fulfill({ json: { id: item.id, status: 'rejected' } });
  });
  const password = p.locator('input[type=password]');
  await password.waitFor();
  await shot('maker');
  await password.pressSequentially('local-example');
  assert.equal(reads, 0);
  await click(p, '进入审核队列');
  await visible(p, /口令无效/);
  await click(p, '进入审核队列');
  await visible(p, '待审核 · 1');
  assert.equal(await p.evaluate(() => localStorage.getItem('office-zoo.maker.token')), null);
  await visible(p, /加班与周报 · 北京/);
  await shot('queue');
  await p.getByRole('searchbox').fill('xxx');
  await click(p, '清空搜索');
  const select = () => click(p, /准点下班/);
  await select();
  await click(p, '通过');
  assert.equal(posts, 0);
  await click(p, '返回修改');
  await click(p, '通过');
  await click(p, '确认通过');
  await visible(p, /已处理或已移除/);
  await click(p, '刷新队列');
  await select();
  await click(p, '退回');
  await p.locator('textarea').fill('请补充结尾');
  await shot('review');
  await click(p, '确认退回');
  await visible(p, /未能确认审核结果/);
  await click(p, '刷新队列');
  await select();
  await click(p, '退回');
  assert.equal(await p.locator('textarea').inputValue(), '请补充结尾');
  await click(p, '确认退回');
  await visible(p, /队列已清空/);
  await click(p, '退出审核');
  assert.equal(await password.inputValue(), '');
  await goto('quiz');
  let submits = 0;
  await p.route('**/api/quiz/score', (r) => {
    submits++;
    const answers = r.request().postDataJSON().answers;
    assert.equal(answers.length, 11);
    assert.equal(answers[1], 0);
    return submits === 1
      ? r.fulfill({ status: 429, headers: { 'Retry-After': '1' }, json: {} })
      : first
        ? r.continue()
        : r.fulfill({ json: { profile: { topArchetypes: ['sh-yuppie'] } } });
  });
  await visible(p, /答完 11 道/);
  await shot('quiz');
  await click(p, '开始测试');
  await shot('question');
  await p.keyboard.press('1');
  await visible(p, '2 / 11');
  await p.reload();
  await click(p, '重新开始');
  await p.keyboard.press('Escape');
  await click(p, '继续答题');
  await visible(p, '2 / 11');
  await click(p, '上一题');
  assert.equal(await p.locator('.quiz-answers button').first().getAttribute('aria-pressed'), 'true');
  for (let n = 0; n < 11; n++) {
    await visible(p, n + 1 + ' / 11');
    await p.waitForTimeout(210);
    await p
      .locator('.quiz-answers button')
      .nth(n % 4)
      .click();
  }
  await visible(p, '核对答案');
  assert.equal(submits, 0);
  await p.locator('#review-1').click();
  await p.waitForTimeout(240);
  await p.keyboard.press('1');
  await visible(p, '核对答案');
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot('check');
  await click(p, '生成班味卡');
  await visible(p, /提交太频繁/);
  await click(p, '生成班味卡');
  await p.waitForURL('**/profile/me');
  await visible(p, '我的班味卡');
  assert.equal(submits, 2);
  assert.equal(
    await p.evaluate(() => sessionStorage.getItem('office-zoo.quiz.draft.sample-user-before')),
    null,
  );
  await p.close();
}
async function main() {
  assert.equal(process.env.OZ_DISPOSABLE, '1');
  const cfg = await (await fetch(root + '/api/config')).json();
  assert(cfg.profile === 'local' && cfg.llm.keyMode === 'server' && cfg.llm.serverKeyConfigured === false);
  const headers = { 'X-User-Id': 'sample-user-before', 'Content-Type': 'application/json' };
  const { profile } = await (await fetch(root + '/api/quiz/me', { headers })).json();
  if (!profile) {
    const r = await fetch(root + '/api/quiz/score', {
      method: 'POST',
      headers,
      body: JSON.stringify({ answers: Array.from({ length: 11 }, (_, i) => i % 4) }),
    });
    assert(r.ok);
  }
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
