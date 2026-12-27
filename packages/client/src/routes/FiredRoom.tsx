import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSocket, useSocketEvents } from '../hooks/useSocket';
import type { FiredScenario } from '@furball/shared';
import { Cover, Desk, Notice } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import './liveRoom.css';

type Role = 'worker' | 'hr';

interface RoomMessage {
  id: string;
  role: Role;
  content: string;
  ts: number;
}

interface RoomState {
  id: string;
  scenarioId: string;
  scenario: FiredScenario;
  messages: RoomMessage[];
  workerJoined: boolean;
  hrJoined: boolean;
  endedOutcome: 'worker_win' | 'hr_win' | 'draw' | null;
  createdAt: number;
  /** Server adds this on the snapshot it sends to a specific seat. */
  me?: Role;
}

// ----- HR tactic templates: pre-fill the input with classic PUA moves -----
const HR_TACTICS: Array<{ key: string; label: string; emoji: string; text: string }> = [
  {
    key: 'pua',
    emoji: '🌀',
    label: '画饼',
    text: '我们公司未来 3 年要 IPO,你这个时候走太可惜了。再扛半年,下一轮股权肯定有你的份。',
  },
  {
    key: 'press',
    emoji: '⏰',
    label: '施压',
    text: '今天不签的话,明天 OA 账号就关了。流程一旦走完,公司也没办法帮你了。',
  },
  {
    key: 'shame',
    emoji: '😒',
    label: '扣帽子',
    text: '说实话,你的绩效本来就不达标。这次给你 N+1 已经是看在你苦劳的份上,别让我们都难做。',
  },
  {
    key: 'flip',
    emoji: '🤝',
    label: '变脸',
    text: '我是站在你这边的,但 HR 体系不是我一个人说了算。这样吧,我去帮你跟 BU 老板再争取争取。',
  },
  { key: 'accept', emoji: '✅', label: '接受 2N', text: '行,2N 就 2N。你今天签字,明天工资就能打过来。' },
  {
    key: 'reject',
    emoji: '🚫',
    label: '拒绝',
    text: '抱歉,我们能给的就是 N+1,这是公司红线。你要走仲裁也是你的权利。',
  },
];

type Outcome = NonNullable<RoomState['endedOutcome']>;
const outcomes: Record<Outcome, string> = { worker_win: '员工胜', hr_win: 'HR 胜', draw: '平局' };

export default function FiredRoom() {
  const { roomId } = useParams();
  const [search] = useSearchParams();
  const role = search.get('role');
  const scenarioId = search.get('scenarioId');
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [seat, setSeat] = useState('');
  const [blocked, block] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [modal, setModal] = useState<'brief' | 'end' | 'invite' | 'tactics' | null>(null);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const [shareable] = useState(() => typeof navigator.share === 'function');
  const [retry, bump] = useState(0);
  const [pending, setPending] = useState('');
  const [older, setOlder] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // A shared socket survives SPA navigation. Leave on real unmount, not React's effect replay.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current && socket.connected) socket.emit('room:leave');
      });
    };
  }, [socket]);
  const sentJoin = useRef('');
  const typingTimer = useRef<number>();
  const pendingText = useRef('');
  const valid = roomId === 'new' ? !!scenarioId : role === 'worker' || role === 'hr';
  const live = !!(room && connected && seat && seat === socket.id && !blocked);
  const canSend = live && !room?.endedOutcome && !pending;
  const hr = room?.me === 'hr';
  const peer = hr ? room?.workerJoined : room?.hrJoined;
  const link = location.origin + '/fired/room/' + room?.id + '?role=hr';

  useEffect(() => {
    if (!valid || blocked || !connected || !socket.id || !roomId) return;
    const key = socket.id + '-' + roomId + '-' + role;
    if (sentJoin.current === key) return;
    if (roomId === 'new') {
      if (sentJoin.current) {
        setError('未收到建房回执，请回到剧本库重新选择。');
        return;
      }
      socket.emit('room:create', { scenarioId });
    } else socket.emit('room:join', { roomId, role });
    sentJoin.current = key;
  }, [valid, blocked, connected, socket, socket.id, roomId, role, scenarioId, retry]);

  useEffect(() => {
    if (!valid || blocked || live || error) return;
    const timer = setTimeout(() => setError('连接用时较长，请检查网络。'), 10000);
    return () => clearTimeout(timer);
  }, [valid, blocked, live, error, retry]);

  function retryJoin() {
    setError('');
    sentJoin.current = '';
    if (!socket.connected && !socket.active) socket.connect();
    bump((n) => n + 1);
  }
  function resetPending() {
    setPending('');
    pendingText.current = '';
  }
  function stopTyping() {
    window.clearTimeout(typingTimer.current);
    if (socket.connected && room && live) socket.emit('room:typing', { roomId: room.id, isTyping: false });
  }
  useEffect(() => {
    if (!connected) {
      setSeat('');
      setTyping(false);
      window.clearTimeout(typingTimer.current);
    }
  }, [connected]);
  useEffect(() => () => window.clearTimeout(typingTimer.current), []);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      resetPending();
      setError('没有收到回执。请先核对对话记录，草稿已保留。');
    }, 9000);
    return () => clearTimeout(timer);
  }, [pending]);
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setTyping(false), 4000);
    return () => clearTimeout(timer);
  }, [typing]);

  useSocketEvents({
    'room:state': (data: RoomState) => {
      if (blocked || !socket.id || !data.me || (roomId !== 'new' && (data.id !== roomId || role !== data.me)))
        return;
      if (roomId === 'new' && data.scenarioId !== scenarioId) return;
      sentJoin.current = socket.id + '-' + data.id + '-' + data.me;
      setSeat(socket.id);
      setRoom(data);
      setError('');
      if (pendingText.current) {
        const known = new Set(room?.messages.map((m) => m.id));
        const found = data.messages.some(
          (m) => m.role === data.me && m.content === pendingText.current && !known.has(m.id),
        );
        if (found) setDraft('');
        else setError('上条消息未确认，请先核对记录。');
        resetPending();
      }
      if (roomId === 'new') navigate('/fired/room/' + data.id + '?role=worker', { replace: true });
    },
    'room:message': (msg: RoomMessage) => {
      if (!live) return;
      if (msg.role === room?.me && msg.content === pendingText.current) {
        resetPending();
        setDraft('');
        setError('');
      }
      if (msg.role !== room?.me) setTyping(false);
      setRoom((prev) =>
        prev && !prev.messages.some((m) => m.id === msg.id)
          ? { ...prev, messages: [...prev.messages, msg].slice(-60) }
          : prev,
      );
    },
    'room:typing': (data: { isTyping: boolean }) => {
      if (live) setTyping(data.isTyping);
    },
    'room:peer': (data: { event: 'joined' | 'left' | 'replaced'; role?: Role }) => {
      if (data.event === 'replaced') {
        block(true);
        setSeat('');
        setError('这个席位已在另一处打开，当前页面停止发送。');
        return;
      }
      // A join acknowledgement is not a request to join again.
      if (!data.role) return;
      setTyping(false);
      setRoom((prev) =>
        prev
          ? { ...prev, [data.role === 'worker' ? 'workerJoined' : 'hrJoined']: data.event === 'joined' }
          : prev,
      );
    },
    'room:ended': ({ outcome }: { outcome: Outcome }) => {
      setRoom((prev) => (prev ? { ...prev, endedOutcome: outcome } : prev));
      resetPending();
      setTyping(false);
      setModal(null);
    },
    'room:error': ({ message }: { message: string }) => {
      resetPending();
      setError(message);
    },
  });

  useEffect(() => {
    if (!room || older || !log.current) return;
    log.current.scrollTop = log.current.scrollHeight;
  }, [room?.messages.at(-1)?.id, older, room?.endedOutcome]);
  function send() {
    const content = draft.trim();
    if (!content || !canSend || !socket.connected || !room || pendingText.current) return;
    pendingText.current = content;
    setPending(content);
    setError('');
    setOlder(false);
    stopTyping();
    socket.emit('room:say', { roomId: room.id, content });
  }
  function update(text: string) {
    setDraft(text);
    if (!live || !room || !socket.connected) return;
    window.clearTimeout(typingTimer.current);
    socket.emit('room:typing', { roomId: room.id, isTyping: !!text.trim() });
    typingTimer.current = window.setTimeout(stopTyping, 1600);
  }
  if (!valid || !room)
    return (
      <Desk tone="deal" back="剧本库" to="/fired">
        <Cover
          label="裁了么　/　双人对局"
          title={!valid ? '邀请链接不完整' : error ? '暂时无法入座' : '正在入座'}
        />
        <div className="desk-empty">
          {!valid ? (
            <p>请让发起人重新复制完整邀请链接，保留房间和席位信息。</p>
          ) : error ? (
            <Notice error>{error}</Notice>
          ) : (
            <p role="status">{connected ? '正在同步对局…' : '正在连接房间…'}</p>
          )}
          {valid && error && !blocked && roomId !== 'new' && (
            <button className="desk-btn" onClick={retryJoin}>
              <Glyph name="retry" />
              重新加入
            </button>
          )}
          <button className="desk-btn" data-primary onClick={() => navigate('/fired')}>
            返回剧本库
          </button>
        </div>
      </Desk>
    );
  const scene = room.scenario;
  const ended = room.endedOutcome;
  const status = blocked
    ? '席位已切换'
    : !live
      ? '重新连接中'
      : ended
        ? '本轮结束'
        : typing
          ? '对方正在输入…'
          : peer
            ? '对方在线'
            : '等待对方加入';
  return (
    <Desk tone="deal" back="剧本库" to="/fired">
      <section className="duet">
        <div className="duet-head">
          <div>
            <h1>{scene.title}</h1>
            <p role="status">
              你是{hr ? ' HR' : '员工'}　<span data-live={live && peer}>{status}</span>
            </p>
          </div>
          <button className="desk-btn" onClick={() => setModal('brief')}>
            <Glyph name="book" />
            剧本
          </button>
        </div>
        <div
          className="duet-log"
          aria-label="本局对话"
          role="log"
          tabIndex={0}
          ref={log}
          onScroll={(e) => {
            const el = e.currentTarget;
            setOlder(el.scrollHeight - el.scrollTop - el.clientHeight > 56);
          }}
        >
          {!room.messages.length && (
            <div className="duet-empty">
              <Glyph name="chat" size={32} />
              <strong>{peer ? '对方已入座，说点什么吧' : hr ? '等员工回来' : '邀请朋友扮演 HR'}</strong>
              <p>{hr ? scene.hrOpeningLine : scene.playerContext}</p>
              {!peer && !hr && !ended && (
                <button className="desk-btn" data-primary onClick={() => setModal('invite')}>
                  <Glyph name="share" />
                  邀请 HR
                </button>
              )}
            </div>
          )}
          {room.messages.map((msg) => (
            <div className="duet-bubble" key={msg.id} data-mine={room.me === msg.role}>
              <small>
                {msg.role === room.me ? '你' : msg.role === 'hr' ? 'HR' : '员工'} ·{' '}
                {new Date(msg.ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </small>
              <p>{msg.content}</p>
            </div>
          ))}
        </div>
        <div className="duet-foot">
          {error && (
            <Notice error>
              {error}{' '}
              {!live && !blocked && (
                <button className="desk-btn" onClick={retryJoin}>
                  重新加入
                </button>
              )}
            </Notice>
          )}
          {older && (
            <button className="desk-btn" onClick={() => setOlder(false)}>
              <Glyph name="jumpDown" />
              回到最新
            </button>
          )}
          {ended ? (
            <div className="desk-caption">
              <b>本轮结果 · {outcomes[ended]}</b>
              <button className="desk-btn" data-primary onClick={() => navigate('/fired')}>
                返回剧本库
              </button>
            </div>
          ) : (
            <>
              <div className="desk-caption">
                {hr ? (
                  <button className="desk-btn" disabled={!!pending} onClick={() => setModal('tactics')}>
                    <Glyph name="chat" />
                    常用话术
                  </button>
                ) : (
                  <button className="desk-btn" onClick={() => setModal('invite')}>
                    <Glyph name="share" />
                    邀请 HR
                  </button>
                )}
                <button className="desk-btn" disabled={!canSend} onClick={() => setModal('end')}>
                  结束本轮
                </button>
              </div>
              <div className="desk-line">
                <textarea
                  className="desk-field grow"
                  ref={input}
                  aria-label="对话内容"
                  readOnly={!!pending}
                  rows={2}
                  maxLength={800}
                  value={draft}
                  placeholder={live ? '写下你的回应…' : '重连时可以继续写…'}
                  onChange={(e) => update(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button className="desk-btn" data-primary disabled={!canSend || !draft.trim()} onClick={send}>
                  {pending ? '发送中' : '发送'}
                  <Glyph name="send" size={16} />
                </button>
              </div>
            </>
          )}
        </div>
      </section>
      {modal && (
        <Sheet
          title={{ brief: '本局剧本', end: '选择本轮结果', invite: '邀请 HR', tactics: '常用话术' }[modal]}
          onClose={() => setModal(null)}
        >
          <div className="desk-confirm">
            {modal === 'brief' &&
              [
                ['员工背景', scene.playerContext],
                ['剧本设定', scene.legalSituation],
                ['HR 开场', scene.hrOpeningLine],
                ['获胜条件', scene.winCondition],
                ['赔偿上限', scene.maxCompensation + ' 个月工资'],
              ].map(([key, value]) => (
                <div key={key}>
                  <strong>{key}</strong>
                  <p>{value}</p>
                </div>
              ))}
            {modal === 'invite' && (
              <>
                <p>把链接发给朋友，对方打开后会坐到 HR 席位。</p>
                <input
                  className="desk-field"
                  readOnly
                  onFocus={(e) => e.target.select()}
                  value={link}
                  aria-label="邀请链接"
                />
                <button
                  className="desk-btn"
                  data-primary
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setCopied(true);
                    } catch {
                      setManual(true);
                      document.querySelector<HTMLInputElement>('input[aria-label="邀请链接"]')?.select();
                    }
                  }}
                >
                  {copied ? '已复制' : '复制邀请链接'}
                </button>
              </>
            )}
            {modal === 'invite' && manual && <p role="status">已选中链接，请手动复制。</p>}
            {modal === 'invite' && shareable && (
              <button
                className="desk-btn"
                onClick={async () => {
                  try {
                    await navigator.share({ title: '裁了么 · 双人对局', url: link });
                  } catch (e) {
                    if ((e as Error).name !== 'AbortError') setManual(true);
                  }
                }}
              >
                系统分享
              </button>
            )}
            {modal === 'tactics' && (
              <>
                <p className="desk-detail">话术会填到输入框末尾，由你修改后发送。</p>
                {HR_TACTICS.map((t) => (
                  <button
                    key={t.key}
                    className="duet-tactic"
                    disabled={draft.length + t.text.length + 1 > 800}
                    onClick={() => {
                      update([draft, t.text].filter(Boolean).join('\n'));
                      setModal(null);
                      requestAnimationFrame(() => input.current?.focus());
                    }}
                  >
                    <strong>{t.label}</strong>
                    {t.text}
                  </button>
                ))}
              </>
            )}
            {modal === 'end' && (
              <>
                <p>选择后双方将结束本轮，无法继续发送消息。</p>
                {(Object.keys(outcomes) as Outcome[]).map((o) => (
                  <button
                    className="desk-btn"
                    key={o}
                    disabled={!canSend}
                    onClick={() => {
                      if (socket.connected && live) socket.emit('room:end', { roomId: room.id, outcome: o });
                      setModal(null);
                    }}
                  >
                    确认{outcomes[o]}
                  </button>
                ))}
              </>
            )}
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
