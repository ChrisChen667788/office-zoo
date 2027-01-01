import { createServer } from 'node:http';
import { once } from 'node:events';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { it, vi, expect, afterEach } from 'vitest';
import { _getGameForTest, setupSocketHandler } from '../socketHandler';

function receive<T = unknown>(client: Socket, event: string) {
  return new Promise<T>((resolve) => client.once(event, resolve));
}

const tts = vi.hoisted(() => vi.fn());
vi.mock('../../services/tts', () => ({ generateTTSAudio: tts }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  tts.mockReset();
});

it.each(['null', 'empty', 'error', 'audio','text'])('sends one room-scoped speech decision for %s', async (mode) => {
  vi.stubEnv('DEPLOY_PROFILE', 'local');
  vi.stubEnv('LLM_KEY_MODE', 'server');
  if (mode === 'error') tts.mockRejectedValueOnce(new Error('private error'));
  else
    tts.mockResolvedValueOnce(
      mode === 'null' ? null : mode === 'empty' ? Buffer.alloc(0) : Buffer.from([1, 2, 3]),
    );
  const server = createServer();
  const io = new Server(server);
  setupSocketHandler(io);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('missing local server');
  const local = () =>
    connect('http://127.0.0.1:' + addr.port, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
  const a = local(),
    b = local();
  const trace: string[] = [],
    other: string[] = [];
  let cleanup = () => {};
  try {
    await Promise.all([receive(a, 'connect'), receive(b, 'connect')]);
    a.onAny((name) => {
      if (name.startsWith('game:speech')) trace.push(name);
    });
    b.onAny((name) => {
      if (name.startsWith('game:speech')) other.push(name);
    });
    const created = receive<{ gameId: string }>(a, 'game:created');
    a.emit('game:create', { playerCount: 6, mode: 'classic', userId: 'speechfixture', locale: 'zh', ...(mode==='text'?{textOnly:true}:{}) });
    const { gameId } = await created;
    const engine = _getGameForTest(gameId)!;
    cleanup = () => engine.destroy();
    const expected = mode==='text'?'game:speech':mode === 'audio' ? 'game:speech_audio' : 'game:speech_no_audio';
    const packet = receive(a, expected);
    const complete = receive(a, 'game:speech_end');
    const normalTimeout = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms: number, ...args: unknown[]) =>
      normalTimeout(fn, ms === 4000 || ms === 900 ? 5 : ms, ...args)) as typeof setTimeout);
    engine.emit('discussion_speeches', [
      { playerId: 'player_0', playerName: '小吴', text: '我在。', role: 'villager_cat', team: 'cat' },
    ]);
    const data = await packet;
    await complete;
    if(mode==='text'){
      expect(data).toMatchObject({textOnly:true,text:'我在。'})
      expect(tts).not.toHaveBeenCalled()
      expect(trace).toEqual(['game:speech_start','game:speech','game:speech_end'])
      expect(other).toEqual([])
      return
    }
    expect(data).toEqual(
      mode === 'audio'
        ? { playerId: 'player_0', audioUrl: 'data:audio/mp3;base64,AQID' }
        : { playerId: 'player_0' },
    );
    expect(trace).toEqual(['game:speech_start', 'game:speech', expected, 'game:speech_end']);
    expect(other).toEqual([]);
    expect(tts).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    a.disconnect();
    b.disconnect();
    await new Promise<void>((done) => io.close(() => done()));
  }
});
