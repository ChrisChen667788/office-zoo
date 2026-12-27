import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SquadRoom } from '@furball/shared';
import { useSocket, useSocketEvents } from './useSocket';

const validId = (id: string) => /^sq-[a-z0-9]{6}$/.test(id) || id === 'new';
export function useSquadTable(id: string) {
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const [room, setRoom] = useState<SquadRoom>();
  const [attached, seat] = useState('');
  const [issue, setIssue] = useState<{ message: string; code?: string }>();
  const valid = validId(id);
  const closed = !valid || issue?.code === 'room_closed';
  const full = issue?.code === 'room_full';
  const [waiting, wait] = useState(false);
  const [retry, inc] = useState(0);
  const [slow, setSlow] = useState(false);
  const last = useRef('');
  const lock = useRef('');
  const mounted = useRef(false);
  const current = room?.id === id ? room : undefined;
  const live = !!(current && connected && attached && attached === socket.id && !closed);
  const online = live ? (current?.onlineIds ?? current?.members.map((m) => m.userId) ?? []) : [];
  function unlock() {
    lock.current = '';
    wait(false);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current && socket.connected) socket.emit('squad:leave');
      });
    };
  }, [socket]);
  useEffect(() => {
    if (!connected) {
      last.current = '';
      seat('');
      unlock();
      return;
    }
    if (!valid || !socket.connected || !socket.id) return;
    const key = socket.id + '/' + id;
    if (last.current === key) return;
    last.current = key;
    setIssue(undefined);
    setSlow(false);
    if (id === 'new') socket.emit('squad:create', {});
    else socket.emit('squad:join', { roomId: id });
  }, [connected, socket, socket.id, id, valid, retry]);
  useEffect(() => {
    if (live && !waiting && current?.status !== 'directing') {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 9000);
    return () => clearTimeout(timer);
  }, [live, waiting, retry, id, current?.status]);
  useSocketEvents({
    'squad:state': (next: SquadRoom) => {
      if (!socket.connected || !socket.id || !next?.id || (id !== 'new' && id !== next.id)) return;
      if (id === 'new' && last.current !== socket.id + '/new') return;
      setRoom(next);
      seat(socket.id);
      setIssue(undefined);
      const turn = [next.round, next.status, next.currentActIndex].join('/');
      if (lock.current !== turn) unlock();
      if (id === 'new') {
        last.current = socket.id + '/' + next.id;
        navigate('/squad/' + next.id, { replace: true });
      }
    },
    'squad:error': (e: { message: string; code?: string }) => {
      setIssue(e);
      unlock();
      if (e.code === 'room_closed') seat('');
    },
  });
  function reconnect() {
    if (!socket.connected && !socket.active) socket.connect();
    last.current = '';
    seat('');
    unlock();
    setSlow(false);
    setIssue(undefined);
    inc((n) => n + 1);
  }
  function send(verb: 'start' | 'advance' | 'rerun', rehearse = false) {
    if (!current || !live || !socket.connected || lock.current) return;
    lock.current = [current.round, current.status, current.currentActIndex].join('/');
    wait(true);
    setIssue(undefined);
    socket.emit('squad:' + verb, {
      roomId: current.id,
      round: current.round,
      actIndex: current.currentActIndex,
      rehearse,
    });
  }
  function release(userId: string) {
    if (live && current && socket.connected && current.status === 'lobby' && !online.includes(userId)) {
      socket.emit('squad:free', { roomId: current.id, userId });
    }
  }
  function leave() {
    if (socket.connected) socket.emit('squad:leave', { release: true });
    navigate('/');
  }
  return {
    room: current,
    live,
    online,
    waiting,
    slow,
    closed,
    roomFull: full,
    error: valid ? (issue?.message ?? '') : '邀请链接不完整，请向房主索取新链接。',
    reconnect,
    send,
    leave,
    release,
    valid,
    connected,
  };
}
