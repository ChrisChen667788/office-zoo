// Run against an isolated production build, never a shared room or a hosted service.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const port = Number(process.env.PORT || 3100);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const root = 'http://127.0.0.1:' + port;
async function main() {
  const cfg = await (await fetch(root + '/api/config', { redirect: 'error' })).json();
  assert(
    cfg.profile === 'local' && cfg.llm.serverKeyConfigured === false,
    'Use a disposable local service without a provider',
  );
  const browser = await chromium.launch({ channel: process.env.OZ_BROWSER || 'chrome' });
  try {
    const rows = [];
    for (let i = 0; i < 5; i++)
      for (const lite of i % 2 ? [true, false] : [false, true]) {
        const page = await browser.newPage({
          viewport: { width: 1440, height: 900 },
          deviceScaleFactor: 1.5,
          locale: 'zh-CN',
        });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('**/*', (route) =>
          route
            .request()
            .url()
            .startsWith(root + '/')
            ? route.continue()
            : route.abort(),
        );
        await page.goto(root + (lite ? '/?lite=1' : '/'));
        await page.getByTestId('quickstart-classic').waitFor();
        await page.waitForTimeout(2500);
        assert.equal(await page.getByTestId('lite-switch').getAttribute('aria-pressed'), String(lite));
        const bodies = await page.evaluate(() =>
          [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
            .filter((e) => e.name.startsWith(location.origin + '/') && !e.name.includes('/socket.io/'))
            .map((e) => e.encodedBodySize),
        );
        assert.deepEqual(errors, []);
        rows.push({ i, lite, count: bodies.length, bytes: bodies.reduce((a, b) => a + b, 0) });
        await page.close();
      }
    function median(lite, key) {
      return rows
        .filter((x) => x.lite === lite)
        .map((x) => x[key])
        .sort((a, b) => a - b)[2];
    }
    console.log(
      JSON.stringify(
        {
          chrome: browser.version(),
          rows,
          median: [false, true].map((lite) => ({
            lite,
            bytes: median(lite, 'bytes'),
            count: median(lite, 'count'),
          })),
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
