import {
  addEvent,
  parseTrace,
  receiptFile,
  checkResult,
  type EventRow,
} from '../../packages/client/src/components/game/connectionLog';
import { it, expect } from 'vitest';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { GamePhase } from '@furball/shared';
import { setupSocketHandler, _getGameForTest } from '../../packages/server/src/socket/socketHandler';
function once(c: Socket, event: string, match: (v: any) => boolean = () => true): Promise<any> {
  return new Promise((resolve, reject) => {
    const done = (v: any) => {
      if (match(v)) {
        clearTimeout(timer);
        c.off(event, done);
        resolve(v);
      }
    };
    const timer = setTimeout(() => {
      c.off(event, done);
      reject(Error('Timeout ' + event));
    }, 10000);
    c.on(event, done);
  });
}
it('reconnects before dispatch, after accepted speech without using its response, and at sealed reveal', async () => {
  const http = createServer(),
    server = new Server(http);
  setupSocketHandler(server);
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const addr = http.address() as { port: number };
  const live = new Set<Socket>();
  const connect = async () => {
    const sock = io('http://127.0.0.1:' + addr.port, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    live.add(sock);
    await once(sock, 'connect');
    return sock;
  };
  function close(c: Socket) {
    c.disconnect();
    live.delete(c);
  }
  const summary = {
    before: 0,
    unusedAck: 0,
    sealed: 0,
    pairedSnapshots: 0,
    checks: 0,
    emitted: 0,
    successfulRetries: 0,
    conflicts: 0,
    privateSeen: 0,
  };
  try {
    const desks = await Promise.all(
      Array.from({ length: 3 }, async () => {
        const spectator = await connect();
        const created = once(spectator, 'game:created');
        spectator.emit('game:create', {
          playerCount: 6,
          mode: 'classic',
          locale: 'zh',
          testimony: true,
        });
        const { gameId } = await created;
        const engine = _getGameForTest(gameId)!;
        engine.createPlayers();
        const stats = {
          broadcasts: 0,
          checks: 0,
          unmatched: 0,
          received: 0,
          crossRoom: 0,
          imports: 0,
          queryMs: [] as number[],
          broadcastMs: [] as number[],
        };
        spectator.on('game:human_speech', () => {
          summary.emitted++;
          stats.broadcasts++;
        });
        const join = async () => {
          const s = await connect();
          const st = once(s, 'game:state');
          s.on('game:seat_observation', () => summary.privateSeen++);
          s.emit('game:join', gameId);
          return { s, view: await st };
        };
        return { gameId, engine, spectator, join, stats };
      }),
    );
    async function claim(c: Socket) {
      const p = once(c, 'game:role_claim_result');
      c.emit('game:claim_role', { roleId: 'hr' });
      expect((await p).ok).toBe(true);
    }
    for (let n = 1; n <= 150; n++) {
      const { gameId, engine, spectator, join, stats } = desks[(n - 1) % 3];
      const before = n <= 50,
        sealed = n > 100;
      engine.state.phase = GamePhase.DISCUSSION;
      engine.state.round = n;
      engine.state.votes = {};
      engine.state.ghostVotes = {};
      const receipt = randomUUID(),
        question = { gameId, round: n, receipt };
      const data = { ...question, text: '核对一下时间。', role: 'hr' };
      const { s: sender } = await join();
      await claim(sender);
      let started = performance.now();
      const line = once(spectator, 'game:human_speech').then(() => {
        stats.broadcastMs.push(performance.now() - started);
      });
      if (!before) {
        sender.emit('game:human_speech', data);
        await line;
      }
      const left = once(spectator, 'game:role_claims', (r) => !r.taken.hr);
      close(sender);
      await left;
      if (sealed) {
        engine.state.phase = GamePhase.VOTE_RESULT;
        engine.state.votes = { witness: 'recipient' };
        engine.state.ghostVotes = { ghost: 'recipient' };
      }
      const [a, b] = await Promise.all([join(), join()]);
      for (const side of [a, b]) {
        expect(side.view.round).toBe(n);
        if (sealed) expect(side.view).toMatchObject({ votes: {}, ghostVotes: {}, ballotSealed: true });
      }
      summary.pairedSnapshots++;
      const query = async (s: Socket, round = n) => {
        summary.checks++;
        stats.checks++;
        const t0 = performance.now();
        const result = await s.timeout(10000).emitWithAck('game:check_guest', { ...question, round });
        stats.queryMs.push(performance.now() - t0);
        return result;
      };
      const matches = await Promise.all([query(a.s), query(b.s)]);
      expect(matches).toEqual(Array(2).fill(before ? 'unknown' : 'received'));
      // A correct receipt must never match a different room.
      expect(
        await a.s
          .timeout(10000)
          .emitWithAck('game:check_guest', { ...question, gameId: desks[n % 3].gameId }),
      ).toBe('unknown');
      stats.crossRoom++;
      if (before) stats.unmatched++;
      else stats.received++;
      let events: EventRow[] = [];
      events = addEvent(events, before ? 'unsent' : 'sent', 0, 'entry');
      events = addEvent(events, 'offline', 0, 'table');
      events = addEvent(events, 'joined', 1000, 'table');
      events = addEvent(events, 'check', 1100, 'action');
      events = addEvent(events, checkResult(matches[0]), 1200, 'action');
      const raw = receiptFile(events);
      expect(parseTrace(raw)).toEqual(events);
      for (const privateField of [gameId, receipt, data.text, a.s.id!, b.s.id!])
        expect(raw).not.toContain(privateField);
      stats.imports++;
      await claim(a.s);
      const submit = async (text = data.text) => {
        const ack = once(a.s, 'game:human_speech_result');
        a.s.emit('game:human_speech', { ...data, text });
        return ack;
      };
      if (before) {
        started = performance.now();
        expect((await submit()).ok).toBe(true);
        await line;
        summary.before++;
      } else if (sealed) summary.sealed++;
      else summary.unusedAck++;
      expect((await submit()).ok).toBe(true);
      summary.successfulRetries++;
      expect((await submit('冲突稿')).reason).toBe('receipt_conflict');
      summary.conflicts++;
      expect(await query(b.s)).toBe('received');
      expect(await query(a.s, n + 1)).toBe('expired');
      const freed = once(spectator, 'game:role_claims', (r) => !r.taken.hr);
      close(a.s);
      close(b.s);
      await freed;
      expect(summary.emitted).toBe(n);
      expect(summary.privateSeen).toBe(0);
      if (n % 25 === 0) console.log('WIRE_STEP', n);
    }
    expect(summary).toEqual({
      before: 50,
      unusedAck: 50,
      sealed: 50,
      pairedSnapshots: 150,
      checks: 600,
      emitted: 150,
      successfulRetries: 150,
      conflicts: 150,
      privateSeen: 0,
    });
    function latency(samples: number[]) {
      const sorted = [...samples].sort((a, b) => a - b);
      const pick = (q: number) => Number(sorted[Math.ceil(q * sorted.length) - 1].toFixed(2));
      return { count: sorted.length, p50: pick(0.5), p95: pick(0.95) };
    }
    const rooms = desks.map(({ stats }) => {
      expect(stats).toMatchObject({ broadcasts: 50, checks: 200, crossRoom: 50, imports: 50 });
      expect(stats.unmatched + stats.received).toBe(50);
      return { ...stats, queryMs: latency(stats.queryMs), broadcastMs: latency(stats.broadcastMs) };
    });
    if (process.env.OZ_RECEIPT_RESULT) {
      const { writeFileSync } = await import('node:fs');
      writeFileSync(
        process.env.OZ_RECEIPT_RESULT,
        JSON.stringify(
          {
            method:
              'local loopback, 3 coexisting rooms in rotation, synthetic phases, two concurrent reconnects, no AI or hosted users',
            ...summary,
            rooms,
          },
          null,
          2,
        ),
        { flag: 'wx' },
      );
    }
  } finally {
    for (const s of live) close(s);
    await new Promise<void>((r) => server.close(() => r()));
  }
}, 400000);
