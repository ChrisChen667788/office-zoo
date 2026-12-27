// Built client and a disposable loopback game server. No provider or account.
// The last scenario substitutes a BYOK config without creating a room.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const base = 'http://127.0.0.1:' + Number(process.env.PORT || 45293);
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'oz-board-'));
const errors = [];
async function visit(browser, size, hosted = false) {
  const [width, height] = size;
  const page = await browser.newPage({
    viewport: {width, height}, hasTouch: width < 780, deviceScaleFactor: width < 500 ? 2 : 1,
    reducedMotion: width === 1360 ? 'no-preference' : 'reduce', locale: 'zh-CN',
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  const created = [], states = [];
  await page.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== base) return r.abort();
    if (hosted && url.pathname === '/api/config') {
      return r.fulfill({json:{profile:'hosted', llm:{keyMode:'byok',serverKeyConfigured:false}}});
    }
    return r.continue();
  });
  page.on('websocket', ws => {
    ws.on('framesent', ({payload}) => {
      if (typeof payload !== 'string' || !payload.startsWith('42["game:create"')) return;
      const [, {playerCount,mode}] = JSON.parse(payload.slice(2));
      created.push({playerCount,mode});
    });
    ws.on('framereceived', ({payload}) => {
      if (typeof payload !== 'string' || !payload.startsWith('42["game:state"')) return;
      const state = JSON.parse(payload.slice(2))[1];
      if (state.players?.length) states.push(state);
    });
  });
  const shot = async tag => {
    await page.waitForTimeout(220);
    await page.screenshot({path:path.join(out, tag+'.jpg'),quality:93, scale:'css'});
  };
  const button = name => page.getByRole('button', {name,exact:true});
  return {page, created, states, shot, button};
}

async function checkLayout(page) {
  // Wait for the reticle, the second canvas and the dock to share a frame.
  await page.waitForFunction(() => {
    const c = document.querySelector('.oz-board-focus canvas');
    return c && c.getContext('2d').getImageData(56,56,1,1).data[3] > 0;
  });
  const report = await page.evaluate(() => {
    const $ = s => document.querySelector(s);
    const map = $('.gamemap-canvas-responsive').getBoundingClientRect();
    const card = $('.oz-board-focus').getBoundingClientRect();
    const chat = $('.ghost-chat-panel-anchor>button').getBoundingClientRect();
    const stage = $('.game-stage').getBoundingClientRect();
    const ctl = $('.oz-board-focus button');
    const btn = ctl.getBoundingClientRect();
    const state = $('.oz-board-focus [data-speaking]');
    const c = $('.gamemap-canvas-responsive');
    const pixels = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let mint = 0;
    for (let i=0; i<pixels.length; i+=4) {
      if (pixels[i]===133 && pixels[i+1]===224 && pixels[i+2]===194) mint++;
    }
    return {
      mint, gap:Math.round(card.top-map.bottom), gutter:Math.round(chat.left-card.right),
      bottom:Math.round(stage.bottom-card.bottom), overflow:document.documentElement.scrollWidth-innerWidth,
      clipped:state.scrollWidth > state.clientWidth,
      visible:ctl.contains(document.elementFromPoint(btn.x+22,btn.y+22)),
      touch:Math.min(btn.height,btn.width,chat.width,chat.height),
      aspect:map.width/map.height,
    };
  });
  assert(report.mint>60 && report.gap>=0 && report.gutter>=0 && report.bottom>=0 &&
    report.overflow<=0 && !report.clipped && report.visible && report.touch>=44 &&
    Math.abs(report.aspect - 900/550)<.04, JSON.stringify(report));
  return report;
}

async function run(browser, count, width, height) {
  const dual = count === 8;
  const { page, created, states, shot, button } = await visit(browser, [width,height]);
  const mode = dual ? 'dual' : 'classic';
  const key = mode + count + '-' + width;
  const roster = page.locator('.oz-roster-open');
  const rows = page.locator('.oz-rollcall button');
  const trigger = page.locator('[data-mode-enter='+mode+']');
  const focus = page.locator('.oz-board-focus');
  const activate = el => width<780 ? el.tap() : el.press('Enter');
  try {
    await page.goto(base);
    await page.locator('[data-testid=quickstart-classic]:enabled').waitFor();
    if (dual) assert.match(await trigger.innerText(), /预设台词/);
    await activate(trigger);
    if (!dual) {
      await activate(button(String(count)));
      await activate(button('用预设台词开局'));
    }
    await page.locator('.oz-roster-open:enabled').waitFor();
    assert.deepEqual(created,[{mode,playerCount:count}]);
    assert.equal(states[0]?.players.length,count);
    await page.locator('.oz-trial-badge').waitFor({state:'attached'});
    assert.equal(await page.getByTestId('llm-issue-toast').isVisible(),false);
    if (dual) {
      assert.equal(states[0].mode,'dual');
      for (const id of ['a','b']) assert.equal(states[0].players.filter(p=>p.companyId===id).length,4);
      await page.locator('.oz-dual-balance').waitFor();
    }
    await activate(roster);
    await page.locator('.oz-rollcall button:enabled').first().waitFor();
    assert.equal(await rows.count(),count);
    assert(await rows.evaluateAll(els=>els.every(e=>e.offsetHeight>=44 && e.scrollWidth<=e.clientWidth)));
    if (dual) assert.equal(await page.locator('.oz-rollcall [data-company]').count(),8);
    await shot(key+'-roster');
    const index = width>780 ? 0 : count-1;
    const name = await rows.nth(index).locator('strong').innerText();
    if (width>780) {
      await page.keyboard.press('Tab');
      assert(await rows.first().evaluate(e=>document.activeElement===e));
      await page.keyboard.press('Enter');
    } else await activate(rows.nth(index));
    await focus.waitFor();
    assert.equal(await focus.locator('strong').innerText(),name);
    assert(await roster.evaluate(e=>document.activeElement===e));
    const reports = [await checkLayout(page)];
    await shot(key+'-follow');
    if (width<500) {
      await page.setViewportSize({width:height,height:width});
      await page.waitForTimeout(350);
      reports.push(await checkLayout(page));
      await shot(key+'-rotate');
      await page.getByRole('button',{name:/^前同事吐槽群/}).tap();
      await button('收起前同事吐槽群').waitFor();
      await shot(key+'-chat');
      assert(await button('收起前同事吐槽群').evaluate(e=>document.activeElement===e));
      await page.keyboard.press('Escape');
      await page.locator('.ghost-chat-panel-anchor>button').waitFor();
      await page.setViewportSize({width,height});
    }
    await activate(roster);
    assert.equal(await rows.nth(index).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert(await focus.isVisible());
    await activate(roster);
    const other = rows.nth(index ? 0 : 1);
    const replacement = await other.locator('strong').innerText();
    await activate(other);
    assert.equal(await focus.locator('strong').innerText(),replacement);
    if (width>780) await page.keyboard.press('Escape');
    else await activate(button('取消地图定位'));
    await focus.waitFor({state:'detached'});
    assert(await roster.evaluate(e=>document.activeElement===e));
    assert.equal(created.length,1);
    console.log(key, 'PASS',JSON.stringify(reports));
  } catch (e) { console.error(e.message, errors); await shot(key+'-error'); throw e; }
  finally { await page.close(); }
}

async function hosted(browser) {
  const {page, created} = await visit(browser,[390,844],true);
  await page.goto(base);
  await page.locator('[data-mode-enter=dual]:enabled').waitFor();
  assert.equal(await page.getByTestId('quickstart-classic').count(),0);
  await page.locator('[data-mode-enter=dual]').tap();
  await page.getByTestId('model-settings').waitFor();
  assert.deepEqual(created,[]);
  await page.close();
  console.log('hosted BYOK config fixture PASS no creation');
}

(async()=>{
  const cfg = await (await fetch(base+'/api/config')).json();
  assert(cfg.profile==='local' && cfg.llm?.serverKeyConfigured===false && cfg.llm?.keyMode==='server',
    'Use a disposable local server with no provider credentials');
  const browser = await chromium.launch({channel:process.env.OZ_BROWSER || undefined});
  console.log('Screenshots',out);
  try {
    for (const dims of [[12,390,844],[8,320,660],[6,1360,850],[9,768,1024]]) await run(browser,...dims);
    await hosted(browser);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
