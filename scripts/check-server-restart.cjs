// Run from a clean checkout using Node 22. No API keys or external database.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const { io } = require('socket.io-client');
const root = path.resolve(__dirname, '..');
const host = '127.0.0.1';

async function port() {
  const s = net.createServer().listen(0, host);
  await once(s, 'listening');
  const n = s.address().port;
  await new Promise(resolve => s.close(resolve));
  return n;
}
async function test(single, signal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oz-restart-'));
  const first = await port();
  const second = single ? first : await port();
  const base = 'http://' + host + ':' + first;
  const env = {
    PATH: process.env.PATH, NODE_ENV: 'production', SINGLE_PORT: single ? '1' : '0',
    PORT: String(first), WS_PORT: String(second), FURBALL_DATA_DIR: dir, FURBALL_HOST: host,
    PGVECTOR_URL: 'postgresql://test:test@127.0.0.1:1/none', DEPLOY_PROFILE: 'local',
    OPENAI_API_KEY: '', MINIMAX_API_KEY: '', MINIMAX_VIDEO_API_KEY: '', MINIMAX_GROUP_ID: '',
    QINGYUN_API_KEY: '', TTS_RATE_LIMIT_PER_HOUR: '', MEMORY_ADMIN_TOKEN: '',
    STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '', RESEND_API_KEY: '', MAKER_TOKEN: '', MODELSCOPE_API_TOKEN: '',
  };
  try {
    for (const initial of [true, false]) {
      const child = spawn(process.execPath, ['--import', 'tsx', 'packages/server/src/index.ts'], {
        cwd: root, stdio: 'ignore', env,
      });
      const exited = once(child, 'exit');
      let socket;
      async function stats() {
        const response = await fetch(base + '/api/stats/overview', { signal: AbortSignal.timeout(2000) });
        return (await response.json()).global;
      }
      try {
        let previous;
        for (let i = 0; i < 160; i++) {
          assert.equal(child.exitCode, null, 'server died before start');
          previous = await stats().catch(() => undefined);
          if (previous) break;
          await sleep(90);
        }
        assert(previous, 'server failed to start');
        assert.equal(previous.totalGames, initial ? 0 : 1);
        assert.equal(previous.activeGames, 0);
        if (initial) {
          socket = io('http://' + host + ':' + second, { transports: ['websocket'], reconnection: false });
          socket.on('game:created', ({ gameId }) => socket.emit('game:start', gameId));
          socket.emit('game:create', { playerCount: 6, mode: 'classic' });
          for (let i = 0; i < 80 && !(await stats()).totalGames; i++) await sleep(80);
          assert.equal((await stats()).totalGames, 1);
        }
        const start = Date.now();
        child.kill(signal);
        const result = await Promise.race([exited, sleep(10000, 'timeout', { ref: false })]);
        assert.deepEqual(result, [0, null], 'server did not exit cleanly after one signal');
        assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'stats.json'))).totalGames, 1);
        console.log(single ? 'single' : 'dual', signal, initial ? 'save' : 'restore', Date.now() - start, 'ms PASS');
      } finally {
        socket?.close();
        if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
        await exited;
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
(async () => {
  for (const single of [true, false]) {
    for (const signal of ['SIGTERM', 'SIGINT']) await test(single, signal);
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
