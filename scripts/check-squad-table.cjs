// Disposable local server only. The text and network failure are synthetic.
// The real socket, history store and deterministic rehearsal run without a provider.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = 'http://127.0.0.1:' + Number(process.env.PORT || 45896);
const out = process.env.OUT || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'oz-squad-'));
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
async function player(browser, w, blockStorage = false) {
  const p = await browser.newPage({
    viewport: { width: w, height: w === 320 ? 660 : w === 390 ? 844 : 900 },
    locale: 'zh-CN',
    reducedMotion: w < 1000 ? 'reduce' : 'no-preference',
    hasTouch: w < 700,
  });
  p.setDefaultTimeout(8500);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((block) => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('denied');
        },
      },
    });
    if (block)
      for (const method of ['getItem', 'setItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (key, ...args) {
          if (key === 'office-zoo.user-id') throw new Error('id storage unavailable');
          return original.call(this, key, ...args);
        };
      }
  }, blockStorage);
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
  assert.deepEqual(info, { width: 0, small: [], clip: [] }, id + JSON.stringify(info));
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
    assert.deepEqual(violations, [], id + JSON.stringify(violations));
  }
  checked++;
  await p.screenshot({ path: path.join(out, id + '.jpg'), quality: 87 });
}
async function flow(b, w) {
  const h = await player(b, w),
    g = await player(b, 390);
  let voices = 0;
  const frames = { create: 0, join: 0, start: 0, rerun: 0, advance: 0 };
  h.on('websocket', (ws) =>
    ws.on('framesent', ({ payload }) => {
      for (const verb of Object.keys(frames)) if (String(payload).includes('squad:' + verb)) frames[verb]++;
    }),
  );
  await h.goto(root + '/squad/new');
  await h.waitForURL('**/squad/sq-*');
  const link = h.url();
  const start = button(h, '用预设剧本开演');
  await start.waitFor();
  assert(await start.isDisabled());
  await screen(h, 'solo' + w);
  await click(h, '复制邀请链接');
  assert.equal(await h.getByRole('textbox', { name: '邀请链接' }).inputValue(), link);
  await screen(h, 'copy' + w);
  await h.keyboard.press('Escape');
  await h.waitForFunction(() => document.activeElement.textContent.includes('复制邀请链接'));
  await g.goto(link);
  await visible(g, '你已入座');
  await visible(h, '2 / 4 人在线');
  await screen(h, 'ready' + w);
  await click(h, /员工 2/);
  await visible(h, '还没有攒局记录。');
  await screen(h, 'member' + w);
  assert.equal(await button(h, '腾出离线座位').count(), 0);
  await h.keyboard.press('Escape');
  await click(g, '离开房间');
  await click(g, '确认离开');
  await g.waitForURL(root + '/');
  await visible(h, '1 / 4 人在线');
  assert(await start.isDisabled());
  await g.goto(link);
  await visible(h, '2 / 4 人在线');
  const extras = [];
  if (w === 390) {
    const extra = await player(b, 320);
    await extra.goto(link);
    await visible(h, '3 / 4 人在线');
    await extra.close();
    await visible(h, /有朋友离线/);
    assert(await start.isDisabled());
    await click(h, /员工 3/);
    await click(h, '腾出离线座位');
    await screen(h, 'release390');
    await click(h, '取消');
    await click(h, '腾出离线座位');
    await click(h, '确认腾出');
    await h.waitForFunction(() => !document.body.textContent.includes('员工 3'));
    assert(await start.isEnabled());
    for (let i = 0; i < 2; i++) {
      const x = await player(b, 320);
      extras.push(x);
      await x.goto(link);
      await visible(x, '你已入座');
    }
    await visible(h, '4 / 4 人在线');
    await screen(h, 'full' + w);
    const late = await player(b, 320);
    await late.goto(link);
    await visible(late, /房间已满/);
    await screen(late, 'full-error320');
    await click(extras[1], '离开房间');
    await click(extras[1], '确认离开');
    await visible(h, '3 / 4 人在线');
    await click(late, '再试入座');
    await visible(late, '你已入座');
    await visible(h, '4 / 4 人在线');
    await extras[1].close();
    extras[1] = late;
  }
  await start.focus();
  await h.keyboard.press('Enter');
  await visible(h, '早会的好消息');
  await visible(g, '早会的好消息');
  assert.equal(await button(g, '下一幕').count(), 0);
  assert.equal(await h.locator('.sq-lines li').count(), 3 + extras.length);
  await screen(h, 'opening' + w);
  assert(await h.evaluate(() => document.activeElement.tagName === 'H1'));
  if (w === 390) {
    const visitor = await player(b, 320);
    await visitor.goto(link);
    await visible(visitor, /故事已开演/);
    assert.equal(await button(visitor, '重新连接').count(), 0);
    await screen(visitor, 'locked320');
    await click(visitor, '另开一桌');
    await visible(visitor, /我是房主 · 已连接/);
    assert.notEqual(visitor.url(), link);
    await visitor.close();
  }
  await h.route('**/api/talkshow/tts', async (r) => {
    voices++;
    if (voices === 1) await new Promise((resolve) => setTimeout(resolve, 1000));
    await r.fulfill({ status: 503, json: {} }).catch(() => {});
  });
  await click(h, '朗读本幕');
  await h.waitForTimeout(150);
  await click(h, '停止朗读');
  await click(h, '朗读本幕');
  await visible(h, /语音暂不可用/);
  await screen(h, 'voice-error' + w);
  await h.waitForTimeout(1050);
  assert.equal(voices, 2);
  await button(h, '从本句重试').waitFor();
  await button(h, '下一幕').evaluate((e) => {
    e.click();
    e.click();
  });
  await visible(g, '两个字的补丁');
  await visible(h, '两个字的补丁');
  await h.context().setOffline(true);
  await visible(h, /正在重新连接/);
  await visible(g, /离线/);
  assert(await button(h, '下一幕').isDisabled());
  await screen(h, 'offline' + w);
  await h.context().setOffline(false);
  await visible(h, /我是房主 · 已连接/);
  await visible(h, '两个字的补丁');
  assert.equal(h.url(), link);
  assert.equal(frames.create, 1);
  assert.equal(frames.join, 1);
  await click(h, '下一幕');
  await visible(g, '茶水间的民意');
  await visible(h, '茶水间的民意');
  await screen(h, 'cue' + w);
  await click(h, '下一幕');
  await visible(h, '唯一的空会议室');
  await click(h, '下一幕');
  await visible(h, '一楼到了');
  await click(h, '查看回顾');
  await visible(g, '全员提前下班');
  await visible(h, '全员提前下班');
  await screen(h, 'recap' + w);
  await click(h, '复制回顾文字');
  const txt = await h.getByRole('textbox', { name: '回顾文字' }).inputValue();
  assert(txt.includes('提前下班') && !txt.includes('/squad/'));
  await h.keyboard.press('Escape');
  await click(h, '原班再演');
  await h.keyboard.press('Escape');
  assert.equal(frames.rerun, 0);
  await click(h, '原班再演');
  await click(h, '确认再演');
  await visible(g, '倒计时');
  await visible(h, '倒计时');
  for (const title of ['最后的修改者', '黑色背景', '意外的署名', '新的甲方']) {
    await click(h, '下一幕');
    await visible(h, title);
  }
  await click(h, '查看回顾');
  await visible(h, '消失的最后一页');
  await click(h, '我的攒局');
  await visible(h, '消失的最后一页');
  await visible(h, '全员提前下班');
  await visible(h, '一起演过 2 局');
  await screen(h, 'history' + w);
  assert.deepEqual(frames, { create: 1, join: 1, start: 1, rerun: 1, advance: 10 });
  await button(h, '查看回顾').last().click();
  await visible(h, /房间会打开同桌最新的一场/);
  await screen(h, 'prior' + w);
  await h.keyboard.press('Escape');
  await button(h, '查看回顾').first().click();
  await button(h, /回到房间/).click();
  await visible(h, '消失的最后一页');
  await click(h, '回大厅');
  await h.waitForURL(root + '/');
  console.log(
    'PASS',
    w,
    2 + extras.length,
    'actors, invite fallback, seat release, keyboard, voice stop + failure, 1 reconnect, 10 advances, 2 recaps, return',
  );
  await Promise.all([h, g, ...extras].map((x) => x.close()));
}
async function main() {
  assert.equal(process.env.OZ_DISPOSABLE, '1', 'Use a disposable local instance');
  const cfg = await (await fetch(root + '/api/config')).json();
  assert(cfg.profile === 'local' && cfg.llm.keyMode === 'server' && cfg.llm.serverKeyConfigured === false);
  const b =
    process.env.OZ_BROWSER === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ channel: process.env.OZ_BROWSER || 'chrome' });
  try {
    for (const w of widthSet) {
      try {
        await flow(b, w);
      } catch (e) {
        for (const [i, c] of b.contexts().entries())
          for (const p of c.pages())
            await p.screenshot({ path: path.join(out, 'failure' + w + '-' + i + '.jpg') }).catch(() => {});
        throw e;
      }
    }
    const missing = await player(b, 320);
    await missing.goto(root + '/squad/bad');
    await visible(missing, /邀请链接不完整/);
    assert.equal(await button(missing, '重新连接').count(), 0);
    await screen(missing, 'invalid320');
    await missing.close();
    const priv = await player(b, 390, true);
    await priv.goto(root + '/squad/new');
    await visible(priv, /我是房主 · 已连接/);
    await priv.close();
    assert.deepEqual(errors, []);
    console.log('PASS', checked, 'screens;', targets, 'targets; identity storage unavailable; axe', !!axe);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
