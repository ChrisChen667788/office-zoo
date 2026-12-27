// Run against a disposable, keyless, single-port local instance. No live model requests.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = 'http://127.0.0.1:' + (process.env.PORT || 45894);
const dir = process.env.OUT || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'oz-studio-'));
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const click = async (p, name) => button(p, name).click();
const see = (p, text) =>
  p
    .getByText(text, { exact: typeof text === 'string' })
    .first()
    .waitFor({ state: 'visible' });
const errors = [];
const shot = async (p, key) => {
  const stats = await p.evaluate(() => {
    const scope = document.querySelector('dialog[open]') || document;
    const items = [...scope.querySelectorAll('button:not(:disabled),select,input,textarea,summary,a')].filter(
      (x) => x.getClientRects().length,
    );
    return [
      document.documentElement.scrollWidth - innerWidth,
      items
        .filter((x) => x.offsetHeight < 44 || x.offsetWidth < 44)
        .map((x) => [
          x.tagName,
          x.getAttribute('aria-label') || x.innerText.slice(0, 8),
          x.offsetWidth,
          x.offsetHeight,
        ]),
    ];
  });
  assert.deepEqual(stats, [0, []], key + ' ' + JSON.stringify(stats));
  await p.screenshot({ path: path.join(dir, key + '.jpg'), quality: 88 });
};
async function page(browser, w) {
  const p = await browser.newPage({
    viewport: { width: w, height: w === 320 ? 660 : w === 390 ? 844 : 884 },
    hasTouch: w < 700,
    reducedMotion: 'reduce',
    locale: 'zh-CN',
  });
  p.setDefaultTimeout(7500);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
  await p.route('**/*', (r) =>
    r
      .request()
      .url()
      .startsWith(base + '/') ||
    r
      .request()
      .url()
      .startsWith('blob:' + base + '/')
      ? r.continue()
      : r.abort(),
  );
  return p;
}
async function room(browser, w) {
  const p = await page(browser, w),
    q = await page(browser, w === 390 ? 1360 : 390);
  const counts = { create: 0, join: 0, say: 0 };
  for (const u of [p, q])
    u.on('websocket', (ws) =>
      ws.on('framesent', ({ payload }) => {
        for (const k of Object.keys(counts)) if (String(payload).includes('room:' + k)) counts[k]++;
      }),
    );
  await p.goto(base + '/fired/room/new?scenarioId=probation-fire');
  await p.waitForURL(/role=worker/);
  await click(p, '剧本');
  await p.keyboard.press('Escape');
  await q.goto(p.url().replace('role=worker', 'role=hr'));
  await see(p, '对方在线');
  await see(q, '对方在线');
  const input = p.getByRole('textbox', { name: '对话内容' });
  await input.fill('关于这次调整，我想先看书面说明。');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  assert.equal(counts.say, 0);
  await input.press('Enter');
  await see(q, '关于这次调整，我想先看书面说明。');
  await click(q, '常用话术');
  await q.locator('.duet-tactic').first().click();
  await click(q, '发送');
  await p.locator('.duet-bubble').nth(1).waitFor();
  await shot(p, 'room-conversation' + w);
  await input.fill('还有一件事，交接期怎么安排？');
  await p.context().setOffline(true);
  await see(p, '重新连接中');
  assert.ok(await button(p, '发送').isDisabled());
  await shot(p, 'room-offline' + w);
  await p.context().setOffline(false);
  await see(p, '对方在线');
  assert.equal(await input.inputValue(), '还有一件事，交接期怎么安排？');
  await click(p, '发送');
  await see(q, '还有一件事，交接期怎么安排？');
  await click(q, '结束本轮');
  await q.keyboard.press('Escape');
  await click(q, '结束本轮');
  await click(q, '确认平局');
  await see(q, /本轮结果/);
  await see(p, /本轮结果/);
  assert.equal(await p.locator('.duet-bubble').count(), 3);
  assert.deepEqual(counts, { create: 1, join: 2, say: 3 });
  await shot(p, 'room-ended' + w);
  console.log('PASS room', w, counts, 'IME, offline draft, rejoin, bilateral result');
  await p.close();
  await q.close();
}
async function pack(browser, w) {
  const p = await page(browser, w);
  const names = ['阿杰', '小林', '小林', '方总', '三七', '叶子'];
  await p.goto(base + '/company-pack/edit');
  await p.locator('#pack-title').fill('周五不加班小组');
  const rows = p.locator('.pack-row input');
  for (const [i, name] of names.entries()) await rows.nth(i).fill(name);
  await p.locator('.pack-row').first().locator('select').first().selectOption('🐻');
  await click(p, '保存并设置对局');
  await see(p, /与第 2 人重名/);
  await p.waitForFunction(() => document.activeElement === document.querySelectorAll('.pack-row input')[2]);
  await shot(p, 'duplicate' + w);
  await rows.nth(2).fill('大林');
  await click(p, '添加同事');
  await rows.nth(6).fill('麦子');
  await click(p, '移除第 7 人');
  await click(p, '撤销移除');
  assert.equal(await rows.nth(6).inputValue(), '麦子');
  await click(p, '移除第 7 人');
  await click(p, '返回');
  await p.keyboard.press('Escape');
  await p.route('**/api/company-pack', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
  await click(p, '保存并设置对局');
  await see(p, /保存未确认/);
  assert.equal(await rows.nth(2).inputValue(), '大林');
  await click(p, '保存并设置对局');
  await p.waitForURL(/pack=/);
  await see(p, '查看与管理名单');
  assert.equal(await button(p, '6').getAttribute('aria-pressed'), 'true');
  const id = new URL(p.url()).searchParams.get('pack');
  await click(p, '查看与管理名单');
  await see(p, '我的名单');
  await shot(p, 'roster' + w);
  const q = await page(browser, w);
  await q.goto(base + '/company-pack/edit/' + id);
  await see(q, '这份名单只能查看');
  await click(q, '查看名单');
  await click(q, '另存副本');
  await q.waitForURL(/\/company-pack\/edit\//);
  await q.locator('.pack-row').first().waitFor();
  assert.equal(await q.locator('.pack-row select').first().inputValue(), '🐻');
  await click(q, '删除主题包');
  await q.keyboard.press('Escape');
  await click(q, '删除主题包');
  await click(q, '确认删除');
  await q.waitForURL(base + '/');
  await q.close();
  await click(p, '编辑名单');
  await p.locator('.pack-row input').nth(1).fill('薯片');
  await click(p, '保存并设置对局');
  await p.waitForURL(/pack=/);
  await click(p, '查看与管理名单');
  await see(p, '薯片');
  await click(p, '编辑名单');
  await click(p, '删除主题包');
  await click(p, '确认删除');
  await p.waitForURL(base + '/');
  await p.goto(base + '/company-pack/edit/' + id);
  await see(p, /这份主题包暂时打不开/);
  assert.equal(await rows.count(), 0);
  console.log(
    'PASS pack',
    w,
    'duplicate focus, undo, refusal, create, preselect, owner, avatar copy, edit, delete, expired',
  );
  await p.close();
}
async function battle(browser, w) {
  const p = await page(browser, w);
  let lines = 0,
    scores = 0;
  await p.route('**/api/negotiation/hr-line', async (r) => {
    lines++;
    if (lines === 1) await new Promise((done) => setTimeout(done, 2000));
    await r
      .fulfill({ status: lines === 2 ? 503 : 200, json: { line: '请给我一点时间考虑。' } })
      .catch(() => {});
  });
  await p.route('**/api/negotiation/score', (r) => {
    scores++;
    return r.fulfill({ json: { ok: true } });
  });
  await p.route('**/api/negotiation/leaderboard**', (r) => r.fulfill({ status: 503, json: {} }), {
    times: 1,
  });
  await p.goto(base + '/fired/battle');
  const start = button(p, /开始谈判/);
  await start.waitFor();
  const box = await start.boundingBox();
  assert(box.y + box.height <= p.viewportSize().height);
  await p.getByText('全网战绩榜', { exact: true }).click();
  await click(p, '重试');
  await see(p, '暂时没有上榜记录。');
  await start.focus();
  await p.keyboard.press('Enter');
  await shot(p, 'playing' + w);
  const first = p.locator('.deal-cards button:enabled').first();
  await first.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement?.matches('.deal-skip'));
  await p.keyboard.press('Enter');
  await see(p, /沿用预设台词/);
  await p.waitForFunction(() =>
    document.activeElement?.matches('.deal-cards button:enabled,.deal-actions button:enabled'),
  );
  await click(p, '回到准备');
  await p.keyboard.press('Escape');
  for (let i = 0; i < 22 && !(await p.locator('dialog').count()); i++) {
    if (await button(p, /锁定 /).count()) {
      await click(p, /锁定 /);
      await click(p, '确认结算');
      break;
    }
    if (await first.count()) await first.click();
    else await click(p, '结束回合');
    await p.locator('.deal-skip').waitFor({ state: 'hidden' });
  }
  await see(p, /经验 \+/);
  await shot(p, 'reward' + w);
  assert.equal(scores, 1);
  const download = p.waitForEvent('download');
  await click(p, '生成战绩卡');
  const file = await (await download).path();
  assert(fs.statSync(file).size > 5000);
  await click(p, '再来一局');
  await start.waitFor();
  assert(await p.evaluate(() => JSON.parse(localStorage.oz_neg_progress_v1).xp > 0));
  await start.click();
  await click(p, '回到准备');
  await click(p, '退出本局');
  await start.waitFor();
  assert.equal(scores, 1);
  console.log('PASS battle', w, 'start bottom', box.y + box.height, 'skip, score once, PNG, exit, retry');
  await p.close();
}
async function write(browser, w) {
  const p = await page(browser, w),
    keys = [];
  const title = '周一的那场站会';
  const text = '组长提议每天少开一次会。为了讨论应该少开哪一次，我们从下午两点一直开到了晚饭时间。';
  const submit = async () => {
    await click(p, '预览投稿');
    await click(p, '确认送审');
  };
  await p.route('**/api/talkshow/ugc/submit', async (r) => {
    const data = r.request().postDataJSON();
    keys.push(data.requestId);
    if (w === 390) {
      const res = await r.fetch();
      if (keys.length === 1) return r.abort();
      return r.fulfill({ response: res });
    }
    if (keys.length === 1) return r.abort();
    return r.fulfill({ json: { id: 'draft', status: keys.length === 2 ? 'pending' : 'rejected' } });
  });
  await p.goto(base + '/talkshow/ugc');
  await click(p, '预览投稿');
  const input = p.locator('#ms-title');
  assert(await input.evaluate((e) => e === document.activeElement));
  await input.fill(title);
  await p.fill('#ms-body', text);
  await p.reload();
  await see(p, '已恢复本页草稿');
  await click(p, '清空');
  await click(p, '清空草稿');
  await click(p, '撤销');
  assert.equal(await p.inputValue('#ms-body'), text);
  await click(p, '预览投稿');
  await shot(p, 'manuscript-preview' + w);
  await p.keyboard.press('Escape');
  await submit();
  await see(p, /还没收到回执/);
  await p.reload();
  await submit();
  await see(p, /已送审。/);
  assert(keys[0] && keys[0] === keys[1]);
  if (w === 390) {
    await p.locator('.ms-item').first().waitFor();
    assert.equal(await p.locator('.ms-item').count(), 1);
  }
  await input.fill('温度计与周会');
  await p.fill('#ms-body', text);
  await submit();
  await see(p, /审核未通过，原稿已保留/);
  assert.notEqual(keys[1], keys[2]);
  assert.equal(await p.inputValue('#ms-body'), text);
  await shot(p, 'manuscript-kept' + w);
  console.log(
    'PASS write',
    w,
    w === 390 ? 'local API' : 'fixture',
    'invalid focus, reload, undo, lost receipt, retry, rejection',
  );
  await p.close();
}
async function png(p, name) {
  const d = p.waitForEvent('download');
  await p.getByRole('link', { name: '下载 PNG' }).click();
  const file = await (await d).path();
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
  assert(bytes.length > 5000);
  if (name) fs.writeFileSync(path.join(dir, name + '.png'), bytes);
  await p.keyboard.press('Escape');
}
async function weekly(browser, w) {
  const p = await page(browser, w),
    sent = [],
    comparisons = [];
  const source = '我们开了三次会，才敲定了下一次开会的时间。';
  const labels = { alibaba: '阿里黑话版', pua: 'PUA 版', posh: '装腔版', direct: '直球版' };
  const words = [
    '完成三轮议题对齐，明确下一轮沟通节点。',
    '你有主动推进的意识，会议还能再精简一点。',
    '我们在三次对话中重新认识了时间的价值。',
    '这周开了三次会，定了第四次。',
  ];
  const pref = {
    total: 4,
    counts: { alibaba: 1, pua: 0, posh: 1, direct: 2 },
    dominantStyle: 'direct',
    dominantLabel: '直球版',
    events: ['direct', 'posh', 'direct', 'alibaba'].map((style, i) => ({
      style,
      ts: Date.UTC(2026, 9, 4 + i),
    })),
  };
  await p.route('**/api/config', async (r) => {
    const cfg = await (await r.fetch()).json();
    cfg.llm.serverKeyConfigured = true;
    await r.fulfill({ json: cfg });
  });
  await p.route('**/api/weekly/preferences', (r) => r.fulfill({ json: pref }));
  await p.route('**/api/weekly/like', (r) => {
    pref.total++;
    pref.counts.direct++;
    return r.fulfill({ json: pref });
  });
  await p.route('**/api/weekly/generate', (r) => {
    const data = r.request().postDataJSON();
    sent.push(data);
    const results = Object.keys(labels).map((style, i) => ({
      style,
      label: labels[style],
      text: words[i],
      emoji: '',
      error: sent.length === 1 && i === 1,
    }));
    if (sent.length === 3) return r.fulfill({ status: 429, json: {} });
    return r.fulfill({
      json: { results: results.filter((c) => !data.styles || data.styles.includes(c.style)) },
    });
  });
  await p.route('**/api/weekly/compare', (r) => {
    comparisons.push(r.request().postDataJSON());
    return r.fulfill({
      json: {
        plain: { text: words[3] },
        boosted: { text: comparisons.length === 1 ? '[生成失败]' : '三次会，只换来第四次的邀请。' },
        likesForThisStyle: 3,
      },
    });
  });
  await p.goto(base + '/weekly');
  await p.fill('#report-event', source);
  await shot(p, 'weekly-start' + w);
  await click(p, '生成四种写法');
  await see(p, words[3]);
  assert.equal(await button(p, '导出四版').count(), 0);
  await p.fill('#report-event', '这是下一周要写的内容，不能写进本次导出。');
  await click(p, '重试PUA 版');
  await see(p, words[1]);
  assert.deepEqual(sent[1], { event: source, styles: ['pua'] });
  await click(p, '点赞直球版');
  await see(p, '已给直球版点赞');
  await click(p, '对比直球版');
  assert.equal(comparisons.length, 0);
  await click(p, '生成对比');
  await see(p, /对比没生成完整/);
  await click(p, '生成对比');
  await see(p, /三次会，只换来/);
  assert.deepEqual(comparisons[1], { event: source, style: 'direct' });
  await shot(p, 'weekly-compare' + w);
  await click(p, '导出对比');
  await png(p);
  await p.keyboard.press('Escape');
  await click(p, '导出四版');
  await png(p, w === 390 ? 'weekly-export' : null);
  await click(p, '重新生成四版');
  await see(p, /已达到每小时/);
  await see(p, words[3]);
  await click(p, '我的偏好曲线');
  const range = p.getByRole('slider');
  await range.press('ArrowLeft');
  assert.equal(await range.getAttribute('aria-valuetext'), '2026-10-06');
  await click(p, '上个记录日');
  await see(p, '2026-10-05');
  await shot(p, 'weekly-chart' + w);
  await click(p, '导出偏好曲线');
  await png(p);
  console.log(
    'PASS weekly',
    w,
    'fixture: single retry, original source, like, compare failure, 429, slider, 3 PNGs',
  );
  await p.close();
}
async function history(browser, w) {
  const p = await page(browser, w);
  const members = [
    { userId: 'demo-one', displayName: '小余', archetypeName: '策划' },
    { userId: 'demo-two', displayName: '阿橘', archetypeName: '主编' },
  ];
  const history = [0, 1].map((i) => ({
    roomId: 'story' + i,
    endedAt: Date.now() - (i ? 6000000 : 2000),
    actCount: 3,
    members: i ? [...members].reverse() : members,
    recap: {
      headline: i ? '会议室里的最后一盏灯' : '猫打翻了第四杯咖啡',
      closer: '下次一定准点下班。',
      awards: [{ userId: 'demo-one', label: '最佳救场', line: '用一块饼干打破了沉默。' }],
    },
  }));
  let tries = 0;
  await p.route('**/api/squad/history/me', (r) =>
    ++tries === 1 ? r.abort() : r.fulfill({ json: { history } }),
  );
  await p.route('**/api/squad/stats/of/*', (r) =>
    r.fulfill({
      json: {
        stats: {
          totalSessions: 2,
          last7Days: 1,
          last30Days: 2,
          topCoMembers: [{ displayName: '小余', sharedSessions: 2 }],
        },
      },
    }),
  );
  await p.goto(base + '/squad-history');
  await click(p, '重试');
  await see(p, '一起演过 2 局');
  await shot(p, 'history-two' + w);
  await button(p, '查看成员 阿橘').first().click();
  await see(p, '常遇见的伙伴');
  await p.keyboard.press('Escape');
  await button(p, '查看回顾').last().click();
  await see(p, /房间已到期/);
  await see(p, /用一块饼干/);
  assert.equal(await button(p, /回到房间/).count(), 0);
  await shot(p, 'history-detail' + w);
  await p.keyboard.press('Escape');
  await button(p, '查看回顾').first().click();
  await button(p, /回到房间/).waitFor();
  await p.keyboard.press('Escape');
  console.log('PASS history', w, 'fixture: fetch retry, groups, stats, live and expired recap');
  await p.close();
}

async function main() {
  assert.equal(process.env.OZ_DISPOSABLE, '1', 'Run on a dedicated disposable database with OZ_DISPOSABLE=1');
  const cfg = await (await fetch(base + '/api/config')).json();
  assert(
    cfg.profile === 'local' && cfg.llm.keyMode === 'server' && cfg.llm.serverKeyConfigured === false,
    'expected local keyless instance',
  );
  const browser =
    process.env.OZ_BROWSER === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ channel: process.env.OZ_BROWSER || 'chrome' });
  try {
    for (const test of [room, pack, battle, write, weekly, history]) {
      if (process.argv[2] && !process.argv[2].split(',').includes(test.name)) continue;
      for (const w of (process.env.SIZES || '390 1360 320').split(' ').map(Number)) {
        try {
          await test(browser, w);
        } catch (e) {
          console.error(
            'FAIL',
            test.name,
            w,
            e.message.slice(0, 400),
            e.stack
              .split('\n')
              .filter((l) => l.includes('check-studio'))
              .slice(0, 2),
          );
          for (const c of browser.contexts())
            for (const p of c.pages())
              await p
                .screenshot({ path: path.join(dir, 'failure-' + test.name + w + '.jpg') })
                .catch(() => {});
          process.exitCode = 1;
          break;
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
