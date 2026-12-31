// Offline browser check for the built client. See docs/CLASSIC_READER.md.
// Socket events are synthetic. The HTTP stub deliberately returns an empty
// daily spotlight to catch lobby crashes when exiting a game.
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');

const { chromium } = require('playwright'),
  { Server } = require('socket.io');
const dir = path.resolve(__dirname, '../packages/client/dist');
assert(fs.existsSync(path.join(dir, 'index.html')), 'Run npm run build first');
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'office-zoo-reader-'));
console.log('Screenshots', out);
const image = (name) => path.join(out, name + '.jpg');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const asset = /^\/(classic|immersive)\//.test(url.pathname) ? '/index.html' : url.pathname;
  const filename = path.resolve(dir, '.' + asset);
  if (asset.startsWith('/api/')) {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(
      asset === '/api/config'
        ? JSON.stringify({ profile: 'local', llm: { keyMode: 'server', serverKeyConfigured: false } })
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
let unexpectedCreates = 0;
// Delay the namespace acknowledgement after transport recovery. The
// manager's reconnect callback can fire before the socket has its id.
let boardStarts = 0, boardJoins = 0;
io.use((s,next) => {
  if (s.handshake.headers['x-oz-board'] && boardJoins) setTimeout(next, 300);
  else next();
});
io.on('connection', (s) =>
  s
    .on('game:create', () => { unexpectedCreates++; })
    .on('game:join', (game) => {
      if (game === 'board-recovery') boardJoins++;
      rooms.set(game, s);
    })
    .on('game:start', (game) => {
      if (game === 'board-recovery') boardStarts++;
      rooms.set(game, s);
    }),
);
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
const lines = [
  '上周五，会议室的白板上只写了两个字，散会。',
  '投影仪都关了，谁又把灯打开了？',
  '我走的时候，茶水间还有两个人。',
  '打卡记录里只写着谁出门，可没说谁回来。',
  '电梯响了两次。第一次下楼，第二次谁按的？',
  '我回来拿伞时，看见小吴站在电梯口。',
  '我看过排班表。小吴那天不值班，为什么会在这里？',
  '保安说，进门的是个送咖啡的。',
  '我点的是热拿铁，送来的却是冰的。',
  '那杯咖啡送到前台，是在下午四点。',
  '窗户一直没关，杯子早就凉透了。',
  '下班前，我把那把伞挂回门口。',
];
const run = async (browser, base, width, height, reduce = false) => {
  const gameId = 'desk' + width + 'x' + height;
  const c = await browser.newContext({
    viewport: { width, height },
    locale: 'zh-CN',
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  await c.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
  const p = await c.newPage(),
    errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 250)));
  p.setDefaultTimeout(5200);
  await p.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined });
  });
  await p.goto(base + '/classic/' + gameId);
  for (let t = 0; t < 65 && !rooms.has(gameId); t++) await p.waitForTimeout(100);
  const socket = rooms.get(gameId);
  assert(socket, JSON.stringify(errors));
  const emit = (event, v) => socket.emit(event, v);
  const state = (round, phase = 'discussion') =>
    emit('game:state', {
      gameId,
      id: gameId,
      players,
      phase,
      round,
      mode: 'classic',
      taskProgress: 20,
      votes: {},
      ghostVotes: {},
      winner: null,
    });
  const msg = (i, text = lines[i], ref) => ({
    playerId: players[i].id,
    playerName: names[i],
    team: 'cat',
    text,
    ...(ref === undefined
      ? {}
      : {
          evidence: [
            {
              refToPlayerId: players[ref].id,
              refToPlayerName: names[ref],
              refToTextSnippet: lines[ref].slice(0, 12) + '…',
              kind: 'mention',
            },
          ],
        }),
  });
  const event = (i) =>
    emit('game:cross_action', {
      kind: 'poach_failed',
      text: '第 ' + i + ' 条记录 · 会议室门已关闭',
      targetName: '小吴',
    });
  const say = (...xs) => emit('game:speech', msg(...xs));
  const feed = p.locator('.oz-event-list'),
    speech = p.locator('.oz-speech-list');
  const loc = (i) => p.locator('[data-speech-player="player_' + i + '"]').first();
  const pos = async (l) => l.evaluate((el) => el.scrollTop);
  const offset = async (l) =>
    l.evaluate(
      (el) => el.getBoundingClientRect().top - el.closest('.oz-speech-list').getBoundingClientRect().top,
    );
  const settle = async (ms = 130) => p.waitForTimeout(ms);
  const screen = async (tag) => p.screenshot({ path: image(gameId + '-' + tag), quality: 87 });
  try {
    state(1);
    emit('game:phase_change', { phase: 'discussion', round: 1 });
    await feed.waitFor();
    for (let i = 0; i < 30; i++) event(i);
    for (let i = 0; i < 5; i++) say(i, lines[i] + ' 先别着急，再听听其他人的说法。');
    await loc(4).waitFor({ state: 'attached' });
    await settle(800);
    await feed.evaluate((e) => (e.scrollTop = 64));
    await speech.evaluate((e) => (e.scrollTop = e.scrollHeight - e.clientHeight - 4));
    await settle();
    const logBefore = await pos(feed),
      speechBefore = await pos(speech),
      anchor = await offset(loc(0));
    await screen('reading');
    event(30);
    say(5, lines[5], 0);
    await loc(5).waitFor({ state: 'attached' });
    await settle(260);
    const logAfter = await pos(feed),
      kept = await loc(0).count(),
      delta = kept ? (await offset(loc(0))) - anchor : null;
    console.log(gameId, { logBefore, logAfter, speechBefore, kept, delta, errors });
    await screen('incoming');

    assert.equal(logAfter, logBefore);
    assert(kept);
    assert(Math.abs(delta) <= 1);
    assert(speechBefore > 10);
    const jump = p.locator('.oz-dialogue .oz-reader-jump'),
      returnLog = p.locator('.oz-feed-bar .oz-reader-jump');
    assert.equal((await jump.textContent()).trim(), '1 条新发言');
    assert.equal((await returnLog.textContent()).trim(), '1 条新动态');
    const press = async (l) => {
      await l.focus();
      await l.press('Enter');
      await settle(100);
    };
    const focused = (l) => l.evaluate((el) => el === document.activeElement);
    const outer = async () =>
      p.locator('.game-layout-row').evaluate((el) => el.scrollTop + el.querySelector('.game-side').scrollTop);
    await press(jump);
    assert(await focused(speech));
    assert.equal(await pos(speech), 0);
    assert.equal(await pos(feed), logBefore);
    const previous = await outer();
    const citation = p.getByRole('button', { name: '引用 小吴' }).first();
    await press(citation);
    assert(await focused(loc(0)));
    assert.equal(await loc(0).getAttribute('data-highlighted'), 'true');
    console.log(gameId, 'cited', await offset(loc(0)), 'parent movement', (await outer()) - previous);
    assert.equal(await outer(), previous);
    assert((await offset(loc(0))) >= -1);
    assert(
      await loc(0).evaluate((el) => {
        const box = el.getBoundingClientRect(),
          panel = el.closest('.oz-speech-list').getBoundingClientRect();
        return box.top < panel.bottom && box.bottom > panel.top;
      }),
    );
    await screen('cited');
    assert(
      await loc(0).evaluate((el) => {
        const line = el.querySelector('p').getBoundingClientRect();
        return el.contains(document.elementFromPoint(line.left + 20, line.top + 10));
      }),
      'quoted text outside view',
    );
    await press(jump);
    await press(returnLog);
    assert(await focused(feed));
    const logOnScreen = await feed.evaluate((el) => {
      const line = el.lastElementChild.getBoundingClientRect(),
        x = line.left + 20,
        y = (line.top + line.bottom) / 2;
      return [el.contains(document.elementFromPoint(x, y)), y, el.closest('.game-side').scrollTop];
    });
    console.log(gameId, 'resumed log', logOnScreen);
    if (!logOnScreen[0]) await screen('hidden-log');
    assert(logOnScreen[0], 'resumed event outside view');
    await screen('resumed');
    assert(Math.abs(await feed.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)) <= 1);
    event(31);
    await settle(220);
    assert(Math.abs(await feed.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)) <= 1);
    await speech.focus();
    await speech.press('End');
    await settle(450);
    assert((await pos(speech)) > 4);
    await p.locator('.game-layout-row').evaluate((el) => (el.scrollTop = 0));
    await settle();
    const oldTop = await offset(loc(0)),
      oldOuter = await outer();
    for (let i = 6; i < 12; i++) say(i);
    await settle(160);
    assert(Math.abs((await offset(loc(0))) - oldTop) <= 1);
    assert.equal((await jump.textContent()).trim(), '6 条新发言');
    const deltaAt = (round, seq, text) =>
      emit('speech:delta', { gameId, round, seq, playerId: 'player_0', text });
    state(2);
    await settle(60);
    for (let i = 1; i <= 20; i++) {
      deltaAt(2, i, '我想补充一句。'.repeat(i));
      await settle(28);
    }
    await p.getByTestId('live-speech').waitFor({ state: 'attached' });
    assert(Math.abs((await offset(loc(0))) - oldTop) <= 1);
    assert.equal((await jump.textContent()).trim(), '6 条新发言');
    assert.equal(await outer(), oldOuter);
    emit('speech:retract', { gameId, round: 2, seq: 21, playerId: 'player_0' });
    deltaAt(2, 22, '迟到片段');
    await settle();
    assert.equal(await p.getByTestId('live-speech').count(), 0);
    assert(Math.abs((await offset(loc(0))) - oldTop) <= 1);
    say(0, '第二轮我在楼下，咖啡是前台寄存的。');
    say(1, '第一轮的线索不能用在这里。', 0);
    await settle(100);
    await press(jump);
    await press(p.getByRole('button', { name: '引用 小吴' }).first());
    assert(await p.locator('.oz-speech-row-note').isVisible());
    assert.equal(await p.locator('[data-highlighted]').count(), 0);
    assert.equal(await pos(speech), 0);
    for (let round = 3; round <= 12; round++) {
      state(round);
      await settle(50);
      for (let i = 0; i < 12; i++) say(i, '第' + round + '轮。' + lines[i]);
      await settle(65);
    }
    await p.waitForFunction(() => document.querySelectorAll('[data-speech-player]').length === 134);
    assert.equal(await pos(speech), 0);
    await speech.focus();
    await speech.press('End');
    await settle(520);
    assert((await offset(loc(0))) < 0);
    assert((await p.locator('[data-speech-index="0"]').textContent()).includes(lines[0]));
    const endDiff = await speech.evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight);
    assert(Math.abs(endDiff) < 2, 'endDiff ' + endDiff);
    const first = p.locator('[data-speech-index="0"]');
    const finalAnchor = await offset(first);
    state(13);
    await settle(60);
    deltaAt(13, 1, '我刚才说的是周五，不是昨天。');
    await settle();
    assert(Math.abs((await offset(first)) - finalAnchor) <= 1);
    await press(jump);
    assert(await focused(speech));
    assert.equal(await pos(speech), 0);
    const live = p.getByTestId('live-speech');
    assert(await live.isVisible());
    await screen('live');
    const isInside = await live.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.left + 20, b.top + 15));
    });
    assert(isInside, 'live line outside viewport ' + (await outer()));
    emit('game:speech_start', { playerId: 'player_0', playerName: '小吴' });
    say(0, '周五再看一遍门禁记录，就知道是谁回来了。');
    await p.waitForFunction(() => document.querySelectorAll('[data-speech-player]').length === 135);
    await settle();
    assert.equal(await p.getByTestId('live-speech').count(), 0);
    const trigger = p.locator('.oz-suspect');
    await press(trigger);
    assert((await trigger.textContent()).includes('1'));
    await press(p.locator('.oz-speech-row .oz-person-trigger').first());
    const dialog = p.locator('dialog[open]').last();
    assert(await dialog.isVisible());
    await p.keyboard.press('Escape');
    await settle(120);
    assert.equal(await p.locator('dialog[open]').count(), 0);
    const overflow = await p.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll('.oz-reader-bar,.oz-speech-list,.oz-event-list,.oz-speech-row'),
      ]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.className),
    );
    assert.deepEqual(overflow, []);
    assert.deepEqual(errors, []);
    console.log(
      gameId,
      'PASS scroll, keyboard, citations, replay, 135 lines, 13 rounds, retract and corrected reply, persona sheet',
    );
  } catch (e) {
    await screen('fail').catch(() => {});
    console.log(gameId, errors);
    throw e;
  } finally {
    await c.close();
  }
};
const voiceTest = async (browser, base, mode, width, missing = false) => {
  const id = 'voice-' + mode + width;
  const c = await browser.newContext({
    viewport: { width, height: width < 500 ? 844 : 900 },
    extraHTTPHeaders: { 'x-oz-test-view': String(width) },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
  });
  await c.route('**/*', (r) => (new URL(r.request().url()).origin === base ? r.continue() : r.abort()));
  const p = await c.newPage(),
    errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 250)));
  p.setDefaultTimeout(5000);
  try {
    await p.addInitScript((absent) => {
      window.speechCalls = [];
      Object.defineProperty(window, 'speechSynthesis', {
        value: absent
          ? undefined
          : {
              speak(u) {
                window.speechCalls.push(u.text);
                u.onend?.();
              },
              cancel() {},
              getVoices() {
                return [];
              },
            },
      });
    }, missing);
    await p.goto(base + '/' + mode + '/' + id);
    for (let t = 0; t < 160 && !rooms.has(id); t++) await p.waitForTimeout(100);
    let s = rooms.get(id);
    assert(s, JSON.stringify(errors));
    if (mode === 'immersive') {
      // A dropped connection must rejoin the requested room, never create another.
      const old = s;
      s.conn.close();
      for (let i = 0; i < 180 && rooms.get(id) === old; i++) await p.waitForTimeout(100);
      s = rooms.get(id);
      assert(s && s !== old, 'immersive room did not reconnect');
    }
    const playerId = 'player_0',
      speaker = { playerId, playerName: names[0] };
    s.emit('game:state', {
      id,
      players: players.slice(0, 8),
      phase: 'discussion',
      round: 1,
      mode,
      taskProgress: 20,
      votes: {},
      ghostVotes: {},
      winner: null,
    });
    await p.waitForTimeout(300);
    const line = (text) => {
      s.emit('game:speech_start', speaker);
      s.emit('game:speech', { ...speaker, text });
    };
    const noAudio = () => s.emit('game:speech_no_audio', { playerId });
    const calls = () => p.evaluate(() => window.speechCalls);
    line('我在。');
    noAudio();
    noAudio();
    await p.getByText('我在。', { exact: false }).first().waitFor({ state: 'attached' });
    await p.waitForTimeout(260);
    assert.deepEqual(await calls(), missing ? [] : ['我在。']);
    await p.screenshot({ path: image(id) });
    s.emit('game:speech_end', { playerId });
    line('不要晚读这句。');
    s.emit('game:speech_end', { playerId });
    noAudio();
    await p.waitForTimeout(190);
    line('回到首页后不能再听到我。');
    await p.waitForTimeout(150);
    await p.evaluate(() => {
      history.pushState({}, '', '/');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await p.waitForURL(base + '/');
    await p.waitForTimeout(4750);
    assert((await p.locator('body button:visible').count()) > 0, 'lobby unavailable');
    assert.deepEqual(await calls(), missing ? [] : ['我在。']);
    assert.equal(unexpectedCreates, 0);
    assert.deepEqual(errors, []);
    console.log(id, 'PASS device speech absent=' + missing + '; no repeated or late reading');
  } catch (e) {
    console.log(id, errors);
    await p.screenshot({ path: image(id + '-failed') });
    throw e;
  } finally {
    await c.close();
  }
};

// Keep the network transport real but control the timing and payloads. In
// particular a new socket id does not mean a fresh roster has arrived.
async function checkFollowRecovery(browser, base) {
  const id = 'board-recovery';
  const page = await browser.newPage({ viewport:{width:320,height:660}, locale:'zh-CN',
    reducedMotion:'reduce', extraHTTPHeaders:{'x-oz-board':'delayed'} });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  page.setDefaultTimeout(9000);
  const status = page.locator('.oz-board-focus');
  const shot = async name=>page.screenshot({path:image('board-'+name), quality:94});
  const roster = page.locator('.oz-roster-open');
  const all = page.locator('.oz-rollcall button');
  const until = async text=>status.getByText(text,{exact:false}).first().waitFor();
  const session = async old => {
    for (let i=0; i<90 && (!rooms.get(id) || rooms.get(id)===old); i++) await page.waitForTimeout(100);
    const s = rooms.get(id);
    assert(s && s !== old,'missing room subscription at join ' + (boardJoins+1) + ', starts: ' + boardStarts);
    return s;
  };
  const cast = players.map((p,i)=>({
    ...p, companyId: i%2===0?'a':'b', name:i<2?'小吴':i===3?'NightShift-特别项目小组的值班同事-Antoinette-Winter':'同事'+i,
  })).slice(0,8);
  const state = { id, players:cast, phase:'discussion', round:2, mode:'dual', market:{a:15,b:35},
    taskProgress:20, votes:{}, ghostVotes:{}, winner:null };
  try {
    await page.goto(base + '/classic/' + id);
    let s = await session();
    s.emit('game:state',state);
    await roster.click();
    await all.nth(3).waitFor();
    assert.equal(await all.count(),8);
    assert(await all.evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth && e.offsetHeight>=44)));
    await shot('long-name');
    await all.nth(1).click();
    await until('茶水间');
    await until('B 司');
    s.emit('game:speech_start',{playerId:cast[0].id});
    await roster.click();
    await page.locator('.oz-rollcall [aria-current=true]').waitFor();
    assert.equal(await all.first().getAttribute('aria-current'),'true');
    assert.equal(await all.nth(1).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    s.emit('game:tick',{players:[{...cast[1],position:{...cast[1].position,destination:'会议室',pathProgress:.35}}]});
    await until('移动中');
    assert(!(await status.innerText()).includes('会议室'));
    s.emit('game:speech_start',{playerId:cast[1].id});
    await until('发言中');
    s.emit('game:tick',{players:[{...cast[1],position:{...cast[1].position,room:'服务器机房'}}]});
    await until('服务器机房');
    await page.waitForTimeout(460);
    assert(await status.locator('[data-speaking=true]').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await shot('speaking');
    s.conn.close();
    await until('定位暂停');
    await shot('paused');
    s = await session(s);
    assert.match(await status.innerText(),/定位暂停/);
    await roster.click();
    assert(await all.first().isDisabled());
    s.emit('game:state',{...state,id:'different-room',players:[]});
    await page.waitForTimeout(200);
    assert(await all.first().isDisabled());
    const changed = cast.map((p,i)=>i===1?{...p, name:'改名后的小吴',companyId:'a'}:p);
    s.emit('game:state',{...state,players:changed});
    await all.nth(1).getByText('改名后的小吴').waitFor();
    assert.equal(await all.nth(1).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    await until('A 司');
    await until('在职');
    s.emit('game:state',{...state,players:changed.map((p,i)=>i===1?{...p,isAlive:false}:p)});
    await until('已离职');
    assert(!(await status.innerText()).includes('茶水间'));
    s.emit('game:ghost_comment',{playerId:cast[1].id,playerName:'小吴',text:'我记得他们还没走。'});
    await page.setViewportSize({width:660,height:320});
    await page.getByRole('button',{name:/^前同事吐槽群/}).click();
    await page.locator('.oz-ghost-toggle').click();
    await page.locator('.oz-ghost-compose button').first().click();
    const custom = page.getByLabel('自定义捎话');
    await custom.fill('测试草稿');
    const cancel = page.locator('.oz-ghost-compose').getByRole('button',{name:'取消'});
    await cancel.scrollIntoViewIfNeeded();
    assert(await cancel.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.height>=44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert(await page.locator('[aria-label="吐槽记录"]').isHidden());
    await shot('compose');
    await cancel.press('Escape');
    const toggle = page.locator('.oz-ghost-toggle');
    assert(await toggle.evaluate(el=>el===document.activeElement));
    await toggle.click();
    assert.equal(await custom.inputValue(),'测试草稿');
    const submit = page.getByRole('button',{name:'确认捎话'});
    assert(await submit.isEnabled());
    s.conn.close();
    await page.getByRole('button',{name:'等待同步',exact:true}).waitFor();
    assert(await page.getByRole('button',{name:'等待同步',exact:true}).isDisabled());
    s = await session(s);
    s.emit('game:state',state);
    await submit.waitFor();
    assert.equal(await custom.inputValue(),'测试草稿');
    await cancel.click();
    await toggle.click();
    assert.equal(await custom.inputValue(),'');
    await cancel.click();
    await page.getByRole('button',{name:'收起前同事吐槽群'}).press('Escape');
    await page.locator('.ghost-chat-panel-anchor>button').waitFor();
    s.emit('game:state',{...state,players:cast.slice(2)});
    await status.waitFor({state:'detached'});
    s.emit('game:state',state);
    await page.waitForTimeout(250);
    assert.equal(await status.count(),0);
    assert.deepEqual(errors,[]);
    assert.equal(boardJoins,3);
    assert.equal(boardStarts,1);
    console.log('PASS board long names, duplicate names, speaker, move, two reconnects, stale snapshot, 3 joins / 1 start, departure and short chat');
  } catch(e) {
    console.error('board recovery',e,errors);
    await shot('failure');
    throw e;
  } finally { await page.close(); }
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  let b;
  try {
    b = await chromium.launch({ channel: process.env.OZ_BROWSER || undefined, headless: true });
    await checkFollowRecovery(b, base);
    const dims = [
      [390, 844, true],
      [1360, 900],
      [320, 640],
      [768, 1024],
      [768, 360],
      [844, 390],
    ];
    const readers = await Promise.allSettled(dims.map((xs) => run(b, base, ...xs)));
    const voices = await Promise.allSettled(
      ['classic', 'immersive'].flatMap((mode) =>
        [390, 1360].map((w) => voiceTest(b, base, mode, w, w === 390)),
      ),
    );
    for (const x of [...readers, ...voices])
      if (x.status === 'rejected') {
        console.log(x.reason);
        process.exitCode = 1;
      }
  } finally {
    io.close();
    server.closeAllConnections();
    server.close();
    if (b) await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
