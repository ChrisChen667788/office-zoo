// OZ_DUET=1 node --import tsx scripts/check-stage-track.cjs
const assert = require('node:assert/strict'),
  fs = require('node:fs');
const { pack, edit, unpack } = require('../packages/client/src/first-show/rehearsal.ts');
module.exports = async ({ p, base, key, width, errors, use, snap, audio }) => {
  const submitted = [];
  p.on('request', (r) => {
    if (r.method() !== 'GET' || /rehearsalX/.test(r.url())) submitted.push(r.method());
  });
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const dialog = p.locator('dialog.ozRehearse');
  const a = p.getByLabel('甲稿', { exact: true }),
    b = p.getByLabel('乙稿', { exact: true });
  const jump = p.getByLabel('选择排练拍');
  const transfer = async (text) =>
    dialog
      .locator('input[type=file]')
      .setInputFiles({ name: 'pair.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const save = async (name) => {
    const receipt = p.waitForEvent('download');
    await use(btn(name));
    const file = await receipt;
    return fs.readFileSync(await file.path(), 'utf8');
  };
  await p.goto(base + '/talkshow/ugc', { waitUntil: 'domcontentloaded' });
  const link = p.getByRole('link', { name: /双稿排练/ });
  await link.waitFor();
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  await p.goto(new URL(await link.getAttribute('href'), base).href);
  await use(btn('双稿排练'));
  await dialog.waitFor();
  await jump.selectOption('14');
  const one = '我算过了，每九分钟，',
    two = '我掐了表。九分钟，';
  await a.fill('rehearsalX');
  await a.press('f');
  assert.equal(await a.inputValue(), 'rehearsalXf');
  assert.equal(await p.evaluate(() => !!document.fullscreenElement), false);
  await a.fill(one);
  await transfer(pack(edit({}, 14, 'a', two)));
  await use(btn('并入乙稿'));
  await btn('采用乙稿').waitFor();
  assert.equal(await a.inputValue(), one);
  assert.equal(await b.inputValue(), two);
  assert(await btn('导出选稿').isDisabled());
  await dialog.evaluate((el) => (el.scrollTop = 0));
  await snap('pair');
  const metrics = await dialog.evaluate((d) => ({
    header: d.querySelector('header').offsetHeight,
    spill: d.scrollWidth - d.clientWidth,
    target: Math.min(
      ...Array.from(d.querySelectorAll('button,select,textarea')).map((el) => el.offsetHeight),
    ),
    active: d.contains(document.activeElement),
  }));
  assert.equal(metrics.spill, 0);
  assert.equal(metrics.active, true);
  assert(metrics.header <= 64);
  assert(metrics.target >= 44);
  const conflict = await save('保存双稿');
  assert.deepEqual(unpack(conflict)[14], { a: one, b: two });
  await use(btn('采用乙稿'));
  const proposal = JSON.parse(await save('导出选稿'));
  assert.deepEqual(proposal.rows, [{ id: 'stage-12-1', proposed: two }]);
  await use(btn('撤回选择'));
  await use(btn('采用甲稿'));
  await b.fill('重写这一拍。');
  assert(await btn('导出选稿').isDisabled());
  await transfer('{"rows":[]}');
  await dialog.getByText(/无法导入/).waitFor();
  assert.equal(await b.inputValue(), '重写这一拍。');
  await transfer(conflict);
  assert.equal(await btn('替换两稿').count(), 0);
  await use(btn('并入乙稿'));
  await dialog.getByText(/均未覆盖/).waitFor();
  assert.equal(await b.inputValue(), '重写这一拍。');
  await save('保存双稿');
  await transfer(conflict);
  await btn('取消导入').waitFor();
  assert.equal(await btn('替换两稿').count(), 0);
  await use(btn('取消导入'));
  await use(btn('已确认双稿文件'));
  await transfer(conflict);
  await use(btn('替换两稿'));
  assert.equal(await b.inputValue(), two);
  await use(btn('同句 · 第 16 拍'));
  assert.equal(await jump.inputValue(), '15');
  await use(btn('下一待定'));
  assert.equal(await jump.inputValue(), '14');
  await btn('回听原声').scrollIntoViewIfNeeded();
  await use(btn('回听原声'));
  await p.waitForFunction(() => {
    let a = document.querySelector('.ozShow audio');
    return a && !a.paused && a.currentTime > 33 && a.currentTime < 36.1;
  });
  await p.waitForFunction(() => document.querySelector('.ozShow audio').paused);
  const end = await audio.evaluate((el) => el.currentTime);
  assert(end > 35 && end < 36.32, 'unexpected stop ' + end);
  await a.focus();
  await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await p.waitForFunction(() => document.activeElement?.textContent === '双稿排练');
  await use(btn('蓝页疑案'));
  await use(btn('单口剧场'));
  await use(btn('双稿排练'));
  assert.equal(await a.inputValue(), one);
  assert.equal(await b.inputValue(), two);
  assert.deepEqual(errors, []);
  assert.deepEqual(submitted, []);
  console.log(
    'PASS',
    key,
    JSON.stringify({
      metrics,
      conflict: true,
      wrongFile: true,
      roundtrip: true,
      remount: true,
      keyboard: true,
      submitted: 0,
      end,
    }),
  );
};
