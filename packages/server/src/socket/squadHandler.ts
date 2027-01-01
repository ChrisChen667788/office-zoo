/**
 * squadHandler — v1.4.1 squad-mode socket events.
 *
 * Layered onto the same io server as PvP (firedRoomHandler) and the
 * main game engine, with the `squad:` event prefix so we don't collide.
 *
 * Inbound events:
 *   squad:create  { displayName?, scenarioBrief?, maxMembers? }
 *                 → mints a roomId, joins as host
 *   squad:join    { roomId, displayName? }
 *                 → joins existing lobby; rejects if status != 'lobby' or full
 *   squad:leave   { release? }  release an explicitly departing guest before the show
 *   squad:free    { roomId, userId }  host can release a disconnected guest in the lobby
 *   squad:start   { roomId, round?, rehearse? }
 *                 → host only; triggers LLM director, broadcasts 'directing'
 *                   then 'playing' with full state
 *   squad:advance { roomId, round?, actIndex? }
 *                 → host only; bumps currentActIndex by 1; if past last act,
 *                   sets status='ended' and surfaces recap
 *   squad:rerun   { roomId, round?, rehearse? }
 *                 → host only after 'ended'; regenerates the story with the
 *                   same members (e.g. when LLM was down and the fallback
 *                   shipped)
 *
 * Outbound:
 *   squad:state   full SquadRoom snapshot, fired on every state change
 *   squad:peer    {event: 'joined'|'left'|'replaced', userId} delta hints
 *   squad:error   {message}
 *
 * Persistence: in-memory only. Squad rooms are ephemeral sessions —
 * 30-minute hard TTL after 'ended', 1-hour TTL for never-started lobbies.
 */

import { Server as SocketServer, Socket } from 'socket.io';
import { z } from 'zod';
import { logger } from '../utils/logger';
import { validateEvent } from '../utils/validate';
import { findArchetype, type SquadRoom, type SquadMember } from '@furball/shared';
import { findProfile } from '../services/profileStore';
import { analyzeSquadChemistry, directSquadStory, renderHintZh } from '../services/squadDirector';
import { recordSquadEnd } from '../services/squadHistoryStore';
import { squadEndDelta, recordEvolutionEvent } from '../services/archetypeEvolution';
import { squadPreset } from '../services/squadPreset';
import { deployProfile } from '../utils/deployProfile';
import { keyMode, serverChatAvailable, runWithAi } from '../utils/aiClient';
import { socketByok } from '../utils/byokTransport';

const log = logger.child({ component: 'squad' });

// ── In-mem store ─────────────────────────────────────────────────────
const rooms = new Map<string, SquadRoom>();

// Sweeper: 'lobby' rooms older than 1h or 'ended' rooms older than 30min get GC'd.
const LOBBY_TTL = 60 * 60 * 1000;
const ENDED_TTL = 30 * 60 * 1000;
const SWEEP_INTERVAL = 10 * 60 * 1000;
let sweeperStarted = false;
export function squadExpired(room: SquadRoom, now = Date.now()) {
  if (room.status === 'ended') return now - (room.endedAt ?? room.createdAt) >= ENDED_TTL;
  return room.status === 'lobby' && now - room.createdAt >= LOBBY_TTL;
}
function lookup(id: string) {
  const room = rooms.get(id);
  if (room && squadExpired(room)) {
    rooms.delete(id);
    return undefined;
  }
  return room;
}
function startSweeper() {
  if (sweeperStarted) return;
  sweeperStarted = true;
  setInterval(() => {
    for (const id of rooms.keys()) lookup(id);
  }, SWEEP_INTERVAL).unref();
}

// ── Schemas ──────────────────────────────────────────────────────────
const CreateSchema = z.object({
  displayName: z.string().min(1).max(24).optional(),
  scenarioBrief: z.string().max(180).optional(),
  maxMembers: z.number().int().min(2).max(4).optional(),
});
const JoinSchema = z.object({
  roomId: z.string().min(1).max(64),
  displayName: z.string().min(1).max(24).optional(),
});
const RoomIdSchema = z.object({
  roomId: z.string().min(1).max(64),
  rehearse: z.boolean().optional(),
  actIndex: z.number().int().nonnegative().optional(),
  round: z.number().int().positive().optional(),
});

// ── Helpers ──────────────────────────────────────────────────────────
function mintId(): string {
  const rnd = Math.floor(Math.random() * 36 ** 6)
    .toString(36)
    .padStart(6, '0');
  return `sq-${rnd}`;
}

async function buildMember(
  userId: string,
  displayName: string | undefined,
  isHost: boolean,
  seatIndex: number,
): Promise<SquadMember> {
  const profile = userId ? await findProfile(userId).catch(() => null) : null;
  const arc = profile?.topArchetypes?.[0] ? findArchetype(profile.topArchetypes[0]) : null;
  return {
    userId,
    displayName: displayName?.trim() || `员工 ${seatIndex + 1}`,
    archetypeId: arc?.id,
    archetypeName: arc?.name,
    archetypeEmoji: arc?.emoji,
    isHost,
    joinedAt: Date.now(),
  };
}

// ── Setup ────────────────────────────────────────────────────────────
export function setupSquadHandler(io: SocketServer) {
  startSweeper();

  io.on('connection', (socket: Socket) => {
    /** Track which room this socket sits in so disconnect cleans up the
     *  right seat without scanning all rooms. */
    let mySeat: { roomId: string; userId: string } | null = null;
    // v6.167 BYOK — 攒局编剧用开演 / 重开那位 host 自己的 key;所有 squad 事件在这条连接的凭据上下文里执行。
    const onSquad = (event: string, handler: (...args: unknown[]) => unknown) => {
      socket.on(event, (...args: unknown[]) =>
        runWithAi({ byokError: socket.data.byokError, byok: socketByok(socket), usageMode: 'squad' }, () => handler(...args)),
      );
    };
    const needKey = () => !socketByok(socket) && keyMode() === 'byok';

    const userIdOf = (): string => {
      // X-User-Id arrives via auth in handshake — fallback to socket.id
      // for anonymous users so each tab is at least distinguishable.
      const fromHandshake = socket.handshake.auth?.userId;
      if (typeof fromHandshake === 'string' && fromHandshake.length > 0) {
        return fromHandshake.slice(0, 64);
      }
      return `anon-${socket.id.slice(0, 12)}`;
    };

    // Membership belongs to a browser identity. Presence belongs to its
    // current connections. Closing one of two tabs must not vacate both.
    const userId = userIdOf();
    socket.data.squadIdentity = userId;
    let ticket = 0;
    function present(room: SquadRoom) {
      const ids = new Set<string>();
      for (const sid of io.sockets.adapter.rooms.get(room.id) ?? []) {
        const id = io.sockets.sockets.get(sid)?.data.squadIdentity;
        if (id) ids.add(id);
      }
      room.onlineIds = room.members.filter((m) => ids.has(m.userId)).map((m) => m.userId);
      return room.onlineIds;
    }
    function leave(release = false) {
      ticket++;
      if (!mySeat) return;
      const room = rooms.get(mySeat.roomId);
      socket.leave(mySeat.roomId);
      mySeat = null;
      if (!room || present(room).includes(userId)) return;
      if (release && room.status === 'lobby')
        room.members = room.members.filter((m) => m.isHost || m.userId !== userId);
      io.to(room.id).emit('squad:peer', { event: 'left', userId });
      io.to(room.id).emit('squad:state', room);
    }
    socket.on('squad:leave', (args?: { release?: boolean }) => leave(args?.release === true));
    socket.on('disconnect', () => leave());

    function attach(room: SquadRoom) {
      if (mySeat?.roomId !== room.id) leave();
      const wasHere = present(room).includes(userId);
      socket.join(room.id);
      mySeat = { roomId: room.id, userId };
      present(room);
      if (!wasHere) socket.to(room.id).emit('squad:peer', { event: 'joined', userId });
      io.to(room.id).emit('squad:state', room);
    }
    onSquad('squad:create', async (raw: unknown) => {
      const v = validateEvent(CreateSchema, raw);
      if (!v.ok) return socket.emit('squad:error', { message: v.message });
      const seq = ++ticket;
      const member = await buildMember(userId, v.data.displayName, true, 0);
      if (!socket.connected || ticket !== seq) return;
      let id = mintId();
      while (rooms.has(id)) id = mintId();
      const room: SquadRoom = {
        id,
        status: 'lobby',
        members: [member],
        maxMembers: v.data.maxMembers ?? 4,
        scenarioBrief: v.data.scenarioBrief,
        acts: [],
        currentActIndex: 0,
        createdAt: Date.now(),
        round: 1,
      };
      rooms.set(id, room);
      attach(room);
    });
    onSquad('squad:join', async (raw: unknown) => {
      const v = validateEvent(JoinSchema, raw);
      if (!v.ok) return socket.emit('squad:error', { message: v.message });
      const seq = ++ticket;
      const room = lookup(v.data.roomId);
      if (!room) return socket.emit('squad:error', { code: 'room_closed', message: '房间不存在或已过期' });
      if (!room.members.some((m) => m.userId === userId)) {
        if (room.status !== 'lobby')
          return socket.emit('squad:error', {
            code: 'room_closed',
            message: '故事已开演，只有原班成员可以回来。',
          });
        const member = await buildMember(userId, v.data.displayName, false, room.members.length);
        if (ticket !== seq || !socket.connected) return;
        // Admission may change while the profile is loaded.
        if (lookup(room.id) !== room)
          return socket.emit('squad:error', { code: 'room_closed', message: '房间已过期' });
        if (!room.members.some((m) => m.userId === userId)) {
          if (room.status !== 'lobby')
            return socket.emit('squad:error', { code: 'room_closed', message: '故事已开演，无法加入。' });
          if (room.members.length >= room.maxMembers)
            return socket.emit('squad:error', { code: 'room_full', message: '房间已满，请联系房主。' });
          if (!v.data.displayName?.trim()) {
            let seat = 1;
            while (room.members.some((m) => m.displayName === '员工 ' + seat)) seat++;
            member.displayName = '员工 ' + seat;
          }
          room.members.push(member);
        }
      }
      attach(room);
    });

    onSquad('squad:free', (raw: unknown) => {
      const v = validateEvent(RoomIdSchema.extend({ userId: z.string().min(1).max(64) }), raw);
      if (!v.ok) return socket.emit('squad:error', { message: v.message });
      const room = lookup(v.data.roomId);
      if (!room) return socket.emit('squad:error', { code: 'room_closed', message: '房间不存在或已过期' });
      if (
        room.status !== 'lobby' ||
        mySeat?.roomId !== room.id ||
        !room.members.some((m) => m.userId === userId && m.isHost)
      ) {
        return socket.emit('squad:error', { message: '只有房主能在开演前整理座位。' });
      }
      const target = room.members.find((m) => m.userId === v.data.userId && !m.isHost);
      if (!target || present(room).includes(target.userId)) {
        return socket.emit('squad:error', { message: '座位状态已变化，未移除任何人。' });
      }
      room.members = room.members.filter((m) => m !== target);
      io.to(room.id).emit('squad:state', room);
    });

    const direct = async (raw: unknown, again: boolean) => {
      const v = validateEvent(RoomIdSchema, raw);
      if (!v.ok) return socket.emit('squad:error', { message: v.message });
      const room = lookup(v.data.roomId);
      if (!room) return socket.emit('squad:error', { code: 'room_closed', message: '房间不存在或已过期' });
      if (mySeat?.roomId !== room.id) return socket.emit('squad:error', { message: '请重新进入房间。' });
      if (!room.members.some((m) => m.userId === userId && m.isHost))
        return socket.emit('squad:error', { message: '只有房主能开演。' });
      if (room.status !== (again ? 'ended' : 'lobby')) return socket.emit('squad:state', room);
      if (room.members.length < 2 || present(room).length !== room.members.length)
        return socket.emit('squad:error', { message: '需要至少两人，等在座的朋友都上线再开演。' });
      if (needKey()) return socket.emit('squad:error', { code: 'need_key', message: '请房主先配置模型。' });
      const local =
        deployProfile() === 'local' &&
        keyMode() === 'server' &&
        !socketByok(socket) &&
        !serverChatAvailable();
      // Never reinterpret a request for the free rehearsal as permission to use a live provider.
      if (v.data.rehearse && !local)
        return socket.emit('squad:error', { message: '模型配置已变化，请刷新后重新选择。' });
      if (v.data.round !== undefined && v.data.round !== (room.round ?? 1))
        return socket.emit('squad:state', room);
      const round = (room.round ?? 1) + Number(again);
      const tags = analyzeSquadChemistry(room.members);
      const prior = { ...room };
      room.chemistryTags = tags;
      room.chemistryHints = tags.map(renderHintZh);
      room.status = 'directing';
      io.to(room.id).emit('squad:state', room);
      try {
        const story = local
          ? {
              ...squadPreset(room.members, round),
              source: 'preset' as const,
              chemistryHints: room.chemistryHints,
              chemistryTags: tags,
            }
          : await directSquadStory({
              members: room.members,
              scenarioBrief: room.scenarioBrief,
              round,
            });
        Object.assign(room, story, { round, status: 'playing', currentActIndex: 0, endedAt: undefined });
      } catch {
        Object.assign(room, prior);
        present(room);
        io.to(room.id).emit('squad:state', room);
        io.to(room.id).emit('squad:error', {
          message: again ? '重开失败，上一场回顾已保留。' : '编剧暂时不可用，请稍后再试。',
        });
        return;
      }
      io.to(room.id).emit('squad:state', room);
    };
    onSquad('squad:start', (raw) => direct(raw, false));
    onSquad('squad:rerun', (raw) => direct(raw, true));

    // ── squad:advance ────────────────────────────────────────────────
    onSquad('squad:advance', (raw: unknown) => {
      const v = validateEvent(RoomIdSchema, raw);
      if (!v.ok) return socket.emit('squad:error', { message: v.message });
      const room = lookup(v.data.roomId);
      if (!room) return socket.emit('squad:error', { code: 'room_closed', message: '房间不存在或已过期' });
      if (!mySeat || mySeat.roomId !== room.id) return;
      const me = room.members.find((m) => m.userId === mySeat!.userId);
      if (!me?.isHost) return socket.emit('squad:error', { message: '只有房主能翻幕。' });
      if (
        room.status !== 'playing' ||
        (v.data.actIndex !== undefined && v.data.actIndex !== room.currentActIndex) ||
        (v.data.round !== undefined && v.data.round !== room.round)
      )
        return socket.emit('squad:state', room);

      const next = room.currentActIndex + 1;
      if (next >= room.acts.length) {
        room.status = 'ended';
        room.endedAt = Date.now();
        room.currentActIndex = room.acts.length - 1;
        // v1.4.3 — snapshot to history. Fire-and-forget; never block
        // the state broadcast on disk write.
        void recordSquadEnd({
          roomId: room.id,
          endedAt: room.endedAt,
          round: room.round,
          source: room.source,
          members: room.members.map((m) => ({
            userId: m.userId,
            displayName: m.displayName,
            archetypeId: m.archetypeId,
            archetypeName: m.archetypeName,
            archetypeEmoji: m.archetypeEmoji,
          })),
          recap: room.recap,
          actCount: room.acts.length,
          scenarioBrief: room.scenarioBrief,
        }).catch(() => log.warn({ roomId: room.id }, 'Squad history write failed'));
        // v2.0.1 — archetype evolution. Each member's identity drifts a
        // bit toward "social performer" (small visibility+empathy
        // bump). Host gets the additional ambition credit for shaping
        // the room. Fire-and-forget per member; failures swallowed so
        // the squad UX never blocks on a disk write.
        const summary = `${room.members.length} 人攒局 · ${room.acts.length} 幕`;
        for (const m of room.members) {
          if (!m.userId) continue;
          void recordEvolutionEvent(
            m.userId,
            'squad-end',
            squadEndDelta({ isHost: m.isHost, actCount: room.acts.length }),
            summary,
          ).catch(() => {
            /* anonymous / no profile — silent no-op */
          });
        }
      } else {
        room.currentActIndex = next;
      }
      io.to(room.id).emit('squad:state', room);
    });
  });
}

/** Read-only health stats. */
export function getSquadStats() {
  let lobby = 0,
    playing = 0,
    ended = 0;
  for (const r of rooms.values()) {
    if (r.status === 'lobby') lobby++;
    else if (r.status === 'playing') playing++;
    else if (r.status === 'ended') ended++;
  }
  return { lobby, playing, ended, total: rooms.size };
}
