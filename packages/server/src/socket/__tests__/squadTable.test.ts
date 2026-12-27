import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import type { SquadRoom } from '@furball/shared';
import { setupSquadHandler, squadExpired } from '../squadHandler';
import { squadPreset } from '../../services/squadPreset';
import { listUserSquadHistory, recordSquadEnd } from '../../services/squadHistoryStore';
import { readPlay } from '../../utils/modelOutput';
import * as director from '../../services/squadDirector';
import * as llm from '../../utils/llm';
import * as ai from '../../utils/aiClient';

describe('local productions', () => {
  it.each([2, 3, 4])('gives each of %i actors a line in every act and a closing credit', (count) => {
    const cast = Array.from({ length: count }, (_, i) => ({
      userId: 'p' + i,
      displayName: '演员 ' + i,
      isHost: i === 0,
      joinedAt: i,
    }));
    const ids = cast.map((m) => m.userId);
    const stories = [1, 2].map((round) => squadPreset(cast, round));
    expect(stories[0].recap.headline).not.toBe(stories[1].recap.headline);
    for (const story of stories) {
      expect(readPlay(JSON.stringify(story), ids)).not.toBeNull();
      for (const act of story.acts)
        expect(act.beats.map((b) => b.speakerUserId)).toEqual(['narrator', ...ids]);
      expect(story.recap.awards.map((a) => a.userId)).toEqual(ids);
    }
  });
  it('starts the 30 minute window at the last curtain call', () => {
    const hour = 3600000;
    const room: SquadRoom = {
      id: 'sq-abcdef',
      status: 'lobby',
      createdAt: 0,
      members: [],
      maxMembers: 4,
      currentActIndex: 0,
      acts: [],
    };
    expect(squadExpired(room, hour)).toBe(true);
    room.status = 'playing';
    expect(squadExpired(room, hour)).toBe(false);
    room.status = 'ended';
    room.endedAt = hour;
    expect(squadExpired(room, hour * 1.5 - 1)).toBe(false);
    expect(squadExpired(room, hour * 1.5)).toBe(true);
  });
  it('deduplicates legacy first performances without dropping reruns', async () => {
    const userId = 'legacy-table-actor';
    const entry = { roomId: 'sq-legacy', endedAt: 1, members: [{ userId, displayName: '橘' }], actCount: 5 };
    await recordSquadEnd(entry);
    await recordSquadEnd({ ...entry, round: 1 });
    await recordSquadEnd({ ...entry, round: 2, endedAt: 2 });
    expect((await listUserSquadHistory(userId)).map((e) => e.endedAt)).toEqual([2, 1]);
  });
});

describe('director output', () => {
  const members = ['a', 'b', 'c', 'd'].map((userId, i) => ({
    userId,
    displayName: '演员 ' + i,
    isHost: i === 0,
    joinedAt: i,
  }));
  afterEach(() => vi.restoreAllMocks());
  it.each(['invalid json', 'missing actor', 'missing award', 'valid', 'timeout'])(
    'uses an honest source label for %s',
    async (variant) => {
      const script = squadPreset(members);
      if (variant === 'missing actor') for (const act of script.acts.slice(1)) act.beats.pop();
      if (variant === 'missing award') script.recap.awards.pop();
      const request = vi.spyOn(llm, 'callLLMWithTimeout').mockResolvedValue({
        ok: variant !== 'timeout',
        text: variant === 'invalid json' ? '{}' : JSON.stringify(script),
      });
      const result = await director.directSquadStory({ members, round: 2 });
      expect(request).toHaveBeenCalledOnce();
      expect(result.source).toBe(variant === 'valid' ? 'model' : 'fallback');
      expect(result.recap.headline).toBe(variant === 'valid' ? '全员提前下班' : '消失的最后一页');
      expect(result.recap.awards).toHaveLength(4);
    },
  );
});

describe('squad connections', () => {
  const http = createServer();
  const server = new Server(http);
  const clients: Socket[] = [];
  let url = '';
  beforeAll(async () => {
    setupSquadHandler(server);
    await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
    url = 'http://127.0.0.1:' + (http.address() as AddressInfo).port;
  });
  beforeEach(() => {
    vi.stubEnv('DEPLOY_PROFILE', 'local');
    vi.stubEnv('LLM_KEY_MODE', 'server');
    vi.spyOn(ai, 'serverChatAvailable').mockReturnValue(false);
    vi.spyOn(director, 'directSquadStory').mockRejectedValue(new Error('director unavailable'));
  });
  afterEach(() => {
    for (const c of clients.splice(0)) c.disconnect();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });
  afterAll(async () => {
    await server.close();
  });
  async function player(userId: string) {
    const client = io(url, {
      transports: ['websocket'],
      auth: { userId },
      forceNew: true,
      reconnection: false,
    });
    clients.push(client);
    await new Promise<void>((ok, fail) => {
      client.once('connect', ok);
      client.once('connect_error', fail);
    });
    return client;
  }
  function receive<T>(c: Socket, event: string, match: (a: T) => boolean = () => true) {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        c.off(event, take);
        reject(new Error('timeout ' + event));
      }, 2500);
      function take(a: T) {
        if (!match(a)) return;
        clearTimeout(timer);
        c.off(event, take);
        resolve(a);
      }
      c.on(event, take);
    });
  }
  const state = (c: Socket, match?: (room: SquadRoom) => boolean) =>
    receive<SquadRoom>(c, 'squad:state', match);
  const err = (c: Socket) => receive<{ message: string }>(c, 'squad:error');
  async function table(id: string, maxMembers = 4) {
    const host = await player(id);
    const initial = state(host);
    host.emit('squad:create', { maxMembers });
    const { id: roomId } = await initial;
    return { host, roomId };
  }
  async function sit(roomId: string, id: string) {
    const c = await player(id);
    const joined = state(c);
    c.emit('squad:join', { roomId });
    await joined;
    return c;
  }
  it('keeps a single last seat even with two simultaneous joins', async () => {
    const { roomId } = await table('squad-race-host', 2);
    const guests = await Promise.all([player('squad-race-a'), player('squad-race-b')]);
    const results = await Promise.all(
      guests.map((c) => {
        const reply = new Promise<string>((done) => {
          c.once('squad:state', (room: SquadRoom) => done(String(room.members.length)));
          c.once('squad:error', (e) => done(e.message));
        });
        c.emit('squad:join', { roomId });
        return reply;
      }),
    );
    expect(results.sort()).toEqual(['2', '房间已满，请联系房主。']);
  });
  it('distinguishes tabs from seats, and checks presence again on confirmation', async () => {
    const { host, roomId } = await table('squad-tabs-host');
    const userId = 'squad-tabs-guest';
    const one = await sit(roomId, userId);
    const two = await sit(roomId, userId);
    one.emit('squad:leave', { release: true });
    const denied = err(host);
    host.emit('squad:free', { roomId, userId });
    expect((await denied).message).toContain('未移除');
    const offline = state(host, (r) => r.onlineIds?.length === 1);
    two.disconnect();
    expect((await offline).members).toHaveLength(2);
    const blocked = err(host);
    host.emit('squad:start', { roomId, rehearse: true });
    expect((await blocked).message).toContain('上线');
    const guest = await sit(roomId, userId);
    const stale = err(host);
    host.emit('squad:free', { roomId, userId });
    expect((await stale).message).toContain('未移除');
    const gone = state(host, (r) => r.onlineIds?.length === 1);
    guest.disconnect();
    await gone;
    const single = state(host, (r) => r.members.length === 1);
    host.emit('squad:free', { roomId, userId });
    expect((await single).members[0].isHost).toBe(true);
  });
  it('does not upgrade a rehearsal into a provider call when server config changes', async () => {
    const { host, roomId } = await table('squad-cost-host');
    await sit(roomId, 'squad-cost-guest');
    vi.mocked(ai.serverChatAvailable).mockReturnValue(true);
    const blocked = err(host);
    host.emit('squad:start', { roomId, rehearse: true });
    expect((await blocked).message).toContain('模型配置');
    expect(director.directSquadStory).not.toHaveBeenCalled();
  });
  it('reconnects the host, ignores stale turns and restores the first recap on a failed rerun', async () => {
    const id = 'squad-rejoin-host';
    const { host, roomId } = await table(id);
    const guest = await sit(roomId, 'squad-rejoin-guest');
    const playing = state(host, (r) => r.status === 'playing');
    host.emit('squad:start', { roomId, rehearse: true });
    const opening = await playing;
    expect(opening.source).toBe('preset');
    const denied = err(guest);
    guest.emit('squad:advance', { roomId });
    expect((await denied).message).toContain('房主');
    const gone = state(guest, (r) => r.onlineIds?.length === 1);
    host.disconnect();
    await gone;
    const back = await sit(roomId, id);
    for (const actIndex of [0, 0, 1, 2, 3, 4]) {
      const changed = state(back);
      back.emit('squad:advance', { roomId, round: 1, actIndex });
      const room = await changed;
      expect(room.members).toHaveLength(2);
      expect(room.currentActIndex).toBe(Math.min(4, actIndex + 1));
      expect(room.status).toBe(actIndex === 4 ? 'ended' : 'playing');
    }
    vi.mocked(ai.serverChatAvailable).mockReturnValue(true);
    const failed = err(back);
    const previous = state(back, (r) => r.status === 'ended');
    back.emit('squad:rerun', { roomId, round: 1 });
    expect((await failed).message).toContain('已保留');
    expect((await previous).recap).toEqual(opening.recap);
    vi.mocked(ai.serverChatAvailable).mockReturnValue(false);
    const next = state(back, (r) => r.status === 'playing');
    back.emit('squad:rerun', { roomId, round: 1, rehearse: true });
    expect((await next).round).toBe(2);
    const unchanged = state(back);
    back.emit('squad:advance', { roomId, round: 1, actIndex: 0 });
    expect((await unchanged).currentActIndex).toBe(0);
    expect(director.directSquadStory).toHaveBeenCalledTimes(1);
  });
});
