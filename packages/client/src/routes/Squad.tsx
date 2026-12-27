import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { SquadRoom, SquadMember, SquadAct } from '@furball/shared';
import { Cover, Desk, Heading, Notice } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import { MemberStats } from './SquadHistory';
import { useSquadTable } from '../hooks/useSquadTable';
import { useSquadVoice } from '../hooks/useSquadVoice';
import { getUserId } from '../utils/userId';
import { localPresetMode, requireModel } from '../utils/modelSetup';
import { useRuntimeConfig } from '../utils/runtimeConfig';
import { useByok } from '../utils/byok';
import { useT } from '../utils/i18n';
import { renderChemistryHint } from '../utils/chemistryHint';
import { trackEvent } from '../utils/analytics';
import './squad.css';

const phases = { lobby: '候场', directing: '编剧中', playing: '演出中', ended: '已散场' };
const pick = (room: SquadRoom, id: string) =>
  room.members.find((m) => m.userId === id)?.displayName ?? '同事';
const sources = { preset: '预设剧本', fallback: '编剧未完成，改用预设', model: 'AI 编剧' };
const seats = ['01', '02', '03', '04'];
function Share({ value, invite = false }: { value: string; invite?: boolean }) {
  const [message, say] = useState('');
  const [manual, show] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      say(invite ? '邀请链接已复制。请发给能访问本站的朋友。' : '回顾文字已复制。');
    } catch {
      show(true);
    }
  }
  async function share() {
    try {
      await navigator.share({
        title: 'OFFICE ZOO · 好友攒局',
        ...(invite ? { url: value } : { text: value }),
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') show(true);
    }
  }
  const name = invite ? '邀请链接' : '回顾文字';
  return (
    <div className="sq-share">
      <div className="desk-line">
        <button className="desk-btn" onClick={copy}>
          <Glyph name="copy" />
          复制{name}
        </button>
        {typeof navigator.share === 'function' && (
          <button className="desk-btn" onClick={share}>
            <Glyph name="share" />
            分享
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="desk-detail">
          {message}
        </p>
      )}
      {manual && (
        <Sheet title={'手动复制' + name} onClose={() => show(false)}>
          <div className="desk-confirm">
            <p>无法自动分享，请选中下方内容复制。</p>
            <textarea
              aria-label={name}
              className="desk-field"
              readOnly
              value={value}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button className="desk-btn" onClick={() => show(false)}>
              完成
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
function Cast({
  room,
  online,
  myId,
  release,
  live,
}: {
  room: SquadRoom;
  online: string[];
  myId: string;
  release?: (id: string) => void;
  live: boolean;
}) {
  const [member, select] = useState<SquadMember>();
  const [confirm, setConfirm] = useState(false);
  const present = member && room.members.some((m) => m.userId === member.userId);
  const canFree =
    live &&
    release &&
    member &&
    present &&
    !member.isHost &&
    !online.includes(member.userId) &&
    room.status === 'lobby';
  useEffect(() => {
    if (!canFree) setConfirm(false);
  }, [canFree]);
  useEffect(() => {
    if (member && !present) select(undefined);
  }, [member, present]);
  return (
    <section className="desk-panel sq-cast">
      <Heading
        icon="people"
        aside={
          <span role="status">
            {live ? online.length + ' / ' + room.maxMembers + ' 人在线' : '在线人数待同步'}
          </span>
        }
      >
        本场演员
      </Heading>
      <div className="sq-list">
        {seats.slice(0, room.status === 'lobby' ? room.maxMembers : room.members.length).map((no, i) => {
          const m = room.members[i];
          if (!m)
            return (
              <div key={no} className="sq-empty">
                <span>{no}</span>空位
              </div>
            );
          const here = online.includes(m.userId);
          return (
            <button
              key={m.userId}
              data-me={myId === m.userId}
              aria-haspopup="dialog"
              onClick={() => select(m)}
            >
              <span className="sq-seat">{no}</span>
              <span>
                <b>
                  {m.displayName}
                  {myId === m.userId && '（我）'}
                </b>
                <small>
                  {m.isHost ? '房主' : '演员'}
                  {m.archetypeName ? ' · ' + m.archetypeName : ''}
                </small>
              </span>
              <small data-here={here}>{!live ? '待同步' : here ? '在线' : '离线'}</small>
            </button>
          );
        })}
      </div>
      {member && (
        <Sheet title={member.displayName + ' · 攒局记录'} onClose={() => select(undefined)}>
          <div className="desk-confirm">
            <div className="desk-detail">
              {member.isHost ? '房主' : '演员'} · {member.archetypeName || '自由人'} ·{' '}
              {!live ? '待同步' : online.includes(member.userId) ? '在线' : '离线'}
            </div>
            <MemberStats member={member} />
            {canFree &&
              (confirm ? (
                <>
                  <p>腾出后，朋友仍可在开演前通过邀请链接回来。</p>
                  <div className="desk-pair">
                    <button className="desk-btn" onClick={() => setConfirm(false)}>
                      取消
                    </button>
                    <button
                      className="desk-btn desk-danger"
                      onClick={() => {
                        release(member.userId);
                        select(undefined);
                      }}
                    >
                      确认腾出
                    </button>
                  </div>
                </>
              ) : (
                <button className="desk-btn" onClick={() => setConfirm(true)}>
                  腾出离线座位
                </button>
              ))}
            {!canFree && (
              <Link to="/classic" className="desk-btn" target="_blank" rel="noopener noreferrer">
                在新标签页看经典模式的 12 位同事
                <Glyph name="external" />
              </Link>
            )}
          </div>
        </Sheet>
      )}
    </section>
  );
}
function Hints({ room }: { room: SquadRoom }) {
  const { locale } = useT();
  const lines = room.chemistryTags?.length
    ? room.chemistryTags.map((tag, i) => renderChemistryHint(tag, locale, room.chemistryHints?.[i]))
    : room.chemistryHints;
  return lines?.length ? (
    <details className="desk-details">
      <summary>
        <Glyph name="star" />
        这桌人的默契
        <Glyph name="down" />
      </summary>
      {lines.map((line, i) => (
        <p key={i} className="desk-detail">
          {line}
        </p>
      ))}
    </details>
  ) : null;
}
function Act({
  room,
  act,
  host,
  myId,
  ready,
  advance,
}: {
  room: SquadRoom;
  act: SquadAct;
  host: boolean;
  myId: string;
  ready: boolean;
  advance: () => void;
}) {
  const { voice, start, stop } = useSquadVoice(act, room.members);
  const active = voice.state === 'playing' || voice.state === 'loading';
  const failed = voice.state === 'failed';
  const title = useRef<HTMLHeadingElement>(null);
  const step = room.currentActIndex + 1;
  const last = step === room.acts.length;
  const prompt = act.realLifePrompt;
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, []);
  return (
    <article className="desk-panel sq-stage">
      <div className="desk-caption">
        <span>
          第 {step} 幕 / 共 {room.acts.length} 幕
        </span>
        <span>{room.source && sources[room.source]}</span>
      </div>
      <div className="sq-progress" aria-hidden>
        {room.acts.map((a) => (
          <i key={a.index} data-done={a.index <= step} />
        ))}
      </div>
      <h1 tabIndex={-1} ref={title}>
        {act.title.replace(/^第\s*[一二三四五0-9]+\s*幕\s*[·:：—-]?\s*/, '') || act.title}
      </h1>
      <div className="sq-sound">
        <button
          className="desk-btn"
          disabled={!active && !ready}
          onClick={active ? stop : () => start(failed ? voice.beat : 0)}
        >
          <Glyph name={active ? 'stop' : failed ? 'retry' : 'sound'} />
          {active ? '停止朗读' : failed ? '从本句重试' : voice.state === 'done' ? '再听一遍' : '朗读本幕'}
        </button>
        <small role="status">
          {active
            ? (voice.state === 'playing' ? '正在读' : '准备中') +
              ' · ' +
              (voice.beat + 1) +
              ' / ' +
              act.beats.length
            : failed
              ? '语音暂不可用，仍可阅读。'
              : voice.state === 'done'
                ? '本幕已读完'
                : '可选 · 会请求语音服务'}
        </small>
      </div>
      <ol className="sq-lines">
        {act.beats.map((b, i) => {
          const narrator = b.speakerUserId === 'narrator',
            mine = b.speakerUserId === myId;
          return (
            <li
              key={i}
              data-side={narrator ? 'off' : mine ? 'mine' : 'peer'}
              aria-current={active && voice.beat === i ? 'step' : undefined}
            >
              <span>
                {narrator ? '旁白' : pick(room, b.speakerUserId) + (mine ? '（我）' : '')}
                {active && voice.beat === i && <Glyph name="sound" size={16} />}
              </span>
              <p>{b.line}</p>
            </li>
          );
        })}
      </ol>
      {prompt && (
        <div className="sq-prompt">
          <b>{prompt.targetUserId === myId ? '轮到你了' : '请' + pick(room, prompt.targetUserId) + '接话'}</b>
          <p>{prompt.prompt}</p>
        </div>
      )}
      <Hints room={room} />
      {host ? (
        <button
          className="desk-btn sq-next"
          data-primary
          disabled={!ready}
          onClick={() => {
            stop();
            advance();
          }}
        >
          {last ? '查看回顾' : '下一幕'}
          <Glyph name="next" />
        </button>
      ) : (
        <p className="desk-detail" role="status">
          等待房主{last ? '结束本场' : '翻到下一幕'}，这里会同步更新。
        </p>
      )}
    </article>
  );
}
function Recap({ room, myId }: { room: SquadRoom; myId: string }) {
  const recap = room.recap;
  const [evo, set] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
    const ctl = new AbortController();
    fetch('/api/quiz/evolution/me', { headers: { 'X-User-Id': myId }, signal: ctl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const e = d?.evolution?.events?.[0];
        if (
          !ctl.signal.aborted &&
          e?.kind === 'squad-end' &&
          room.endedAt &&
          Math.abs(e.ts - room.endedAt) < 10000
        )
          set(e.summary);
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [myId, room.endedAt]);
  return (
    <article className="desk-panel desk-stack">
      <div className="desk-caption">
        <span>
          第 {room.round ?? 1} 场 · 共 {room.acts.length} 幕
        </span>
        {room.source && sources[room.source]}
      </div>
      <h1 className="sq-title" tabIndex={-1} ref={title}>
        {recap?.headline || '演出结束'}
      </h1>
      {recap && (
        <>
          <div className="sq-awards">
            {recap.awards.map((a) => (
              <div key={a.userId} data-me={a.userId === myId}>
                <b>
                  <Glyph name="medal" />
                  {a.label} · {pick(room, a.userId)}
                  {a.userId === myId && '（我）'}
                </b>
                <p>{a.line}</p>
              </div>
            ))}
          </div>
          <p>{recap.closer}</p>
          <Hints room={room} />
          <Share
            value={[
              'OFFICE ZOO · ' + recap.headline,
              ...recap.awards.map((a) => a.label + ' · ' + pick(room, a.userId) + '　' + a.line),
              recap.closer,
            ].join('\n')}
          />
        </>
      )}
      {evo && <p className="desk-detail">{evo}</p>}
    </article>
  );
}

export default function Squad() {
  const id = useParams().roomId ?? '';
  const myId = getUserId();
  const navigate = useNavigate();
  const {
    room,
    live,
    online,
    waiting,
    slow,
    error,
    reconnect,
    send,
    leave,
    release,
    valid,
    connected,
    closed,
    roomFull,
  } = useSquadTable(id);
  const [modal, ask] = useState<'exit' | 'rerun' | null>(null);
  const cfg = useRuntimeConfig(),
    byok = useByok();
  const preset = localPresetMode(cfg, !!byok);
  const host = !!room?.members.find((m) => m.userId === myId)?.isHost;
  const full = room?.members.length === room?.maxMembers;
  const everyone = room && online.length >= 2 && online.length === room.members.length;
  const ready = live && !waiting;
  const canStart = ready && !!everyone && !!cfg;
  const lobby = room?.status === 'lobby',
    ended = room?.status === 'ended';
  useEffect(() => {
    ask(null);
  }, [room?.status, id]);
  function start(again: boolean) {
    if (!canStart) return;
    ask(null);
    if (!preset && !requireModel('squad')) return;
    trackEvent('game_start', { mode: 'squad' });
    send(again ? 'rerun' : 'start', preset);
  }
  const another = (
    <button className="desk-btn" data-primary onClick={() => navigate('/squad/new')}>
      <Glyph name="plus" />
      另开一桌
    </button>
  );
  const recover = (
    <button className="desk-btn" onClick={reconnect}>
      <Glyph name="retry" />
      {roomFull ? '再试入座' : '重新连接'}
    </button>
  );
  const home = (
    <button className="desk-btn" onClick={() => navigate('/squad-history')}>
      <Glyph name="book" />
      我的攒局
    </button>
  );
  const connection = error ? (
    <Notice error>{error}</Notice>
  ) : (
    <div role="status" className="desk-state">
      <Glyph name="clock" />
      {!connected ? '正在重新连接…' : slow ? '同步时间较长，可以重新连接。' : '正在同步本场…'}
    </div>
  );
  const heading = !live
    ? '正在恢复座位'
    : host
      ? everyone
        ? full
          ? '全员到齐'
          : '可以开演了'
        : online.length < room.members.length
          ? '等朋友回来'
          : '等一位朋友'
      : '你已入座';
  return (
    <Desk
      tone="team"
      back={room && !closed && !ended ? '离开房间' : '回大厅'}
      to={room && !closed && !ended ? () => ask('exit') : '/'}
    >
      {!room || closed ? (
        <section className="desk-panel desk-stack">
          <Heading icon="ticket">{error ? '暂时进不了房间' : '好友攒局'}</Heading>
          {connection}
          <div className="desk-line">
            {!closed && valid && (slow || error) && recover}
            {id !== 'new' && (slow || error) && another}
            {home}
          </div>
        </section>
      ) : (
        <>
          <div className="desk-caption sq-meta">
            <b>
              <Glyph name="ticket" />
              好友攒局　/　{phases[room.status]}
            </b>
            <span>
              {host ? '我是房主' : '我是演员'} · {live ? '已连接' : '重连中'}
            </span>
          </div>
          {(!live || error || slow) && (
            <div className="desk-line sq-issue">
              {connection}
              {(slow || error) && recover}
            </div>
          )}
          <div className="desk-grid sq-layout">
            <div className="desk-stack">
              {lobby && (
                <>
                  <div className="sq-cover">
                    <Cover label="五幕职场喜剧" title={heading}>
                      <p>
                        {room.maxMembers === 2 ? '两人' : '2 到 ' + room.maxMembers + ' 人'}一起读，房主翻幕。
                      </p>
                    </Cover>
                  </div>
                  <section className="desk-panel desk-stack">
                    <Heading
                      icon={full ? 'seat' : 'share'}
                      aside={
                        <span>
                          {room.members.length} / {room.maxMembers} 席
                        </span>
                      }
                    >
                      {full ? '座位已满' : '邀请同桌'}
                    </Heading>
                    {!full ? (
                      <>
                        <Share value={window.location.origin + '/squad/' + room.id} invite />
                        <p className="desk-detail">
                          {['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
                            ? '本机试玩请用同一台电脑上的另一款浏览器打开。'
                            : '请朋友用另一台设备或浏览器打开链接。'}
                        </p>
                      </>
                    ) : (
                      <p className="desk-detail">{host ? '开演后不能再加入新演员。' : '请等待房主开演。'}</p>
                    )}
                    {host ? (
                      <div className="sq-ready">
                        <p role="status">
                          {!live
                            ? '连接恢复后可开演。'
                            : !everyone
                              ? online.length < room.members.length
                                ? '有朋友离线了。可以等一等，或点名字腾出座位。'
                                : '再来一位朋友就能开演。'
                              : preset
                                ? '使用预设台词，不调用编剧模型。'
                                : '开演将使用房主配置的模型，可能消耗额度。'}
                        </p>
                        <button
                          className="desk-btn"
                          data-primary
                          disabled={!canStart}
                          onClick={() => start(false)}
                        >
                          <Glyph name="play" />
                          {preset ? '用预设剧本开演' : '开演'}
                        </button>
                      </div>
                    ) : (
                      <p className="sq-ready" role="status">
                        等房主开演，剧本会自动出现在这里。
                      </p>
                    )}
                  </section>
                </>
              )}
              {room.status === 'directing' && (
                <section className="desk-panel desk-stack">
                  <Heading icon="pen">正在写这桌的剧本</Heading>
                  <p role="status">房主已经开演，写好后自动进入第一幕。</p>
                  <Hints room={room} />
                </section>
              )}
              {room.status === 'playing' && room.acts[room.currentActIndex] && (
                <Act
                  key={(room.round ?? 1) + '-' + room.currentActIndex}
                  room={room}
                  act={room.acts[room.currentActIndex]}
                  myId={myId}
                  host={host}
                  ready={ready}
                  advance={() => send('advance')}
                />
              )}
              {ended && (
                <>
                  <Recap room={room} myId={myId} />
                  <div className="desk-line">
                    {home}
                    {host && (
                      <button
                        className="desk-btn"
                        disabled={!canStart}
                        data-primary
                        onClick={() => ask('rerun')}
                      >
                        <Glyph name="retry" />
                        原班再演
                      </button>
                    )}
                  </div>
                  {host && !everyone && <p className="desk-detail">等本场成员都在线后，就能再演一场。</p>}
                </>
              )}
            </div>
            <div className="desk-stack">
              <Cast
                room={room}
                online={online}
                myId={myId}
                release={host ? release : undefined}
                live={live}
              />
              {lobby && home}
            </div>
          </div>
          {modal && (
            <Sheet title={modal === 'exit' ? '离开这桌？' : '再演一场？'} onClose={() => ask(null)}>
              <div className="desk-confirm">
                <p>
                  {modal === 'exit'
                    ? lobby && !host
                      ? '离开后会让出座位，开演前可以凭链接再来。'
                      : '离开后会显示离线。请保留当前地址，用同一浏览器回来。'
                    : preset
                      ? '两份预设剧本轮流上演。上一场保留在「我的攒局」。'
                      : '重新请求房主的编剧模型，可能消耗额度。上一场保留在「我的攒局」。'}
                </p>
                <div className="desk-pair">
                  <button className="desk-btn" onClick={() => ask(null)}>
                    取消
                  </button>
                  <button
                    className="desk-btn"
                    data-primary
                    disabled={modal === 'rerun' && !canStart}
                    onClick={modal === 'exit' ? leave : () => start(true)}
                  >
                    {modal === 'exit' ? '确认离开' : '确认再演'}
                  </button>
                </div>
              </div>
            </Sheet>
          )}
        </>
      )}
    </Desk>
  );
}
