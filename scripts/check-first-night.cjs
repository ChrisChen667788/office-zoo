// Requires a disposable single-port server with no model keys. See docs/PLAY.md.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = 'http://127.0.0.1:' + Number(process.env.PORT || 45293);
const widths = [320, 390, 768, 1360];

async function run(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 500 ? 844 : 864 }, reducedMotion: 'reduce', locale: 'zh-CN',
  });
  const errors = [], games = [];
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('websocket', ws => ws.on('framesent', ({ payload }) => {
    if (typeof payload === 'string' && payload.startsWith('42["game:create"')) {
      const [, { playerCount, mode, companyPackId }] = JSON.parse(payload.slice(2));
      games.push({ playerCount, mode, companyPackId });
    }
  }));
  let checks = 0, likes = new Set(), failLike = false;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (url.pathname === '/api/llm/check') {
      checks++;
      return route.fulfill({ json: { ok: true, capability: {
        overall: 'pass', items: [{ id: 'connect', status: 'pass' }],
      } } });
    }
    if (url.pathname === '/api/talkshow/like-state') return route.fulfill({json:{liked:[...likes]}});
    if (url.pathname === '/api/talkshow/like') {
      if (failLike) return route.fulfill({status:503,json:{}});
      const { liked, scriptId } = route.request().postDataJSON();
      if (liked) likes.add(scriptId);
      else likes.delete(scriptId);
      return route.fulfill({json:{likes: Number(liked)}});
    }
    return route.continue();
  });
  const test = name => page.getByTestId(name);
  const button = name => page.getByRole('button', {name,exact:true});
  const focus = async locator => assert(await locator.evaluate(el => el === document.activeElement));
  const fits = async () => assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.goto(base);
  await test('quickstart-classic').waitFor();
  if (width < 500) {
    const pref = button('偏好设置');
    await pref.click();
    await page.locator('dialog select').waitFor();
    await page.keyboard.press('Escape');
    await focus(pref);
  }
  await button('设置对局').click();
  await button('12').click();
  await fits();
  await page.keyboard.press('Escape');
  await focus(button('设置对局'));
  await page.waitForFunction(()=>document.querySelector('[data-testid=quickstart-classic]')?.disabled===false);
  // Use a real websocket. A double tap must create one six-seat game even
  // after a different size was selected in the custom dialog.
  await page.waitForTimeout(450);
  await test('quickstart-classic').evaluate(el=>{el.click();el.click()});
  await page.waitForURL(/\/classic\/.+/);
  assert.deepEqual(games, [{playerCount:6,mode:'classic',companyPackId:undefined}]);
  assert.equal(await page.locator('dialog[open]').count(),0);
  const roster = page.getByRole('button',{name:/^查看在职名单/});
  await roster.click();
  await page.locator('.oz-rollcall').waitFor();
  assert.equal(await page.locator('.oz-rollcall li').count(),6);
  await fits();
  await page.keyboard.press('Escape');
  await focus(roster);
  const chat = page.getByRole('button',{name:/^前同事吐槽群/});
  await chat.click();
  const close = button('收起前同事吐槽群');
  await close.waitFor();
  await focus(close);
  await page.keyboard.press('Escape');
  await chat.waitFor();
  await focus(chat);
  console.log(width, 'PASS real six-seat creation, double activation, dialog focus');

  await page.goto(base + '/talkshow');
  const search = page.getByRole('searchbox');
  const only = button('只看喜欢');
  await page.locator('.oz-like').first().waitFor();
  await search.fill('zzzz');
  await button('清空搜索').click();
  await focus(search);
  await search.fill('zzzz');
  await search.press('Escape');
  assert.equal(await search.inputValue(),'');
  if (width<=768) {
    await button('更多话题').click();
    const last = page.locator('.oz-tags button[aria-pressed]').last();
    await last.click();
    await button('收起').click();
    assert(await last.isVisible());
    await button('全部').first().click();
  }
  await only.click();
  await button('清除筛选').click();
  const like = page.locator('.oz-like').first();
  await like.click();
  await only.click();
  await page.waitForFunction(()=>document.querySelectorAll('.oz-listen').length===1);
  await page.reload();
  await page.locator('.oz-like[aria-pressed=true]').waitFor();
  await only.click();
  failLike = true;
  await like.click();
  await page.getByText('喜欢未能保存',{exact:false}).waitFor();
  assert.equal(await page.locator('.oz-like[aria-pressed=true]').count(),1);
  await fits();
  console.log(width, 'PASS search, topics, liked-only, refresh, optimistic rollback (HTTP fixture)');

  await page.goto(base + '/settings');
  await page.locator('a[href="#memory"]').click();
  await page.locator('a[href="#memory"][aria-current=location]').waitFor();
  await page.locator('a[href="#model"]').click();
  const key = test('byok-key');
  await key.fill('fixture-example');
  await button('显示密钥').click();
  await test('byok-provider').selectOption({index:1});
  assert.equal(await key.getAttribute('type'),'password');
  assert.equal(await key.inputValue(),'');
  await test('byok-provider').selectOption('deepseek');
  await key.fill('fixture-example');
  await test('byok-check').click();
  await test('byok-save').waitFor();
  assert(await test('byok-save').isDisabled());
  await test('byok-remember').check();
  await test('byok-save').click();
  await page.reload();
  assert(await test('byok-remember').isChecked());
  await page.locator('.oz-advanced').click();
  await page.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowDown');
  await page.getByLabel('MiniMax 语音密钥').fill('dummy-voice');
  await test('byok-save').click();
  await fits();
  await page.reload();
  assert(await page.getByRole('radio',{name:/MiniMax/}).isChecked());
  assert.equal(checks,1);
  await page.goto(base);
  await test('quickstart-fired').waitFor();
  assert.equal(await test('quickstart-classic').count(),0);
  console.log(width,'PASS provider isolation, voice-only and storage-only changes, configured entry (HTTP fixture)');
  assert.deepEqual(errors,[]);
  await context.close();
}

(async()=>{
  const cfg = await (await fetch(base + '/api/config')).json();
  assert(cfg.profile==='local' && cfg.llm?.serverKeyConfigured===false && cfg.llm?.keyMode==='server',
    'Use an isolated local server without model credentials');
  const browser = await chromium.launch({channel:process.env.OZ_BROWSER || undefined});
  try { for(const width of widths) await run(browser, width); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
