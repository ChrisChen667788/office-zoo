/**
 * v6.168 — 示例对局:脱敏规则 + 回放记录发言(集成)。
 *
 * 示例对局随仓库公开发布,所以脱敏是硬要求:真人打的字(占座发言、场边真人发言)一律去掉;
 * 玩家名不在内置 AI 名单里(自定义公司主题包,名字是用户填的)直接拒绝。
 */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as ioc } from 'socket.io-client';
import type { ReplayRecord, GameEvent } from '@furball/shared';
import { GamePhase, compactReplaySpeeches, groupReplayByRound, stripHumanTextFromReplay, REPLAY_MAX_SPEECHES, REPLAY_MAX_SPEECH_CHARS } from '@furball/shared';
import { AI_NAMES } from '../../engine/aiNames';
import { sanitizeForSample, SAMPLE_PREFIX } from '../sampleReplays';

const saved: ReplayRecord[] = [];
vi.mock('../replayStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../replayStore')>()),
  saveReplay: vi.fn(async (r: ReplayRecord) => { saved.push(r); }),
  getReplay: vi.fn(async (id: string) => saved.find((r) => r.gameId === id) ?? null),
  listRecentReplays: vi.fn(async () => [...saved]),
}));
vi.mock('../tts', () => ({ generateTTSAudio: vi.fn(async () => null) }));

const ev = (round: number, type: string, description: string): GameEvent =>
  ({ round, type, description, timestamp: round, phase: 'discussion' } as unknown as GameEvent);

function rec(over: Partial<ReplayRecord> = {}): ReplayRecord {
  return {
    gameId: 'game_1791428615133', endedAt: 1, winner: 'cat_win' as ReplayRecord['winner'], rounds: 2,
    players: [{ id: 'p0', name: 'Tony', isAlive: true }, { id: 'p1', name: '小王', isAlive: false }],
    timeline: [ev(1, 'kill', 'x'), ev(1, 'human_speech', '🎤 场边:我的手机号 138xxxx'), ev(2, 'vote_out', 'y')],
    speeches: [
      { round: 1, playerId: 'p0', playerName: 'Tony', text: 'AI 的发言', byHuman:false },
      { round: 1, playerId: 'p1', playerName: '小王', text: '真人打的字', byHuman: true },
    ],
    ...over,
  };
}

describe('sanitizeForSample', () => {
  it('去掉真人发言与真人场边事件;改 id、打 sample 标记', () => {
    const r = sanitizeForSample(rec(), AI_NAMES);
    expect(r.ok).toBe(true);
    expect(r.record!.gameId).toBe(`${SAMPLE_PREFIX}1791428615133`);
    expect(r.record!.sample).toBe(true);
    expect(r.record!.speeches!.map((s) => s.text)).toEqual(['AI 的发言']);
    expect(r.record!.timeline.map((e) => e.type)).toEqual(['kill', 'vote_out']);
    expect(r.dropped).toEqual({ humanSpeeches: 1, unknownSpeeches: 0, userTextEvents: 1 });
    expect(JSON.stringify(r.record)).not.toContain('真人打的字');
    expect(JSON.stringify(r.record)).not.toContain('138');
  });

  it('自定义公司主题包的名字(用户填的)→ 拒绝', () => {
    const r = sanitizeForSample(rec({ players: [{ id: 'p0', name: '我老板王建国', isAlive: true }] }), AI_NAMES);
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toContain('我老板王建国');
  });

  it('没有 AI 发言(老回放 / 只有真人发言)→ 拒绝', () => {
    expect(sanitizeForSample(rec({ speeches: undefined }), AI_NAMES).ok).toBe(false);
    expect(sanitizeForSample(rec({ speeches: [{ round: 1, playerId: 'p1', playerName: '小王', text: 'x', byHuman: true }] }), AI_NAMES).ok).toBe(false);
  });
});

describe('回放发言工具', () => {
  it('compactReplaySpeeches 限条数、截长度、丢多余字段', () => {
    const many = Array.from({ length: REPLAY_MAX_SPEECHES + 5 }, (_, i) => ({
      round: 1, playerId: 'p', playerName: 'Tony', text: '字'.repeat(REPLAY_MAX_SPEECH_CHARS + 10), extra: i,
    }));
    const out = compactReplaySpeeches(many);
    expect(out).toHaveLength(REPLAY_MAX_SPEECHES);
    expect([...out[0].text]).toHaveLength(REPLAY_MAX_SPEECH_CHARS);
    expect(Object.keys(out[0]).sort()).toEqual(['playerId', 'playerName', 'round', 'text']);
  });

  it('groupReplayByRound 合并事件与发言,只有发言的回合也保留', () => {
    const g = groupReplayByRound([ev(1, 'kill', 'a'), ev(3, 'vote_out', 'b')], [
      { round: 2, playerId: 'p', playerName: 'Tony', text: 'hi' },
      { round: 1, playerId: 'p', playerName: 'Tony', text: 'yo' },
    ]);
    expect(g.map((x) => [x.round, x.events.length, x.speeches.length])).toEqual([[1, 1, 1], [2, 0, 1], [3, 1, 0]]);
  });
});

describe('stripHumanTextFromReplay(托管版回放不带真人打的字)', () => {
  it('真人占座发言留占位、原文清空;场边嘉宾发言事件去掉;AI 的内容原样;不改入参', () => {
    const input = rec();
    const before = JSON.stringify(input);
    const out = stripHumanTextFromReplay(input);
    expect(out.speeches).toEqual([
      { round: 1, playerId: 'p0', playerName: 'Tony', text: 'AI 的发言', byHuman:false },
      { round: 1, playerId: 'p1', playerName: '小王', text: '', byHuman: true },
    ]);
    expect(out.timeline.map((e) => e.type)).toEqual(['kill', 'vote_out']);
    expect(JSON.stringify(out)).not.toContain('真人打的字');
    expect(JSON.stringify(out)).not.toContain('138xxxx');
    expect(JSON.stringify(input)).toBe(before);
  });

  it('老回放没有 speeches 字段:不凭空加出来', () => {
    const { speeches: _drop, ...old } = rec();
    expect('speeches' in stripHumanTextFromReplay(old)).toBe(false);
  });
});

describe('对局发言真的写进回放(真实 Socket.IO + 引擎事件)', () => {
  let http: HttpServer;
  let ioServer: Server;
  let url = '';
  beforeAll(async () => {
    const { setupSocketHandler } = await import('../../socket/socketHandler');
    http = createServer();
    ioServer = new Server(http);
    setupSocketHandler(ioServer);
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  });
  afterAll(async () => { await new Promise<void>((r) => ioServer.close(() => r())); });

  it('AI 发言记入、真人占座发言带 byHuman 标记', async () => {
    const { _getGameForTest } = await import('../../socket/socketHandler');
    const c = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    await new Promise<void>((r, j) => { c.once('connect', () => r()); c.once('connect_error', j); });
    const { gameId } = await new Promise<{ gameId: string }>((r) => {
      c.once('game:created', r);
      c.emit('game:create', { playerCount: 6, mode: 'classic', userId: 'replaytest01', locale: 'zh' });
    });
    c.disconnect(); // 房间没人 → 播放队列直接跳过,不等 TTS
    await new Promise((r) => setTimeout(r, 50));
    const engine = _getGameForTest(gameId)!;
    engine.createPlayers(); // 不调 game:start(那会推进阶段、调模型),只把阵容建出来
    const [ai, human] = engine.state.players;
    human.controller = 'human';
    engine.emit('discussion_speeches', [
      { playerId: ai.id, playerName: ai.name, text: 'AI 说的话' },
      { playerId: human.id, playerName: human.name, text: '真人打的字' },
    ]);
    engine.emit('game_over', { winner: 'cat_win' });
    await new Promise((r) => setTimeout(r, 50));
    const r = saved.find((x) => x.gameId === gameId)!;
    expect(r).toBeDefined();
    expect(r.speeches).toEqual([
      expect.objectContaining({ playerId: ai.id, text: 'AI 说的话' }),
      expect.objectContaining({ playerId: human.id, text: '真人打的字', byHuman: true }),
    ]);
    expect(r.speeches![0].byHuman).toBeUndefined();
  });

  /** 建一局、塞一条 AI 发言 + 一条真人占座发言 + 一条场边嘉宾发言,然后终局;返回落盘的那条记录。 */
  async function playAndSave(userId: string, changedHands = false): Promise<ReplayRecord> {
    const { _getGameForTest } = await import('../../socket/socketHandler');
    const c = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    await new Promise<void>((r, j) => { c.once('connect', () => r()); c.once('connect_error', j); });
    const { gameId } = await new Promise<{ gameId: string }>((r) => {
      c.once('game:created', r);
      c.emit('game:create', { playerCount: 6, mode: 'classic', userId, locale: 'zh' });
    });
    c.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    const engine = _getGameForTest(gameId)!;
    engine.createPlayers();
    const [ai, human] = engine.state.players;
    human.controller = 'human';
    expect(engine.pushHumanSpeech('hr', '场边嘉宾打的字 PHONE-TEST-0000').accepted).toBe(true);
    // Engine queues the line before the discussion closes. Both seats can
    // change controller before the batch reaches the replay writer.
    if (changedHands) {
      human.controller = 'ai';
      ai.controller = 'human';
    }
    engine.emit('discussion_speeches', [
      { playerId: ai.id, playerName: ai.name, text: 'AI 说的话', isHuman: false },
      { playerId: human.id, playerName: human.name, text: '占座真人打的字', isHuman: true },
    ]);
    engine.emit('game_over', { winner: 'cat_win' });
    await new Promise((r) => setTimeout(r, 50));
    return saved.find((x) => x.gameId === gameId)!;
  }

  describe('托管版 vs 本机', () => {
    const env = { profile: process.env.DEPLOY_PROFILE, mode: process.env.LLM_KEY_MODE };
    afterEach(() => {
      for (const [k, v] of [['DEPLOY_PROFILE', env.profile], ['LLM_KEY_MODE', env.mode]] as const) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    });

    it('托管版:真人打的字不落盘 —— 占座发言只留空占位,场边嘉宾发言事件不入库;AI 发言照常', async () => {
      process.env.DEPLOY_PROFILE = 'hosted';
      process.env.LLM_KEY_MODE = 'server'; // 这里只测回放,不走 BYOK 建局拦截
      const r = await playAndSave('hostedreplay1');
      expect(r.speeches).toEqual([
        expect.objectContaining({ text: 'AI 说的话' }),
        expect.objectContaining({ text: '', byHuman: true }),
      ]);
      expect(r.timeline.some((e) => e.type === 'human_speech')).toBe(false);
      const dump = JSON.stringify(r);
      expect(dump).not.toContain('占座真人打的字');
      expect(dump).not.toContain('PHONE-TEST-0000');
    });

    it('提交后立即断线，真实讨论批次与托管保存仍识别原作者', async () => {
      process.env.DEPLOY_PROFILE = 'hosted';
      process.env.LLM_KEY_MODE = 'server';
      const { _getGameForTest } = await import('../../socket/socketHandler');
      const client = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false });
      try {
        const receive = <T>(event: string) => new Promise<T>(resolve => client.once(event, resolve));
        const created = receive<{ gameId: string }>('game:created');
        client.emit('game:create', { playerCount: 6, mode: 'classic', locale: 'zh' });
        const { gameId } = await created;
        const engine = _getGameForTest(gameId)!;
        engine.createPlayers();
        const seat = engine.state.players[0];
        const internals = engine as unknown as {
          agents: Map<string, { generateSpeech(): Promise<string> }>;
          runDiscussion(): Promise<void>;
        };
        // Hold the other speakers until the actual disconnect releases the seat.
        let resume!: () => void;
        const held = new Promise<void>(resolve => { resume = resolve; });
        for (const id of internals.agents.keys()) {
          internals.agents.set(id, { generateSpeech: async () => { await held; return 'AI 正常发言'; } });
        }
        engine.state.round = 1;
        engine.state.phase = GamePhase.DISCUSSION;
        const claimed = receive('game:seat_you');
        client.emit('game:claim_seat', { playerId: seat.id });
        await claimed;
        const prompt = receive('game:seat_prompt');
        const done = internals.runDiscussion();
        try {
          await prompt;
          const receipt = receive('game:seat_speech_result');
          client.emit('game:seat_speech', {text:'断线前提交的测试句'});
          expect(await receipt).toMatchObject({ok:true});
          client.disconnect();
          await vi.waitFor(() => expect(seat.controller).toBe('ai'));
        } finally {
          resume();
        }
        await done;
        engine.emit('game_over', { winner: 'cat_win' });
        await vi.waitFor(() => expect(saved.some(rec => rec.gameId === gameId)).toBe(true));
        const record = saved.find(rec => rec.gameId === gameId)!;
        expect(JSON.stringify(record)).not.toContain('断线前提交的测试句');
        expect(record.speeches?.find(line => line.playerId === seat.id)).toMatchObject({text:'',byHuman:true});
        expect(record.speeches?.filter(line => line.text === 'AI 正常发言')).toHaveLength(5);
      } finally {
        client.disconnect();
      }
    });

    it('发言后换人，托管回放仍隐去原持有者的文字，保留 AI 原文', async () => {
      process.env.DEPLOY_PROFILE = 'hosted';
      process.env.LLM_KEY_MODE = 'server';
      const replay = await playAndSave('switched01', true);
      expect(JSON.stringify(replay)).not.toContain('占座真人打的字');
      expect(replay.speeches).toEqual([
        expect.objectContaining({ text: 'AI 说的话' }),
        expect.objectContaining({ text: '', byHuman: true }),
      ]);
    });

    it('本机回放保留来源，导出示例时不会因退座而带出原文', async () => {
      delete process.env.DEPLOY_PROFILE;
      const replay = await playAndSave('switched02', true);
      expect(replay.speeches![1]).toMatchObject({text:'占座真人打的字',byHuman:true});
      const sample = sanitizeForSample(replay, replay.players.map(p => p.name));
      expect(sample.ok).toBe(true);
      expect(sample.dropped.humanSpeeches).toBe(1);
      expect(sample.record?.speeches?.map(s=>s.text)).toEqual(['AI 说的话']);
    });

    it('本机自部署:行为不变,自己的回放里保留自己说的话', async () => {
      delete process.env.DEPLOY_PROFILE;
      const r = await playAndSave('localreplay01');
      expect(r.speeches![1]).toEqual(expect.objectContaining({ text: '占座真人打的字', byHuman: true }));
      expect(r.timeline.some((e) => e.type === 'human_speech' && e.description.includes('PHONE-TEST-0000'))).toBe(true);
    });

    it('读取接口:托管版不列出最近对局,按 id 读到的也不带真人原文(即使库里存着);本机照旧', async () => {
      const { replayRoutes } = await import('../../routes/replay');
      delete process.env.DEPLOY_PROFILE;
      const stored = await playAndSave('routereplay01'); // 本机形态下存的:带真人原文
      const localList = await (await replayRoutes.request('/')).json() as { replays: Array<{ gameId: string }> };
      expect(localList.replays.some((x) => x.gameId === stored.gameId)).toBe(true);
      expect(await (await replayRoutes.request(`/${stored.gameId}`)).text()).toContain('占座真人打的字');

      process.env.DEPLOY_PROFILE = 'hosted';
      expect(await (await replayRoutes.request('/')).json()).toEqual({ replays: [] });
      const body = await (await replayRoutes.request(`/${stored.gameId}`)).text();
      expect(body).toContain('AI 说的话');
      expect(body).not.toContain('占座真人打的字');
      expect(body).not.toContain('PHONE-TEST-0000');
    });
  });
});

describe('回放来源随发言保留', () => {
  afterEach(() => vi.unstubAllEnvs());
  const old = () => rec({gameId:'old-privacy', speeches:[
    {round:1,playerId:'p0',playerName:'Tony',text:'旧档测试句'},
    {round:2,playerId:'p1',playerName:'小王',text:'换座测试句',byHuman:true},
  ]});

  it('写盘、序列化、读回能区分确认过的 AI 和旧档无标记记录', () => {
    const rows = [...old().speeches!,{round:2,playerId:'p1',playerName:'小王',text:'代打测试句',byHuman:false}];
    const archived = JSON.parse(JSON.stringify(compactReplaySpeeches(rows)));
    expect(archived.map((s: {byHuman?:boolean})=>s.byHuman)).toEqual([undefined,true,false]);
    const redacted = stripHumanTextFromReplay(rec({speeches:archived}));
    expect(redacted.speeches?.map(s=>s.text)).toEqual(['','','代打测试句']);
    expect(stripHumanTextFromReplay(redacted)).toEqual(redacted);
    expect(archived[0].text).toBe('旧档测试句');
  });

  it('旧档不因缺标记而成为公开样例，混合档仅导出已确认的 AI 内容', () => {
    const input = old();
    expect(sanitizeForSample(input,AI_NAMES).ok).toBe(false);
    input.speeches!.push({round:1,playerId:'p1',playerName:'小王',text:'已确认的 AI 行',byHuman:false});
    const result = sanitizeForSample(input,AI_NAMES);
    expect(result.record?.speeches?.map(s=>s.text)).toEqual(['已确认的 AI 行']);
    expect(result.dropped).toMatchObject({humanSpeeches:1,unknownSpeeches:1});
  });

  it('托管读旧档只保留事件与轮次，本机数据不改，禁止缓存',async()=>{
    const { replayRoutes } = await import('../../routes/replay');
    const record = old();
    const before = JSON.stringify(record);
    saved.push(record);
    vi.stubEnv('DEPLOY_PROFILE','hosted');
    const res = await replayRoutes.request('/old-privacy');
    expect(res.status).toBe(200);
    const body = await res.json() as ReplayRecord;
    expect(body.speeches?.map(s=>s.text)).toEqual(['','']);
    expect(body.timeline.map(e=>e.type)).toEqual(['kill','vote_out']);
    expect(res.headers.get('cache-control')).toContain('no-store');
    vi.stubEnv('DEPLOY_PROFILE','local');
    expect(await (await replayRoutes.request('/old-privacy')).json()).toEqual(record);
    expect(JSON.stringify(record)).toBe(before);
  });

  it('非布尔标记不放行，也不将未知作者改标为真人',()=>{
    const input=old();
    input.speeches![0].byHuman = 0 as unknown as boolean;
    const result=stripHumanTextFromReplay(input);
    expect(result.speeches![0].text).toBe('');
    expect(result.speeches![0].byHuman).not.toBe(true);
    expect(sanitizeForSample(input,AI_NAMES).ok).toBe(false);
  });
});
