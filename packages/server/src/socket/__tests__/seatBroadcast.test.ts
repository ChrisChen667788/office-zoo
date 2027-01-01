/**
 * v6.160 — 占座/退座必须立刻向全房广播 game:state(集成审查确认的 bug)。
 *
 * 之前 claim_seat 只广播 seat_claims 位图,player.controller 的变化要等下一次 phase_change
 * 才随 game:state 到达其他客户端,👤 标记因此延迟一整个阶段。这里起真实的 Socket.IO
 * server + 两个真实 client:A 占座/退座/断线,断言 B 在没有任何阶段切换的情况下收到
 * controller 已更新的 game:state。不调 game:start,所以不会触发 LLM 或阶段推进。
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { GamePhase } from '@furball/shared';
import { setupSocketHandler, _getGameForTest } from '../socketHandler';

type WirePlayer = { id: string; controller?: string; isAlive: boolean };
type WireState = { players: WirePlayer[] };

let http: HttpServer;
let ioServer: Server;
let url = '';
const clients: ClientSocket[] = [];

beforeAll(async () => {
  http = createServer();
  ioServer = new Server(http);
  setupSocketHandler(ioServer);
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterEach(() => {
  while (clients.length) clients.pop()!.disconnect();
});

afterAll(async () => {
  await new Promise<void>((resolve) => ioServer.close(() => resolve()));
});

function connect(): Promise<ClientSocket> {
  const c = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(c);
  return new Promise((resolve, reject) => {
    c.once('connect', () => resolve(c));
    c.once('connect_error', reject);
  });
}

/** 等下一个满足条件的事件;超时即失败(说明广播没发生)。 */
function waitFor<T>(c: ClientSocket, event: string, pred: (p: T) => boolean = () => true, ms = 2000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      c.off(event, handler);
      reject(new Error(`timed out waiting for ${event}`));
    }, ms);
    function handler(payload: T) {
      if (!pred(payload)) return;
      clearTimeout(timer);
      c.off(event, handler);
      resolve(payload);
    }
    c.on(event, handler);
  });
}

const controllerOf = (s: WireState, id: string) => s.players.find((p) => p.id === id)?.controller;

/** A 建局并铺好玩家(不开局),B 加入同一房间。 */
async function setupRoom() {
  const a = await connect();
  const created = waitFor<{ gameId: string }>(a, 'game:created');
  a.emit('game:create', { playerCount: 8 });
  const { gameId } = await created;
  const engine = _getGameForTest(gameId)!;
  engine.createPlayers();
  const playerId = engine.getSerializedState().players.find((p) => p.isAlive)!.id;

  const b = await connect();
  const joined = waitFor<WireState>(b, 'game:state');
  b.emit('game:join', gameId);
  await joined; // 加入时的那一帧,不算
  return { a, b, engine, playerId };
}

describe('v6.160 — 席位变化立刻广播 game:state', () => {
  it('占座后旁观者立刻收到 controller=human,退座后立刻回到 ai', async () => {
    const { a, b, playerId } = await setupRoom();

    const humanState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'human');
    const claimed = waitFor<{ ok: boolean }>(a, 'game:claim_seat_result');
    a.emit('game:claim_seat', { playerId });
    expect((await claimed).ok).toBe(true);
    await humanState;

    const aiState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'ai');
    a.emit('game:release_seat');
    await aiState;
  });

  it('占座者断线后旁观者立刻收到 controller=ai', async () => {
    const { a, b, playerId } = await setupRoom();
    const humanState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'human');
    a.emit('game:claim_seat', { playerId });
    await humanState;

    const aiState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'ai');
    a.disconnect();
    await aiState;
  });

  it('占座者离场(game:leave)后旁观者立刻收到 controller=ai', async () => {
    const { a, b, playerId } = await setupRoom();
    const humanState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'human');
    a.emit('game:claim_seat', { playerId });
    await humanState;

    const aiState = waitFor<WireState>(b, 'game:state', (s) => controllerOf(s, playerId) === 'ai');
    a.emit('game:leave');
    await aiState;
  });

  it('投票进行中占座:广播的 game:state 不带票型(已投出的 AI 票不提前暴露)', async () => {
    const { a, b, engine, playerId } = await setupRoom();
    const st = (engine as unknown as { state: { phase: string; votes: Record<string, string> } }).state;
    st.phase = GamePhase.VOTING;
    st.votes = { someVoter: 'someTarget' };

    const broadcast = waitFor<WireState & { votes: Record<string, string> }>(
      b, 'game:state', (s) => controllerOf(s, playerId) === 'human');
    a.emit('game:claim_seat', { playerId });
    expect((await broadcast).votes).toEqual({});
    expect(st.votes).toEqual({ someVoter: 'someTarget' }); // 引擎内的票没被动
  });

  it('投票进行中的快照保留鬼魂票:它本来就随 ghost_vote_cast 实时公开,抹掉会清零全房热度', async () => {
    const { a, b, engine, playerId } = await setupRoom();
    const st = (engine as unknown as { state: { phase: string; ghostVotes: Record<string, string> } }).state;
    st.phase = GamePhase.VOTING;
    st.ghostVotes = { ghost1: 'target1' };
    const broadcast = waitFor<WireState & { ghostVotes: Record<string, string> }>(
      b, 'game:state', (s) => controllerOf(s, playerId) === 'human');
    a.emit('game:claim_seat', { playerId });
    expect((await broadcast).ghostVotes).toEqual({ ghost1: 'target1' });
  });

  it('投票进行中加入的观众拿到的状态也不带票型;非投票阶段照常带(对照组)', async () => {
    const { engine } = await setupRoom();
    const st = (engine as unknown as { state: { id: string; phase: string; votes: Record<string, string> } }).state;
    const gameId = engine.getSerializedState().id;
    st.votes = { someVoter: 'someTarget' };

    st.phase = GamePhase.VOTING;
    const c = await connect();
    const mid = waitFor<{ votes: Record<string, string> }>(c, 'game:state');
    c.emit('game:join', gameId);
    expect((await mid).votes).toEqual({});

    st.phase = GamePhase.VOTE_RESULT;
    const d = await connect();
    const after = waitFor<{ votes: Record<string, string> }>(d, 'game:state');
    d.emit('game:join', gameId);
    expect((await after).votes).toEqual({ someVoter: 'someTarget' });
  });

  it('引擎拒绝占座(已终局)时回执失败、不发身份卡、席位不被占', async () => {
    const { a, b, engine, playerId } = await setupRoom();
    (engine as unknown as { state: { phase: string } }).state.phase = GamePhase.GAME_OVER;

    let gotSeatYou = false;
    a.on('game:seat_you', () => { gotSeatYou = true; });
    let gotClaims = false;
    b.on('game:seat_claims', () => { gotClaims = true; });

    const result = waitFor<{ ok: boolean; reason?: string }>(a, 'game:claim_seat_result');
    a.emit('game:claim_seat', { playerId });
    const r = await result;
    expect(r).toEqual({ ok: false, reason: 'game_over' });
    // 给可能的错误广播留一点时间
    await new Promise((res) => setTimeout(res, 150));
    expect(gotSeatYou).toBe(false);
    expect(gotClaims).toBe(false);
    expect(controllerOf(engine.getSerializedState() as WireState, playerId)).not.toBe('human');
  });
});

it('证词局私发线索，旁观、重连和占座均不提前带出票数', async () => {
  const owner = await connect();
  const created = waitFor<{ gameId: string }>(owner, 'game:created');
  owner.emit('game:create', { playerCount: 6, mode: 'classic', locale: 'zh', testimony: true });
  const { gameId } = await created;
  const engine = _getGameForTest(gameId)!;
  engine.createPlayers();
  const [seat] = engine.state.players;
  const watcher = await connect();
  const privateMessages: unknown[] = [];
  watcher.on('game:seat_observation', d => privateMessages.push(d));
  watcher.on('game:seat_you', d => privateMessages.push(d));
  const joined = waitFor<WireState>(watcher, 'game:state');
  watcher.emit('game:join', gameId);
  await joined;
  const card = waitFor<WireState>(owner, 'game:seat_you');
  owner.emit('game:claim_seat', { playerId: seat.id });
  await card;
  engine.state.phase = GamePhase.FREE_ROAM;
  engine.state.round = 1;
  const clue = waitFor<{ text:string; gameId:string }>(owner, 'game:seat_observation');
  (engine as unknown as {prepareStatements():void}).prepareStatements();
  expect(await clue).toMatchObject({ gameId, text: expect.stringContaining('工位图显示') });
  engine.state.phase = GamePhase.VOTE_RESULT;
  engine.state.votes = { test:'sealed' };
  engine.state.ghostVotes = { test:'sealed' };
  const late = await connect();
  const view = waitFor<WireState>(late,'game:state');
  late.emit('game:join',gameId);
  const data = await view;
  expect(data).toMatchObject({votes:{},ghostVotes:{},ballotSealed:true});
  expect(JSON.stringify(data)).not.toContain('工位图显示');
  const released = waitFor<WireState>(watcher, 'game:state', s=>controllerOf(s,seat.id)==='ai');
  owner.emit('game:release_seat');
  expect(await released).toMatchObject({ votes:{},ghostVotes:{} });
  expect(engine.seatObservation(seat.id)).toBeUndefined();
  expect(privateMessages).toHaveLength(0);
});

it('returns a lost guest receipt after reconnect without broadcasting twice or consuming a second slot',async()=>{
 const {a,b,engine}=await setupRoom();
 const {id:gameId,round}=engine.state;
 async function claim(c:ClientSocket){
   const claimed=waitFor<{ok:boolean}>(c,'game:role_claim_result',()=>true,12000);
   c.emit('game:claim_role',{roleId:'hr'});
   expect((await claimed).ok).toBe(true);
 }
 await claim(a);
 const lines:string[]=[];
 b.on('game:human_speech',e=>lines.push(e.text));
 const raw={text:'我只看到了时间。',receipt:'2146709e-4b74-4a85-8f71-63f93eb8a2a2',gameId,round,role:'hr'};
 const broadcast=waitFor(b,'game:human_speech',()=>true,12000);
 a.emit('game:human_speech',raw);
 await broadcast;
 const freed=waitFor<{taken:Record<string,boolean>}>(b,'game:role_claims',v=>!v.taken.hr,12000);
 a.disconnect();
 await freed;
 const c=await connect();
 const joined=waitFor(c,'game:state',()=>true,12000);
 c.emit('game:join',gameId);
 await joined;
 async function submit(change:object={}){
   const ack=waitFor<{ok:boolean;reason?:string}>(c,'game:human_speech_result',()=>true,12000);
   c.emit('game:human_speech',{...raw,...change});
   return ack;
 }
 const check=(patch:object={})=> c.timeout(4000).emitWithAck('game:check_guest',{gameId,round,receipt:raw.receipt,...patch});
 expect(await check()).toBe('received');
 expect(await check({round:round+1})).toBe('expired');
 expect(await check({gameId:'another'})).toBe('unknown');
 expect(await check({receipt:'guest_1'})).toBe('unknown');
 for(let n=0;n<8;n++) expect(await check()).toBe('received');
 expect(await check()).toBe('busy');
 expect((await submit()).reason).toBe('no_role');
 await claim(c);
 expect((await submit()).ok).toBe(true);
 expect((await submit({text:'改稿'})).reason).toBe('receipt_conflict');
 expect((await submit({round:round+1})).reason).toBe('stale_turn');
 expect((await submit({role:'union'})).reason).toBe('stale_turn');
 expect((await submit({receipt:'guest_2',text:'二'})).ok).toBe(true);
 const done=waitFor<{text:string}>(b,'game:human_speech',e=>e.text==='三',12000);
 expect((await submit({receipt:'guest_3',text:'三'})).ok).toBe(true);
 await done;
 expect((await submit({receipt:'guest_4',text:'四'})).reason).toBe('round_cap');
 expect((await submit()).ok).toBe(true);
 expect(lines).toEqual([raw.text,'二','三']);
},60000);

it('ignores restarts from a refreshing client before provider work, even while booting', async () => {
  const { a, engine } = await setupRoom();
  const gameId = engine.state.id;
  const run = vi.spyOn(engine, 'startGame').mockResolvedValue();
  expect(engine.canStart()).toBe(true);
  // Simulate the async prelude while the phase is still lobby.
  Object.assign(engine, { running: true });
  expect(engine.canStart()).toBe(false);
  const barrier = () => a.timeout(5000).emitWithAck('game:check_guest', {});
  a.emit('game:start', gameId);
  await barrier();
  Object.assign(engine, { running: false });
  for (const phase of [GamePhase.DISCUSSION, GamePhase.GAME_OVER]) {
    engine.state.phase = phase;
    expect(engine.canStart()).toBe(false);
    a.emit('game:start', gameId);
    await barrier();
  }
  expect(run).not.toHaveBeenCalled();
  run.mockRestore();
});
it('accepts a legacy guest with no receipt, but never attributes it to a later lookup', async () => {
  const {a, b, engine} = await setupRoom();
  const role = waitFor<{ok:boolean}>(a, 'game:role_claim_result');
  a.emit('game:claim_role', {roleId:'hr'});
  expect((await role).ok).toBe(true);
  const received=waitFor<{text:string}>(b, 'game:human_speech');
  a.emit('game:human_speech', {text:'走廊里的灯灭了。'});
  expect((await received).text).toBe('走廊里的灯灭了。');
  const query={gameId:engine.state.id, round:engine.state.round, receipt:'2146709e-4b74-4a85-8f71-63f93eb8a2a2'};
  expect(await a.timeout(5000).emitWithAck('game:check_guest',query)).toBe('unknown');
});

it('vote attempts reject stale rounds, identify the reply and support unnumbered clients',async()=>{
 const {a,b,engine,playerId}=await setupRoom()
 const event='game:seat_vote_result'
 const vote=async(payload:Record<string,unknown>)=>{
   const response=waitFor<{ok:boolean;reason?:string;ticket?:string;round?:number}>(a,event)
   a.emit('game:seat_vote',payload)
   return response
 }
 const other:unknown[]=[]
 b.on(event,x=>other.push(x))
 const round=engine.state.round
 expect(await vote({round,targetId:'skip',ticket:'1-1'})).toEqual({ok:false,reason:'no_seat',ticket:'1-1',round})
 expect(await vote({targetId:'skip'})).toEqual({ok:false,reason:'no_seat'})
 const claimed=waitFor<{ok:boolean}>(a,'game:claim_seat_result')
 a.emit('game:claim_seat',{playerId})
 expect((await claimed).ok).toBe(true)
 expect(await vote({round:round+1,targetId:'skip',ticket:'2-1'})).toEqual({ok:false,reason:'wrong_phase',round:round+1,ticket:'2-1'})
 expect(await vote({targetId:'skip',ticket:'DO_NOT_REFLECT'})).toEqual({ok:false,reason:'wrong_phase'})
 expect(other).toEqual([])
})
