// OZ_FORK=1 node --import tsx scripts/check-stage-track.cjs
const assert = require('node:assert/strict');
module.exports = async ({ p, base, key, errors, use, snap }) => {
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const desk = p.locator('[data-desk]');
  const counts = async () =>
    desk.evaluate((d) => [d.dataset.sent, d.dataset.practice, d.dataset.round].map(Number));
  await p.goto(base + '/talkshow/first?cut=1', { waitUntil: 'domcontentloaded' });
  await use(btn('查简宁'));
  await use(btn('查小明'));
  const submit = async () => {
    await use(btn('证据不足'));
    await use(btn('确认保留判断'));
  };
  await submit();
  assert.deepEqual(await counts(), [1, 0, 1]);
  if (process.env.OZ_BASELINE === '1') {
    await snap('review');
    return console.log('baseline', key);
  }
  const fork = p.locator('.ozFork');
  await use(fork.locator('summary'));
  const pick = p.getByLabel('推演第二查');
  assert.equal(await pick.inputValue(), '1');
  assert.equal(await pick.locator('option').count(), 5);
  await pick.focus();
  await pick.selectOption('3');
  assert.equal(await fork.locator('.ozPath').count(), 2);
  await fork.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await snap('review');
  const metrics = await fork.evaluate((d) => ({
    spill: document.documentElement.scrollWidth - innerWidth,
    min: Math.min(...[...d.querySelectorAll('summary,button,select')].map((v) => v.offsetHeight)),
    clipped: d.scrollWidth - d.clientWidth,
  }));
  assert(metrics.spill <= 0 && metrics.clipped === 0 && metrics.min >= 44, JSON.stringify(metrics));
  assert.deepEqual(await counts(), [1, 0, 1]);
  await use(btn('带着这条假设复查'));
  await p.getByText(/准备核对前台的简宁/).waitFor();
  assert.equal(await btn('前台').getAttribute('aria-pressed'), 'true');
  assert.equal(
    await p.locator('.ozBallot').getAttribute('aria-label'),
    '指认换页人或保留判断，已查 1 次',
  );
  await use(btn('查阿强'));
  await submit();
  await p.getByText(/后来改查了前台的阿强/).waitFor();
  assert.deepEqual(await counts(), [1, 1, 1]);
  await snap('recheck');
  await use(btn('再来一局'));
  assert.deepEqual(await counts(), [1, 1, 2]);
  assert.equal(await p.locator('.ozFork, .ozBallot').count(), 0);
  assert.equal(await p.getByText(/准备核对|你打算查/).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS',
    key,
    JSON.stringify({ metrics, practice: 1, newDeals: 1, leaked: false, autocheck: false }),
  );
};
