// Test the actual self-contained HTML, with no server, account or audio.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
async function main() {
  const root = process.argv[2];
  assert(root, 'Usage: node scripts/check-preview.cjs <preview-directory>');
  const assets = JSON.parse(fs.readFileSync(path.join(root, 'offline-assets.json'), 'utf8'));
  assert(assets.length && assets.every((asset) => /\.(png|mp4)$/.test(asset)));
  const url = pathToFileURL(path.resolve(root, 'play.html')).href;
  const browser = await chromium.launch({ channel: process.env.OZ_BROWSER || 'chrome' });
  try {
    for (const width of [1440, 390]) {
      const mobile = width === 390;
      const p = await browser.newPage({
        viewport: { width, height: mobile ? 844 : 900 },
        hasTouch: mobile,
        offline: true,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('request', (r) => {
        if (/^https?:/.test(r.url())) errors.push('unexpected remote request');
      });
      p.setDefaultTimeout(8000);
      const open = async (query) => {
        await p.goto(url + '?view=still&' + query);
        await p.locator('main.ozHero').waitFor();
      };
      const tap = async (name) => {
        const button = p.getByRole('button', { name, exact: true });
        if (mobile) await button.tap();
        else await button.press('Enter');
      };
      const check = async () => {
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        assert.equal(await p.locator('audio[src]').count(), 0);
      };
      await open('seed=68');
      await tap('查简宁');
      await tap('证据不足');
      await tap('确认保留判断');
      await p.locator('summary').filter({ hasText: '换一条录像' }).click();
      await tap('带着这条假设复查');
      await p
        .getByText(/换线复查/)
        .first()
        .waitFor();
      await check();
      await open('start=bus');
      await tap('站着聊，先看排班表');
      await tap('把原表给我看看');
      await tap('补上统计缺项');
      await tap('请他先撤回申请');
      await p.getByText('申请已经撤回', { exact: true }).waitFor();
      await check();
      await open('start=stage');
      await tap('下一拍');
      await p.getByText('我们公司，每天一到六点，第一个下班的，', {exact:true}).waitFor();
      await tap('下一拍');
      await p.getByText('是会议室那盏灯。', {exact:true}).waitFor();
      await tap('下一拍');
      await p.getByText('2 / 51 句', { exact: true }).waitFor();
      await tap('逐句台本');
      await tap('双稿排练');
      await p.locator('#rh-a').fill('灯也该歇一歇。');
      await p.locator('#rh-b').fill('等灯先下班。');
      await tap('采用乙稿');
      await p.getByRole('button',{name:'撤回选择',exact:true}).waitFor();
      await check();
      assert.deepEqual(errors, []);
      console.log(width, 'passed: investigate, revisit, withdraw, cue, select, no audio or network');
      await p.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
