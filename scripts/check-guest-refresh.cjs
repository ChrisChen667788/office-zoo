const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');

const { chromium, webkit } = require('playwright'),
  { Server } = require('socket.io');
const dir = process.env.OZ_DIST || path.resolve(__dirname, '../packages/client/dist');
assert(fs.existsSync(path.join(dir, 'index.html')), 'Run npm run build first');
const out = process.env.OUT;
console.log('Screenshots', out);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const asset = /^\/(classic|immersive)\//.test(url.pathname) ? '/index.html' : url.pathname;
  const filename = path.resolve(dir, '.' + asset);
  if (asset.startsWith('/api/')) {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(
      asset === '/api/config'
        ? JSON.stringify({
            profile: 'local',
            llm: { keyMode: 'server', serverKeyConfigured: false },
          })
        : '{}',
    );
  }
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
  }[path.extname(asset)];
  if (
    !mime ||
    !filename.startsWith(dir + path.sep) ||
    !fs.existsSync(filename) ||
    !fs.statSync(filename).isFile()
  ) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'content-type': mime });
  fs.createReadStream(filename).pipe(res);
});
const io = new Server(server, { serveClient: false }),
  rooms = new Map();
const names = [
  '小吴',
  '林可',
  '周屿',
  '乔安',
  '贺朗',
  '罗莉',
  '姜姐',
  '老余',
  '阿力',
  '马文',
  '小雨',
  '莫平',
];
const locations = [
  '会议室',
  '茶水间',
  '开放工区',
  'HR办公室',
  '服务器机房',
  '监控室',
  '文印室',
  '产品部',
  '老板办公室',
  '电梯间',
  '开放工区',
  '老板办公室',
];
const players = names.map((name, i) => ({
  id: 'player_' + i,
  name,
  isAlive: true,
  team: 'cat',
  role: 'villager_cat',
  tasksCompleted: 1,
  totalTasks: 5,
  position: { room: locations[i], x: 60 + 65 * i, y: 170 + 60 * (i % 3) },
}));
const shots = process.env.OUT;
let queries = [],
  messages = [];
io.on('connection', (s) => {
  const enter = (id) => {
    rooms.set(id, s);
    s.emit('game:state', {
      id,
      gameId: id,
      players,
      phase: 'discussion',
      round: 2,
      mode: 'classic',
      taskProgress: 20,
      votes: {},
      ghostVotes: {},
      winner: null,
    });
  };
  s.on('game:start', enter);
  s.on('game:join', enter);
  s.on('game:claim_role', ({ roleId }) => s.emit('game:role_claim_result', { ok: true, roleId }));
  s.on('game:check_guest', (msg, ack) => {
    queries.push(msg);
    if (queries.length > 1) ack('received');
  });
  s.on('game:human_speech', (msg) => {
    messages.push(msg);
    if (messages.length === 1) return;
    if (messages.length === 2) {
      s.emit('game:human_speech_result', { gameId: msg.gameId, receipt: 'wrong', ok: true });
      return;
    }
    s.emit('game:human_speech_result', { gameId: msg.gameId, receipt: msg.receipt, ok: true });
  });
});
async function run(engine, width, height, base) {
  messages = [];
  queries = [];
  const b = await engine.launch(
    engine === chromium
      ? { channel: 'chrome' }
      : process.env.OZ_WK
        ? { executablePath: process.env.OZ_WK }
        : {},
  );
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: width < 500,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
  });
  let errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    const id = 'desk' + width;
    p.setDefaultTimeout(14000);
    await p.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
    await p.goto(base + '/classic/' + id, { waitUntil: 'domcontentloaded', timeout: 150000 });
    const open = p.locator('.oz-guest>button'),
      inp = p.locator('.oz-guest-compose input'),
      status = p.locator('.oz-guest-caption [role=status]');
    const send = () => (width === 390 ? p.locator('.oz-guest-submit').tap() : inp.press('Enter'));
    await open.waitFor();
    await open.click();
    if (!process.env.OZ_BASELINE) {
      const imports = p.locator('.oz-join .oz-import');
      await imports.waitFor();
      assert.equal(await imports.locator('article').count(), 0);
      assert.equal(messages.length, 0);
    }
    await p.locator('.oz-join-options button:enabled').first().press('Enter');
    await inp.waitFor();
    const line = '我只看到了时间。';
    await inp.fill(line);
    await send();
    await p.waitForTimeout(320);
    assert.equal(messages.length, 1);
    const read = () => p.evaluate(() => sessionStorage.getItem('oz:check-last:v1'));
    const snap = async (label) =>
      p.screenshot({
        path: path.join(shots, 'guest-' + label + width + '.jpg'),
        quality: 92,
        animations: 'disabled',
      });
    const before = !!process.env.OZ_BASELINE;
    const saved = await read();
    if (!before) {
      assert(saved && !saved.includes(line));
      assert.deepEqual(Object.keys(JSON.parse(saved)).sort(), ['at', 'id', 'room', 'round']);
    }
    await p.reload({ waitUntil: 'domcontentloaded' });
    await open.waitFor();
    const receipt = p.locator('.oz-receipt');
    const shown = (text) => receipt.getByRole('status').filter({ hasText: text }).waitFor();
    if (before) {
      await p.waitForTimeout(600);
      assert.equal(await receipt.count(), 0);
      await snap('restored');
      console.log('BASELINE', width, 'missing receipt');
      return;
    }
    await shown('上次发言待确认');
    assert.equal(await inp.count(), 0);
    assert.equal(queries.length, 0);
    assert.equal(messages.length, 1);
    const only = receipt.getByRole('button', { name: '只查回执' });
    const metrics = await receipt.evaluate((el) => ({
      spill: Math.max(el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - innerWidth),
      min: Math.min(...Array.from(el.querySelectorAll('button'), (e) => e.getBoundingClientRect().height)),
    }));
    const measure = async () => {
      const gap = await receipt.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const board = document.querySelector('.game-layout-row').getBoundingClientRect();
        const guest = document.querySelector('.oz-guest>button').getBoundingClientRect();
        return Math.floor(Math.min(r.top - board.bottom, guest.top - r.bottom));
      });
      assert(gap >= 0, 'overlap ' + gap);
      return gap;
    };
    metrics.gap = await measure();
    assert(metrics.spill <= 1 && metrics.min >= 44);
    await snap('restored');
    await (width < 500 ? only.tap() : only.press('Enter'));
    await shown('暂时查不到');
    await snap('legacy');
    assert.equal(await read(), saved);
    await only.press('Enter');
    await shown('已送达本桌');
    assert.equal(await read(), null);
    assert.equal(messages.length, 1);
    assert.deepEqual(
      queries,
      [1, 2].map(() => ({ gameId: id, receipt: messages[0].receipt, round: 2 })),
    );
    await measure();
    await snap('success');
    await receipt.getByRole('button', { name: '发言回执' }).press('Enter');
    const dialog = p.getByRole('dialog', { name: '发言回执' });
    await dialog.waitFor();
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      dialog.getByRole('button', { name: '下载匿名记录' }).click(),
    ]);
    const text = fs.readFileSync(await download.path(), 'utf8');
    assert(!text.includes(line) && !text.includes(id) && !text.includes(messages[0].receipt));
    const downloaded = JSON.parse(text);
    assert.equal(downloaded.events.filter((row) => row.state === 'restored').length, 1);
    const panel = dialog.locator('.oz-import');
    const pick = async (raw) =>
      panel.locator('input[type=file]').setInputFiles({
        name: 'not-a-room-id.json',
        mimeType: 'application/json',
        buffer: Buffer.from(raw),
      });
    const item = panel.locator('article');
    const make = (...states) =>
      JSON.stringify({
        format: 'oz-guest-1',
        events: states.map((state, i) => ({ step: i + 1, second: i * 3, state, focus: 'entry' })),
      });
    await pick(text);
    await item.first().waitFor();
    await pick(text);
    await panel.getByText(/相同步骤/).waitFor();
    assert.equal(await item.count(), 1);
    await pick(JSON.stringify({ ...downloaded, room: id, text: line }));
    await panel.getByText(/未导入/).waitFor();
    assert.equal(await item.count(), 1);
    assert(!(await panel.innerText()).includes(id));
    await pick(make('unsent'));
    await item.nth(1).waitFor();
    await pick(make('sent', 'offline', 'joined', 'check', 'unknown'));
    await item.nth(2).waitFor();
    await panel.getByText(/已满/).waitFor();
    await item.nth(1).locator('summary').press('Enter');
    await item.nth(1).getByText('发送 0').waitFor();
    assert.equal(await read(), null);
    await panel.locator('article').first().scrollIntoViewIfNeeded();
    await snap('compare');
    if (width === 1360) {
      const zoom = await p.addStyleTag({ content: 'html {zoom:2}' });
      await item.nth(1).getByRole('button').focus();
      await snap('zoom');
      assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      await zoom.evaluate((el) => el.remove());
    }
    const size = await dialog.evaluate((el) => ({
      spill: el.scrollWidth - el.clientWidth,
      min: Math.min(
        ...[...el.querySelectorAll('button,summary')]
          .filter((b) => b.offsetWidth)
          .map((b) => Math.min(b.offsetWidth, b.offsetHeight)),
      ),
    }));
    assert(size.spill <= 1 && size.min >= 44, JSON.stringify(size));
    await item.nth(1).getByRole('button').press('Enter');
    assert.equal(await item.count(), 2);
    assert(
      await panel
        .locator('button')
        .first()
        .evaluate((el) => el === document.activeElement),
    );
    await pick(' '.repeat(8300));
    await panel.getByText(/未导入/).waitFor();
    await pick(make('unsent'));
    await item.nth(2).waitFor();
    assert.equal(messages.length, 1);
    assert.equal(queries.length, 2);
    assert.equal(await dialog.locator('main > strong').innerText(), '已送达本桌');
    console.log(
      'COMPARE',
      width,
      size,
      '3 isolated traces, no duplicate, invalid and oversize rejected, no write',
    );
    await p.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.activeElement === document.querySelector('.oz-receipt>button'));
    const seed = () => p.evaluate((raw) => sessionStorage.setItem('oz:check-last:v1', raw), saved);
    await seed();
    await p.reload();
    await shown('上次发言待确认');
    await receipt.getByRole('button', { name: '发言回执' }).press('Enter');
    await dialog.waitFor();
    assert.equal(await item.count(), 0);
    await dialog.getByRole('button', { name: '清空记录' }).click();
    assert.equal(await read(), null);
    await p.keyboard.press('Escape');
    await seed();
    await p.reload();
    await shown('上次发言待确认');
    rooms.get(id).emit('game:state', {
      id,
      gameId: id,
      players,
      phase: 'discussion',
      round: 3,
      mode: 'classic',
      taskProgress: 30,
      votes: {},
      ghostVotes: {},
      winner: null,
    });
    await shown('已换轮');
    assert.equal(await read(), null);
    assert.equal(queries.length, 2);
    assert.equal(messages.length, 1);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      width,
      metrics,
      'reload, legacy timeout, no resubmit, no role, anonymous file, focus, clear and advance',
    );
  } catch (e) {
    console.error('FAIL', width, e);
    await p.screenshot({ path: path.join(shots, 'guest-failure' + width + '.jpg') });
    throw e;
  } finally {
    await b.close();
  }
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const args of [
      [chromium, 1360, 900],
      [webkit, 390, 844],
      [chromium, 768, 1024],
      [chromium, 844, 390],
      [chromium, 320, 640],
    ])
      await run(...args, base);
  } finally {
    await new Promise((r) => io.close(r));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
