import { recording } from './recordings';
import { RideEvidence } from './RideEvidence';
import { watchPressure } from './videoPressure';
import { mixRain } from './rideMix';
import type { Lamp } from './RainLight';
import CaseCompare from './CaseCompare';
import { routeReceipt, type RouteReceipt } from './caseContrast';
import { RidePaper, paperAt } from './RidePaper';
import SecondLook from './SecondLookReview';
import { ExitNote } from './ExitNote';
import { canSeek } from './seek';
import { Caption } from './Caption';
import type { Language } from './translation';
import {ViewControl} from './ViewControl';
import {requestedLevel, resolved, degrade, quickView, retryView, type Level, type Status} from './viewMode';
import { PauseChannel, useCurtainStop } from './privacy';
import './curtain.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { busVoice, type VoiceState } from './busVoice';
import './busVoice.css';
import { useRideGesture } from './useRideGesture';
import { useRideLook } from './useRideLook';
import { ActorTicket } from './ActorTicket';
import { publicDirection, ticketActor, ticketContext, ticketCopy } from './ticketIdentity';
import {
  people,
  places,
  quote,
  clue,
  complex,
  deck,
  decide,
  deal,
  inspect,
  review,
  solve,
  agrees,
  placeAt,
  reconstruction,
  logs,
  queryName,
  evidence,
  auditLayout,
  seededDraw,
  type Mix,
  type Claim,
  type File,
} from './deduction';
import {
  story,
  timecode,
  boarding,
  rideNext,
  reply,
  receipt,
  ticketNote,
  rideFrame,
} from './story';
import lines from './show';
import cast from './actor';
import { takes } from './takes';
import { voices } from './witness';
const cameraClick = recording('switch.mp3');
const paper = recording('inspect.mp3');
const stamp = recording('ballot.mp3');
const rainfall = recording('rain.mp3');
import { audioShow,localWords } from './localStage';
import { effectiveLanguage, reviewed, translatedBeat, useStageTracks, voiceBlob } from './stageTracks';
import office from './art/office.png';
import bus from './art/night.png';
import rideArt from './art/ride.png';
import RehearsalSheet, {type Work} from './RehearsalSheet';
import { performanceAt, captions, stageAction } from './performance';
import stage from './art/stage.png';
import poses from './art/poses.png';
import './first.css';
import { Insert, useMotionPermission } from './Insert';
const turnSound = recording('turn.mp3');
import { insertAt, inserts, lastBenchFrame } from './performance';

const hasWitness = voices.every(seat => Object.values(seat).every(recording));
const hasRide = Object.values(takes).every(recording);
const modes = ['蓝页疑案', '晚班车', '单口剧场'];
const photos = [office, bus, stage];
const actor = ticketActor(ticketContext)!;
declare global {
  interface Window {
    render_game_to_text?: () => string;
  }
}
function Icon({ kind }: { kind: string }) {
  const d: Record<string, string> = {
    cover: 'M3 3l18 18M9 5.5A11 11 0 0 1 22 12a18 18 0 0 1-3 4M6 6A16 16 0 0 0 2 12q5 8 14 6M10 10a3 3 0 0 0 4 4',
    case: 'M4 7h16v13H4z M9 7V4h6v3 M4 12h16 M10 12v2h4v-2',
    camera: 'M3 6h12v12H3z M15 10l6-3v10l-6-3 M6 9h2',
    bus: 'M4 16V6Q4 3 8 3h8q4 0 4 3v10q0 2-2 2H6q-2 0-2-2ZM4 6h16M4 12h16M7 15h1m8 0h1M7 18v3m10-3v3',
    mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v3M9 21h6',
    play: 'M6 4l13 8L6 20Z',
    pause: 'M8 5v14m8-14v14',
    ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 6v2m0 3v2m0 3v2',
    replay: 'M4 12a8 8 0 1 1 2 6M4 5v7h7',
    stop: 'M6 6h12v12H6z',
    rain: 'M5 14a4 4 0 0 1 .5-8A6 6 0 0 1 17 7a3.5 3.5 0 1 1 1 7H5ZM8 17l-1 3m6-3-1 3m6-3-1 3',
    sound: 'M4 9h4l5-5v16l-5-5H4ZM16 8q4 4 0 8M19 5q7 7 0 14',
    lamp: 'M7 16C6 13 4 12 4 9a8 8 0 1 1 16 0c0 3-2 4-3 7ZM8 19h8m-6 3h4',
    point: 'M4 12h16m-6-6 6 6-6 6',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill={kind === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={kind === 'pause' ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d[kind]} />
    </svg>
  );
}
function useFocus(change: unknown) {
  const ref = useRef<HTMLHeadingElement>(null);
  const prev = useRef(change);
  useLayoutEffect(() => {
    if (prev.current !== change) {
      prev.current = change;
      ref.current?.focus({ preventScroll: true });
      const box = ref.current?.getBoundingClientRect();
      if (box && (box.top < 0 || box.bottom > window.innerHeight))
        ref.current?.scrollIntoView({ block: 'start' });
    }
  }, [change]);
  return ref;
}
function Scratchpad({ statements, seen }: { statements: Claim[]; seen: Claim[] }) {
  const [w, layout] = useState<readonly number[]>([0, 1, 2]);
  return (
    <details className="ozPad">
      <summary>摆一摆，验证我的猜想</summary>
      <p>
        给一个人换位置，另一个人会和他对调。逐句看真假，再和你查到的记录比一比。草稿不消耗调查次数。
      </p>
      {people.map((p, i) => (
        <label key={p}>
          <b>{p}</b>
          <select
            aria-label={p + '的假设位置'}
            value={w[i]}
            onChange={(e) => layout(placeAt(w, i, +e.target.value))}
          >
            {places.map((name, j) => (
              <option key={name} value={j}>
                {name}
              </option>
            ))}
          </select>
          <span>{agrees(w, statements[i]) ? '原话为真' : '原话为假'}</span>
        </label>
      ))}
      <div className="ozFind" role="status">
        {auditLayout(w, statements, seen)}
      </div>
    </details>
  );
}
function useEvidenceAudio() {
  // One transport. Loading a second quote invalidates an older play rejection.
  const channel = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<number>();
  const [failed, setFailed] = useState<number>();
  const [fx, setFx] = useState(false);
  const stop = useCallback(() => {
    const el = channel.current;
    channel.current = null;
    el?.pause();
    setPlaying(undefined);
    setFailed(undefined);
  }, []);
  useCurtainStop(stop);
  useEffect(() => {
    function hide() {
      if (document.hidden) stop();
    }
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hide);
      const a = channel.current;
      channel.current = null;
      a?.pause();
    };
  }, [stop]);
  function play(url: string, speaker?: number) {
    stop();
    if (!url || document.hidden || (speaker !== undefined && speaker === playing)) return;
    const el = new Audio();
    channel.current = el;
    const fail = () => {
      if (el !== channel.current) return;
      stop();
      if (speaker !== undefined) setFailed(speaker);
      else setFx(false);
    };
    el.onended = () => {
      if (el === channel.current) stop();
    };
    el.onerror = fail;
    el.onplaying = () => {
      if (el !== channel.current || document.hidden) el.pause();
    };
    el.onpause = () => {
      if (el === channel.current && !el.error && !el.ended) stop();
    };
    el.src = url;
    setPlaying(speaker);
    try {
      void el.play().catch(fail);
    } catch {
      fail();
    }
  }
  function effect(url: string) {
    if (fx) play(url);
    else stop();
  }
  return {
    playing,
    failed,
    play,
    effect,
    stop,
    fx,
    toggle: () => {
      setFx(!fx);
      if (!fx) play(cameraClick);
      else stop();
    },
  };
}

function Mystery({
  mix,
  seed,
  report,
  film,
}: {
  mix: Mix;
  seed?: number;
  report: boolean;
  film: boolean;
}) {
  const audio = useEvidenceAudio();
  // Build the deck and its stream atomically, including in React StrictMode.
  const [{ initial, random }] = useState(() => {
    const random = seed === undefined ? Math.random : seededDraw(seed);
    return { initial: deal([], true, random), random };
  });
  const [file, setFile] = useState<File>(initial);
  // Rehearsal diagnostics are volatile. Never persist choices or count a
  // practice attempt as a submission on the next file.
  const [submitted, setSubmitted] = useState(0);
  const [prediction,setPrediction]=useState<number>();
  const [practiced, setPracticed] = useState(0);
  const [initialRoute, setInitialRoute] = useState<RouteReceipt>();
  const [entry] = useState(() =>
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
      ?.type === 'reload' ? 'reload' : 'open',
  );


  const [round, setRound] = useState(1);
  const [past, setPast] = useState<number[]>([]);
  const tried = file.clues;
  const cameras = useRef<HTMLDivElement>(null);
  const ballot = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    // The clicked lookup just became disabled or disappeared. Keep keyboard
    // users on the selected camera, or take them to the unselected ballot.
    const target =
      tried.length === 1
        ? cameras.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
        : ballot.current?.querySelector<HTMLButtonElement>('button');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }, [tried]);
  const [camera, setCamera] = useState(0);
  const [previous, remember] = useState<number[]>([]);
  const record = evidence(deck[file.id], tried);

  const [before, firstVote] = useState<number>();

  const [pick, setPick] = useState<number>();
  const [peek, setPeek] = useState<number>();
  const m = deck[file.id],
    done = file.vote !== undefined;
  const result = done ? solve(file) : null;
  const [closed, setClosed] = useState(false);
  const title = useFocus(String(done) + String(closed));
  const recap = done ? reconstruction(m, tried) : null;
  const currentRoute = report && done && previous.length ? routeReceipt(m.statements, record) : undefined;
  const trace = {
    'data-round': round,
    'data-entry': entry,
    'data-sent': submitted,
    'data-practice': practiced,
    'data-recheck': previous.length > 0,
  };

  if (closed)
    return (
      <div className="ozSheet" {...trace}>
        <div className="ozOver">21:12　／　档案室</div>
        <h1 ref={title} tabIndex={-1}>
          案卷已合上。
        </h1>
        <p>可以在这里结束，也可以换个场景。</p>
        <button onClick={() => setClosed(false)}>回看这次结案</button>
      </div>
    );
  function fresh(same: boolean, holdFirst = false, prediction?: number) {
    setPrediction(prediction);
    audio.stop();
    if (!same) {
      setInitialRoute(undefined);
      setPast([...past.slice(-7), file.id]);
      setRound((n) => n + 1);
    }
    setCamera(holdFirst ? Math.floor((prediction??tried[0]) / people.length) : 0);
    firstVote(undefined);
    remember(same ? tried : []);
    setFile(
      same
        ? { id: file.id, clues: holdFirst ? [tried[0]] : [] }
        : deal([...past, file.id], false, random, mix),
    );
    setPick(undefined);
    setPeek(undefined);
  }
  return (
    <>
      {film && round === 1 && !tried.length && (
        <div className="ozWindow">
          <Insert name="office" />
        </div>
      )}
      <div className="ozSheet" {...trace} data-desk={done ? 'review' : 'active'}>
        <div className="ozOver">
          <span>21:12　／　档案室</span>
          <span>
            第 {round} 局
            {previous.length
              ? ' · 换线复查'
              : round === 2
                ? ''
                : complex(m)
                  ? ' · 进阶'
                  : ' · 常规'}
          </span>
        </div>
        <h1 ref={title} tabIndex={-1}>
          {result ? result.label : '谁换了蓝页？'}
        </h1>
        {!result ? (
          <>
            <p className="ozIntro">
              末站被删了。打印间、茶水间、前台各一人。
              <strong>只有打印间的换页人说谎。</strong>
            </p>
            <div className="ozSplit ozTape">
              <span>{hasWitness ? '点证词听原话' : '证词原文 · 默读版'}</span>
              {cameraClick && paper && stamp && <button
                type="button"
                aria-label="操作音效"
                aria-pressed={audio.fx}
                onClick={audio.toggle}
              >
                操作音效 <b>{audio.fx ? '开' : '关'}</b>
              </button>}
            </div>
            <div className="ozRows">
              {m.statements.map((c, i) => !hasWitness ? (
                <div key={i} className="ozRow ozQuote" role="group"
                  aria-label={(i + 1) + ' 号席，' + people[i] + '的证词'}>
                  <span className="ozNum">0{i + 1}</span>
                  <b>{people[i]}</b>
                  <span className="ozSaid">“{quote(c, i)}”</span>
                </div>
              ) : (
                <button
                  type="button"
                  key={i}
                  className="ozRow ozQuote"
                  aria-label={
                    (audio.playing === i ? '停止播放' : audio.failed === i ? '重试' : '听') +
                    (i + 1) + ' 号席，' + people[i] +
                    '的证词，' +
                    quote(c, i)
                  }
                  aria-pressed={audio.playing === i}
                  onClick={() => audio.play(recording(voices[i][quote(c, i)]), i)}
                >
                  <span className="ozNum">0{i + 1}</span>
                  <b>{people[i]}</b>
                  <span className="ozSaid">“{quote(c, i)}”</span>
                  <span className="ozListen" aria-hidden="true">
                    <Icon
                      kind={audio.playing === i ? 'stop' : audio.failed === i ? 'replay' : 'sound'}
                    />
                  </span>
                </button>
              ))}
            </div>
            {audio.failed !== undefined && (
              <p className="ozFind" role="status">
                {people[audio.failed]}
                的录音暂时无法播放。点原话重试，或直接读证词。
              </p>
            )}
            <div className="ozSplit">
              <b>查监控 · 21:12</b>
              <small>还可查 {2 - tried.length} 次</small>
            </div>
            {previous.length > 0 && (
              <small className="ozLast">
                同题练习 · 上次查了{previous.map(queryName).join('、')}
              </small>
            )}
            {prediction!==undefined && tried.length===1 && (
              <p className="ozFind" role="status">准备核对{queryName(prediction)}。还没查，可以换。</p>
            )}
            {tried.length < 2 && (
              <>
                <div ref={cameras} className="ozCameras" role="group" aria-label="先选一台摄像头">
                  {logs.map((l, j) => (
                    <button
                      key={l}
                      aria-pressed={camera === j}
                      onClick={() => {
                        if (camera !== j) audio.effect(cameraClick);
                        setCamera(j);
                      }}
                    >
                      <Icon kind="camera" />
                      {l}
                    </button>
                  ))}
                </div>
                <div className="ozActions" role="group" aria-label={logs[camera] + '录像中有谁'}>
                  {people.map((p, i) => {
                    const id = camera * people.length + i;
                    const checked = tried.includes(id);
                    return (
                      <button
                        key={id}
                        disabled={checked}
                        onClick={() => {
                          if (pick !== undefined) {
                            firstVote(pick);
                            setPick(undefined);
                          }
                          pendingFocus.current = true;
                          audio.effect(paper);
                          setFile((f) => inspect(f, id));
                        }}
                      >
                        {checked ? '已查' : '查'}
                        {p}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div role="status" className="ozFind">
              {tried.length
                ? record.map((c, i) => <div key={tried[i]}>{clue(c)}</div>)
                : '选镜头，再选人。每查一次，只确认这个人在不在。'}
              {before !== undefined && (
                <div>
                  刚才选了{before === 3 ? '证据不足' : people[before]}
                  。看过新录像，再投一次。
                </div>
              )}
            </div>
            {file.clues.length > 0 && (
              <>
                <div
                  ref={ballot}
                  className="ozBallot"
                  role="group"
                  aria-label={`指认换页人或保留判断，已查 ${tried.length} 次`}
                >
                  {[...people, '证据不足'].map((p, i) => (
                    <button key={i} aria-label={i < 3 ? (i + 1) + ' 号席，' + p : p}
                      aria-pressed={pick === i} onClick={() => setPick(i)}>
                      <span aria-hidden="true" className="ozPickMark" />{p}
                    </button>
                  ))}
                </div>
                <button
                  className="ozPrimary ozWide"
                  disabled={pick === undefined}
                  onClick={() => {
                    if (pick !== undefined) {
                      if (previous.length) setPracticed((n) => n + 1);
                      else {
                        if (report) setInitialRoute(routeReceipt(m.statements, record));
                        setSubmitted((n) => n + 1);
                      }
                      audio.effect(stamp);
                      setFile((f) => decide(f, pick));
                      setPeek(pick === 3 ? m.actual.indexOf(0) : pick);
                    }
                  }}
                >
                  {pick === undefined
                    ? '选一项再交卷'
                    : pick === 3
                      ? '确认保留判断'
                      : '确认指认' + people[pick]}{' '}
                  <Icon kind="point" />
                </button>
              </>
            )}
            <Scratchpad statements={m.statements} seen={record} />
            <details>
              <summary>怎么判断一句话的真假？</summary>
              <p>
                先假设一个人在打印间。他的原话必须为假，另两人说的都得成立。交换茶水间和前台的两人再试。若仍有两名可能的换页人，就该保留判断。
              </p>
            </details>
          </>
        ) : (
          <>
            <p className="ozIntro">
              你选了
              <strong>{file.vote === 3 ? '证据不足' : people[file.vote!]}</strong>
              。按当时的线索，
              {result.candidates.length === 1 ? '只能是' : '还可能是'}
              {result.candidates.map((i) => people[i]).join('或')}。
            </p>
            {before !== undefined && (
              <div className="ozFind">
                第二查之前，你选了{before === 3 ? '证据不足' : people[before]}。
                {before === file.vote ? '最后你维持了原判。' : '第二查后你改了票。'}
              </div>
            )}
            {report && recap ? (
              <section aria-label="查证复盘" className="ozTrail">
                {prediction!==undefined && (
                  <p>你打算查{queryName(prediction)}。{tried.length===1?'保留了第一查，没有再查。':tried[1]===prediction?'按假设查了录像。':'后来改查了'+queryName(tried[1])+'。'}</p>
                )}
                {recap.steps.map((step, i) => (
                  <div key={step.id}>
                    <b>0{i + 1}</b>
                    <div>
                      {clue(m.traces[step.id])}
                      <small>
                        {step.out.length
                          ? '排除' + step.out.map((n) => people[n]).join('、')
                          : '这条记录没有排除人选'}{' '}
                        · {step.remaining.length === 1 ? '仅剩' : '仍可能是'}
                        {step.remaining.map((n) => people[n]).join('或')}
                      </small>
                    </div>
                  </div>
                ))}
                {initialRoute && currentRoute && (
                  <CaseCompare initial={initialRoute} now={currentRoute} clear={() => {
                    setInitialRoute(undefined);
                    title.current?.focus();
                  }} />
                )}
                <details className="ozCounter">
                  <summary>
                    {result.paths.length > 1 ? '为什么还不能确定？' : '哪条记录排除了其他人？'}
                  </summary>
                  <p>只看三句证词，有 {recap.proof.length} 种站位。逐条对照你查到的录像。</p>
                  {recap.proof.map(({ layout, conflict }) => (
                    <div
                      className="ozWorld"
                      key={layout.join('')}
                      data-valid={conflict === undefined}
                    >
                      <b>{people[layout.indexOf(0)]}在打印间</b>
                      <div>
                        茶水间 · {people[layout.indexOf(1)]}　前台 · {people[layout.indexOf(2)]}
                      </div>
                      {conflict === undefined ? (
                        <strong>符合现有证据</strong>
                      ) : (
                        <span>
                          与第 {tried.indexOf(conflict) + 1} 查冲突 · {clue(m.traces[conflict])}
                        </span>
                      )}
                    </div>
                  ))}
                </details>
                <SecondLook statements={m.statements} first={m.traces[tried[0]]} prior={tried[1]}
                  practice={id=>fresh(true,true,id)} />
                <details>
                  <summary>揭开真相，核对三人证词</summary>
                  <div className="ozProof">
                    {m.actual.map((z, i) => (
                      <div key={i}>
                        <small>{places[z]}</small>
                        <b>{people[i]}</b>
                        <span>{z === 0 ? '换了蓝页' : '证词属实'}</span>
                      </div>
                    ))}
                  </div>
                  <p>
                    {people[result.answer]}说“
                    {quote(m.statements[result.answer], result.answer)}” 实际上，
                    {people[m.statements[result.answer].who]}在
                    {places[m.actual[m.statements[result.answer].who]]}。
                  </p>
                  <div className="ozSplit">
                    <b>如果换页的是……</b>
                    <small>查看两种站位</small>
                  </div>
                  <div className="ozActions">
                    {people.map((p, i) => (
                      <button key={i} aria-pressed={peek === i} onClick={() => setPeek(i)}>
                        {p}
                      </button>
                    ))}
                  </div>
                  {peek !== undefined && (
                    <div className="ozAudit" role="status">
                      {review(m, tried, peek).map((r) => (
                        <div key={r.who}>
                          <b>{r.title}</b>
                          <p>{r.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </details>
              </section>
            ) : (
              <>
                {' '}
                <div className="ozProof">
                  {m.actual.map((z, i) => (
                    <div key={i}>
                      <small>{places[z]}</small>
                      <b>{people[i]}</b>
                      <span>{z === 0 ? '换了蓝页' : '证词属实'}</span>
                    </div>
                  ))}
                </div>
                <p>
                  {people[result.answer]}说“
                  {quote(m.statements[result.answer], result.answer)}” 实际上，
                  {people[m.statements[result.answer].who]}在
                  {places[m.actual[m.statements[result.answer].who]]}。
                </p>
                <div className="ozFind">
                  {recap?.steps.map((step) => (
                    <div key={step.id}>
                      {clue(m.traces[step.id])}
                      {step.out.length
                        ? '排除' + step.out.map((i) => people[i]).join('和') + '。'
                        : '没有排除新的人选。'}
                    </div>
                  ))}
                  {recap?.swap !== undefined && (
                    <div>
                      {tried.length === 2 ? '第二查改看' : '再看'}
                      {queryName(recap.swap)}，就能确定。
                    </div>
                  )}
                </div>
                <div className="ozSplit">
                  <b>如果换页的是……</b>
                  <small>查看两种站位</small>
                </div>
                <div className="ozActions">
                  {people.map((p, i) => (
                    <button key={i} aria-pressed={peek === i} onClick={() => setPeek(i)}>
                      {p}
                    </button>
                  ))}
                </div>
                {peek !== undefined && (
                  <div className="ozAudit" role="status">
                    {review(m, tried, peek).map((r) => (
                      <div key={r.who}>
                        <b>{r.title}</b>
                        <p>{r.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {report && tried.length === 2 && (
              <button className="ozRetry" onClick={() => fresh(true, true)}>
                保留第一查，只换第二查
              </button>
            )}
            <div className="ozActions ozEnd">
              <button onClick={() => fresh(true)}>同局换线</button>
              <button onClick={() => fresh(false)}>
                再来一局 <Icon kind="point" />
              </button>
              <button
                onClick={() => {
                  audio.stop();
                  setClosed(true);
                }}
              >
                收起案卷
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
function Bus({ evidenceOn, background, mixer, paper, turnCue, gestures, looks, notesOn, film, scene, details, mask, frames }: {
  evidenceOn: boolean;
  background: React.ReactNode;
  mixer: boolean;
  paper: boolean;
  turnCue: boolean;
  gestures: boolean;
  looks: boolean;
  frames: boolean;
  notesOn: boolean; film: boolean; scene: boolean; details: boolean; mask: boolean;
}) {
  const rustle = useRef<HTMLAudioElement | null>(null);
  function release(el: HTMLAudioElement | null) {
    if (!el) return;
    el.onplaying = el.onended = null;
    el.onerror = null;
    el.pause();
    if (el.hasAttribute('src')) {
      el.removeAttribute('src');
      el.load();
    }
  }
  const stopPaper = useCallback(() => {
    release(rustle.current);
    rustle.current = null;
  }, []);
  const [paperSound, setPaperSound] = useState(true);
  function flipNote() {
    turn(!back);
    stopPaper();
    if (!turnSound || !sound || !paperSound || document.hidden) return;
    const fx = new Audio(turnSound);
    rustle.current = fx;
    fx.onplaying = () => {
      if (rustle.current !== fx || document.hidden) fx.pause();
    };
    const done = () => { if (fx === rustle.current) stopPaper(); };
    fx.onended = done;
    fx.onerror = done;
    try {
      void fx.play().catch(done);
    } catch {
      done();
    }
  }
  const [back, turn] = useState(false);
  const [page, setPage] = useState('seat');
  const [ride, setRide] = useState(boarding);
  const look = useRideLook(page, looks, film);
  const gesture = useRideGesture(page, gestures, frames, film);
  const cueLabel = useRef<HTMLSpanElement>(null);
  const skipAction = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (look.pose?.phase === 'reply' && skipAction.current && document.activeElement === skipAction.current)
      cueLabel.current?.focus({ preventScroll: true });
  }, [look.pose?.phase]);
  const [sound, setSound] = useState(false);
  const [finished, setFinished] = useState(false);
  const [rain, setRain] = useState(true);
  const [rainFailed, setRainFailed] = useState(false);
  const bed = useRef<HTMLAudioElement | null>(null);
  const hush = useCallback(() => {
    const old = bed.current;
    bed.current = null;
    release(old);
  }, []);
  const [ducked, setDucked] = useState(false);
  const [rainMuted, setRainMuted] = useState(false);
  const lower = useCallback((speaking: boolean) => {
    if (!mixer) return;
    setDucked(speaking);
    if (bed.current) setRainMuted(mixRain(bed.current, speaking) === 0);
  }, [mixer]);
  function startRain(speaking: boolean) {
    if (bed.current || document.hidden) return;
    setRainFailed(false);
    const el = new Audio();
    bed.current = el;
    el.loop = true;
    lower(speaking);
    const unavailable = () => {
      if (bed.current !== el) return;
      hush();
      setRain(false);
      setRainFailed(true);
    };
    el.onplaying = () => {
      if (el !== bed.current || document.hidden) el.pause();
    };
    el.onerror = unavailable;
    el.src = rainfall;
    try {
      void el.play().catch(unavailable);
    } catch {
      unavailable();
    }
  }
  const [failed, error] = useState(false);
  const [card, flip] = useState(false);
  const [stageSide, setStageSide] = useState(false);
  const ticketTake = !scene && !mask ? 14 : ticketCopy(stageSide ? 'stage' : 'ride', mask).take;
  const [voice] = useState(busVoice);
  const host = useRef<HTMLSpanElement>(null);
  const [delivery, cue] = useState<VoiceState>();
  const [lastTake, rememberTake] = useState<number>();
  const heading = useFocus(page);
  const halt = useCallback(() => {
    voice.stop();
    stopPaper();
    cue(undefined);
    lower(false);
  }, [voice, stopPaper, lower]);
  const interrupt = useCallback(() => {
    halt();
    hush();
    setSound(false);
    if (turnCue) {
      gesture.hold();
      cue('interrupted');
    }
  }, [halt, hush, turnCue, gesture.hold]);
  useCurtainStop(() => { halt(); hush(); setSound(false); });
  useEffect(() => {
    const leave = () => {
      halt();
      hush();
      setSound(false);
    };
    const hide = () => {
      if (document.hidden) leave();
    };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      voice.stop();
      stopPaper();
      hush();
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [voice, stopPaper, halt, hush]);
  function play(id: number, at = page) {
    if (mask || !host.current) return;
    halt();
    setFinished(false);
    rememberTake(id);
    error(false);
    voice.play(host.current, recording(takes[id]), (state) => {
      if (state === 'failed' || state === 'interrupted') {
        interrupt();
        error(state === 'failed');
        return;
      }
      lower(state !== 'listening');
      cue(state);
      if (state === 'listening') {
        setFinished(true);
        if (!story[at].choices.length) {
          hush();
          setSound(false);
        }
      }
    });
    if (rainfall && rain && host.current.querySelector('audio[src]')) startRain(true);
  }
  function travel(to: string) {
    look.finish();
    gesture.hold();
    halt();
    error(false);
    flip(false);
    setStageSide(false);
    turn(false);
    const next = rideNext(ride, to);
    setRide(next);
    setPage(to);
    if (to === 'exit' || to === 'seat') {
      setRain(true);
      setPaperSound(true);
      setFinished(false);
      hush();
      setRainFailed(false);
      setSound(false);
      rememberTake(undefined);
      return;
    }

    if (to === 'quiet') {
      rememberTake(undefined);
      setFinished(false);
      hush();
      setRainFailed(false);
      setSound(false);
      return;
    }
    if (sound) play(reply(to, next), to);
  }
  const item = story[page];
  const exit = page === 'exit';
  const notes = receipt(page, ride, details);
  const extra = notesOn ? ticketNote(page, ride) : undefined;
  const visiblePaper = paper ? paperAt(page, ride.counted, back) : undefined;
  const prop = visiblePaper && (
    <RidePaper key={page} state={visiblePaper} motion={film} join={() => travel('choice')} />
  );
  const frame = look.pose?.frame ?? rideFrame(page, card);
  return (
    <>
      {!exit && background}
      {!exit && <div className="ozWindow" data-reading={card || back}>
        <div className="ozCamera ozRideCam" data-shot={frames ? frame : -1} aria-hidden="true">
          {frames && frame >= 0 && (
            <img
              src={rideArt}
              alt=""
              style={{
                left: frame % 2 ? '-100%' : '0',
                top: frame >= 2 ? '-100%' : '0',
              }}
            />
          )}
        </div>
        {film && gesture.shot && (
          <video key={gesture.shot} ref={gesture.video} muted playsInline disablePictureInPicture
            tabIndex={-1} preload="auto" data-reel={gesture.shot} className="ozFilm" aria-hidden="true" />
        )}
        {!gestures && film && page === 'split' && <Insert key="give" name="give" />}
        {!gestures && film && page === 'sheet' && <Insert key="sheet" name="sheet" />}
      </div>}
      <div className="ozSheet ozBus" data-left={exit || undefined}>
        <span hidden ref={host} />
        {exit ? (
          <>
            <div className="ozOver">本次试读已清空</div>
            <h1 ref={heading} tabIndex={-1}>
              到站了。
            </h1>
            <p>车票、手记和选择已清空。声音已停，不会追发消息。</p>
            <p className="ozExitHint">需要留个记录的话，可以只选问题类型。文件由你保管，不会自动提交。</p>
            <div className="ozExitActions">
              <button type="button" onClick={() => travel('seat')}>重新上车</button>
              <ExitNote />
            </div>
          </>
        ) : (
          <>
            <div className="ozOver">
              <span>{item.beat}</span>
              <div className="ozBoundaries">
                {page !== 'quiet' && page !== 'seat' && item.choices.length > 0 &&
                  <button type="button" onClick={() => travel('quiet')}>不聊了</button>}
                <button type="button" onClick={() => travel('exit')}>立即离开</button>
              </div>
            </div>
            <h1 ref={heading} tabIndex={-1}>
              {item.name}
            </h1>
            {page !== 'quiet' && (!scene || page !== 'seat') && !mask && (
              <div className="ozSpeaker">{actor.name}　/　{actor.age} 岁 · {actor.job}</div>
            )}
            {turnCue && !mask && page !== 'quiet' && delivery && !failed && (
              <div className="oz-turn-note" role="status" data-voice={delivery}>
                <Icon kind={delivery === 'speaking' ? 'sound' : delivery === 'interrupted' ? 'pause' : 'ticket'} />
                {delivery === 'waiting' ? '原声准备中' : delivery === 'speaking'
                  ? (page === 'seat' && scene ? '他在说话' : '周屿在说话')
                  : delivery === 'interrupted' ? '已停声，可以接话'
                  : item.choices.length ? '他说完了，在听你说' : '这一句说完了'}
              </div>
            )}
            {page !== 'quiet' && <blockquote>“{cast[reply(page, ride)].text}”</blockquote>}
            <p className="ozDirection">
              {scene && page === 'seat'
                ? '他把背包挪到膝上。拉链底下，露出半张撤站申请。'
                : scene && page === 'list'
                  ? '还差一个签名，环线就不停旧厂门口了。他把表往你这边推了推。'
                  : gesture.shot === 'sheet'
                    ? '原表只印了「下车数」。右边连一个空格都没有。'
                    : publicDirection(extra?.direction ?? item.direction,mask)}
            </p>
            {page !== 'wait' && prop}
            {notes.length > 0 &&
              (extra ? (
                <section
                  className="ozSlip"
                  aria-label="本次班车记录"
                  data-side={back ? 'note' : 'receipt'}
                >
                  <div aria-live="polite" aria-atomic="true">
                    <div className="ozStub">
                      <Icon kind="ticket" />
                      {back ? (mask?'他的手记　·　仅本场':'周屿的手记　·　仅本场') : '18:04 环线　／　旧厂门口'}
                    </div>
                    {back ? (
                      <>
                        {prop}
                        <p className="ozPencil">{extra.note}</p>
                      </>
                    ) : (
                      <p>
                        <strong>{notes[0]}</strong>
                        <br />
                        {notes[1]}
                        {details && (
                          <span className="ozTomorrow">
                            {ride.counted ? '明晚 · 他来数前门上车的人' : '明晚 · 他去核实漏记的上车数'}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <button onClick={flipNote}>
                    <Icon kind="replay" />
                    {back ? '翻回工作回执' : mask ? '看他的手记' : '看周屿的手记'}
                  </button>
                </section>
              ) : (
                <div className="ozReceipt" aria-label="本次班车记录">
                  <div>
                    <b>旧厂门口</b>　 /　18:04 环线
                  </div>
                  <strong>{notes[0]}</strong>
                  <span>{notes[1]}</span>
                </div>
              ))}
            {evidenceOn && notes.length > 0 && <RideEvidence key={page} page={page} ride={ride} />}
            {notes.slice(2).map((n) => (
              <p key={n} className="ozFind">
                {n}
              </p>
            ))}
            {frames && gesture.shot && (
              <div className="oz-gesture" data-gesture={gesture.state}>
                <span>{gesture.note}</span>
                <button type="button" aria-disabled={gesture.state === 'ended'} onClick={gesture.toggle}>
                  {gesture.state === 'running' ? '暂停动作' : gesture.state === 'ended' ? '动作已结束' : '继续动作'}
                </button>
              </div>
            )}
            {look.pose && (
              <div className="oz-ride-look" data-cue={look.pose.phase}>
                <span ref={cueLabel} className="oz-look-note" tabIndex={-1} role="status" aria-atomic="true">
                  {look.pose.note}
                </span>
                <div className="oz-look-tools">
                  {frames && (
                    <button
                      ref={skipAction}
                      type="button"
                      aria-disabled={look.pose.phase === 'reply'}
                      tabIndex={look.pose.phase === 'reply' ? -1 : 0}
                      onClick={look.finish}
                    >
                      跳过动作
                    </button>
                  )}
                  <button type="button" onClick={() => travel('quiet')}>先不回答</button>
                </div>
              </div>
            )}
            <div className="ozStack">
              {item.choices.map(([txt, to]) => visiblePaper === 'apart' && to === 'choice' ? null : (
                <button key={to} onClick={() => travel(to)}>
                  {txt}
                  <Icon kind="point" />
                </button>
              ))}
              {!item.choices.length && <button onClick={() => travel('exit')}>到站下车</button>}
            </div>
            {card && !scene && <p className="ozFind" role="status">{ticketCopy('ride',mask).ticket}</p>}
            {card && scene && (
              <ActorTicket masked={mask} changeSide={(stage) => {
                halt();
                hush();
                setSound(false);
                error(false);
                rememberTake(undefined);
                setFinished(false);
                setStageSide(stage);
              }} />
            )}
            {page !== 'quiet' && (
              <div className="ozLinks">
                {hasRide && !mask && !(card && stageSide) && <button
                  aria-pressed={sound}
                  onClick={() => {
                    if (sound) {
                      look.finish();
                      interrupt();
                    } else {
                      setSound(true);
                      play(
                        failed && lastTake !== undefined ? lastTake : (card && ticketTake !== undefined) ? ticketTake : reply(page, ride),
                      );
                    }
                  }}
                >
                  <Icon kind="sound" />
                  {sound ? '停止语音' : failed ? '重试语音' : card && scene ? '听车上原声' : scene && page === 'seat' ? '听他说' : '听周屿说'}
                </button>}
                {sound && finished && lastTake !== undefined && (
                  <button type="button" onClick={() => play(lastTake)}>
                    <Icon kind="replay" />
                    再听这句
                  </button>
                )}
                {page === 'seat' && (
                  <button
                    onClick={() => {
                      setStageSide(false);
                      error(false);
                      rememberTake(undefined);
                      if (card) {
                        flip(false);
                        halt();
                        hush();
                        setSound(false);
                        return;
                      }
                      flip(true);
                      setRide((r) => rideNext(r, 'badge'));
                      if (hasRide && ticketTake !== undefined && (sound || !scene)) {
                        setSound(true);
                        play(ticketTake);
                      }
                    }}
                  >
                    <Icon kind="ticket" />
                    {card ? '收起工牌' : '工牌背面'}
                  </button>
                )}
              </div>
            )}
            {rainfall && sound && page !== 'quiet' && (
              <div className="ozSplit ozWeather">
                <span>
                  {rainFailed ? '雨声未加载，对白仍可听' : !rain ? '雨声已关' :
                    ducked ? rainMuted ? '说话时雨声暂停' : '说话时雨声减弱' : '雨夜班车'}
                </span>
                <button
                  type="button"
                  aria-label="车窗雨声"
                  aria-pressed={rain}
                  onClick={() => {
                    if (rain) hush();
                    setRain(!rain);
                    if (!rain) startRain(ducked);
                  }}
                >
                  <Icon kind="rain" />
                  车窗雨声 <b>{rain ? '开' : '关'}</b>
                </button>
                {turnSound && mixer && <button type="button" aria-label="翻页声" aria-pressed={paperSound}
                  onClick={() => {
                    if (paperSound) stopPaper();
                    setPaperSound(!paperSound);
                  }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 3h14v11l-7 7H5zM12 21v-7h7M9 8h6"/>
                  </svg>
                  翻页声 <b>{paperSound ? '开' : '关'}</b>
                </button>}
              </div>
            )}
            {failed && <p role="status">暂时没有声音，可以继续读。</p>}
          </>
        )}
      </div>
    </>
  );
}
const sections = [
  [0, '感应灯'],
  [15, '旧车票'],
  [19, '替我开会'],
  [34, '门口'],
  [42, '明天见'],
] as const;
function Camera({ index }: { index: number }) {
  // The backdrop is a contact sheet. Changing a cell cuts between discrete
  // illustrated poses. The footage, captions and seeking share one clock.
  const cuts = [
    [2, 0],
    [5, -1],
    [6, 0],
    [8, -1],
    [12, 0],
    [15, 1],
    [19, 2],
    [23, 0],
    [26, 2],
    [33, 3],
    [34, -1],
    [36, 3],
    [38, -1],
    [39, 1],
    [42, -1],
    [43, 0],
    [45, 3],
    [46, -1],
    [47, 0],
    [49, 3],
  ];
  const shot = cuts.filter(([cue]) => index >= cue).at(-1)?.[1] ?? -1;
  return (
    <div aria-hidden="true" className="ozCamera" data-shot={shot}>
      {shot >= 0 && (
        <img
          src={poses}
          alt=""
          style={{
            left: shot % 2 ? '-100%' : '0',
            top: shot >= 2 ? '-100%' : '0',
          }}
        />
      )}
    </div>
  );
}
function Show({ actions, cuts, film, hold, frames, work, setWork }: { actions: boolean; work:Work;setWork:(w:Work)=>void; frames: boolean; cuts: boolean; film: boolean; hold: boolean }) {
  const el = useRef<HTMLAudioElement>(null);
  const [t, position] = useState(0);
  const [playing, live] = useState(false);
  const [interrupted, notice] = useState(false);
  const [waiting, buffer] = useState(false);
  const requested = useRef(false);
  const [failed, error] = useState(false);
  const [mute, muted] = useState(false);
  const [speed, rate] = useState(1);
  const [final, done] = useState(false);
  const [language, setLanguage] = useState<Language>('zh');
  const [compact, setCompact] = useState(false);
  const [script, read] = useState(()=>new URLSearchParams(window.location.search).get('rehearse')==='1');
  const [rehearse,openEditor] = useState(false);
  const editorButton = useRef<HTMLButtonElement>(null);
  const endOfBeat = useRef<number|null>(null);
  const [cursor, setCursor] = useState(0);
  const scriptButton = useRef<HTMLButtonElement>(null);
  function closeScript() {
    read(false);
    scriptButton.current?.focus();
  }
  const generation = useRef(0);
  // Some static hosts reply 200 to Range requests. Keep the intended cue
  // separate until an actual local seek is possible, even across a pause.
  const pending = useRef<number | null>(null);
  const pausedAt = useRef<number | null>(null);
  const download = useRef<AbortController | null>(null);
  const objectURL = useRef<string | null>(null);
  const stop = useCallback(() => {
    generation.current++;
    endOfBeat.current=null;
    download.current?.abort();
    download.current = null;
    buffer(false);
    requested.current = false;
    notice(false);
    el.current?.pause();
    live(false);
  }, []);
  const suspend = useCallback(() => {
    const a = el.current;
    if (!a || a.ended || (!requested.current && a.paused && !download.current)) return;
    const at = pending.current ?? a.currentTime;
    pending.current = at;
    position(at);
    stop();
    notice(true);
  }, [stop]);
  const revision=useRef('');
  const removeSource=useCallback(()=>{
    const a=el.current;
    if(a && pending.current===null && !a.ended)pending.current=a.currentTime;
    suspend();
    revision.current='';
    if(a?.hasAttribute('src')){a.removeAttribute('src');a.load()}
    if(objectURL.current)URL.revokeObjectURL(objectURL.current);
    objectURL.current=null;
  },[suspend]);
  const tracks=useStageTracks(playing,removeSource);
  const unavailable=reviewed ? !tracks.current?.voice : !audioShow;
  useCurtainStop(()=>{suspend();openEditor(false)});
  const reachedEnd=useCallback((a:HTMLAudioElement)=>{
    if(endOfBeat.current===null || a.seeking || a.paused || pending.current!==null || a.currentTime<endOfBeat.current)return false;
    stop();
    return true;
  },[stop]);
  useEffect(() => {
    const a = el.current!;
    function hide() {
      if (document.hidden) suspend();
    }
    const devices = navigator.mediaDevices;
    devices?.addEventListener?.('devicechange', suspend);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', suspend);
    window.addEventListener('offline', suspend);
    return () => {
      generation.current++;
      download.current?.abort();
      a.pause();
      if (objectURL.current) URL.revokeObjectURL(objectURL.current);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('offline', suspend);
      devices?.removeEventListener?.('devicechange', suspend);
    };
  }, [suspend]);
  useEffect(() => {
    if (!playing) return;
    let f = 0;
    const update = () => {
      const a = el.current;
      if (a && !a.paused && pending.current === null) {
        if(reachedEnd(a))return;
        position(a.currentTime);
        f = requestAnimationFrame(update);
      }
    };
    update();
    return () => cancelAnimationFrame(f);
  }, [playing,reachedEnd]);
  function seek(to: number) {
    const a = el.current!;
    notice(false);
    done(false);
    const next = Math.max(0, Math.min(179.95, to));
    position(next);
    pausedAt.current = null;
    pending.current = next;
    if (download.current) return;
    if (a.error || (reviewed && !revision.current)) return;
    if (next > 0 && !canSeek(a.seekable, next) && !a.src.startsWith('data:') && !a.src.startsWith('blob:')) {
      if (!a.paused) {
        a.pause();
        void start(next);
      }
      return;
    }
    try {
      // During paused scrubbing an old WebKit seeked can arrive after the
      // next cue. Keep the user's selection authoritative until playback.
      if (a.paused) return;
      a.currentTime = next;
      pending.current = null;
    } catch {
      error(true);
    }
  }
  async function start(at: number) {
    const a = el.current!;
    pausedAt.current = null;
    requested.current = true;
    notice(false);
    error(false);
    const token = ++generation.current;
    try {
      if (reviewed) {
        buffer(true);
        pending.current=at;
        const approval=await tracks.refresh();
        if(token!==generation.current)return;
        if(!approval?.voice || document.hidden){stop();return}
        const id=approval.voice;
        if(!objectURL.current || revision.current!==id || a.error){
          const controller=new AbortController();
          download.current=controller;
          const timer=setTimeout(()=>controller.abort(),12000);
          let audio:Blob;
          try {audio=await voiceBlob(id,controller.signal)} finally {clearTimeout(timer)}
          if(token!==generation.current)return;
          download.current=null;
          if(!tracks.permits(id) || document.hidden){removeSource();return}
          if(objectURL.current)URL.revokeObjectURL(objectURL.current);
          objectURL.current=URL.createObjectURL(audio);
          revision.current=id;
          a.src=objectURL.current;
          a.load();
        }
        if(!tracks.permits(id)){removeSource();return}
      }else if (
        at > 0 &&
        !a.src.startsWith('data:') &&
        (a.error || (!a.src.startsWith('blob:') && !canSeek(a.seekable, at)))
      ) {
        // The bundled three-minute MP3 is small enough to retry as a whole.
        // Never let a late response start a show that has been stopped.
        pending.current = at;
        const controller = new AbortController();
        download.current = controller;
        live(false);
        buffer(true);
        const response = await fetch(audioShow, { signal: controller.signal });
        if (!response.ok) throw new Error('Audio unavailable');
        const file = await response.blob();
        if (!file.size || response.status === 206 || /text\/html/i.test(file.type)) throw Error('Incomplete audio');
        if (token !== generation.current) return;
        download.current = null;
        if (document.hidden) return stop();
        if (objectURL.current) URL.revokeObjectURL(objectURL.current);
        objectURL.current = URL.createObjectURL(file);
        a.src = objectURL.current;
        a.load();
      } else if (a.error) {
        a.load();
      }
      if (pending.current !== null) {
        a.currentTime = pending.current;
        pending.current = null;
      }
      a.playbackRate = speed;
      await a.play();
    } catch {
      if (token === generation.current) {
        error(true);
        stop();
      }
    }
  }
  function toggle() {
    const a = el.current!;
    if (!a.paused || playing || waiting) {
      stop();
      return;
    }
    if (final) seek(0);
    void start(final ? 0 : (pending.current ?? a.currentTime));
  }
  function listenRange(at: number, end: number) {
    stop();
    seek(at);
    pending.current = at;
    endOfBeat.current = end;
    void start(at);
  }
  const line = performanceAt(t);
  const source=final ? lines.at(-1)!.text : t < lines[0].at ? '' : line.text;
  const words=reviewed ? tracks.current?.en ?? [] : localWords;
  const translation=translatedBeat(words,t,final);
  const shown=effectiveLanguage(language,translation,source);
  const englishRequested=language==='en'||language==='both';
  const missing=englishRequested && (!words.some(Boolean) || shown!==language);
  const trackHint=!reviewed && !audioShow ? '默读版 · 拖动进度条或点选台词' : unavailable
    ? tracks.phase==='loading'?'正在核对原声…':'原声不可用，可先读台本'
    : englishRequested?'中文原声 · 无英语配音':'中文原声';

  const movement = actions && (mute || unavailable || !frames) && (shown === 'zh' || shown === 'both' || missing)
    ? stageAction(t) : undefined;
  const liveCut = cuts && film ? insertAt(t, hold) : undefined;
  // Pre-decode only the upcoming muted shot. A pause outside the shot
  // cancels its source via Insert's cleanup. Never advance the master.
  const upcoming = !liveCut && cuts && film && playing && !waiting
    ? inserts.find(i => t < i.start && t >= i.start - 1.5)
    : undefined;
  const insert = liveCut ?? upcoming;
  const frozen = !!insert && t >= insert.end;
  const idx = line.idx;
  const listRef = useRef<HTMLDivElement>(null);
  // Enter the current line once. Advancing audio must not move a reader's focus.
  useLayoutEffect(() => {
    if (!script) return;
    listRef.current?.querySelector<HTMLButtonElement>('button[aria-current="true"]')?.focus();
    function dismiss(e: KeyboardEvent) {
      if (
        e.key !== 'Escape' || e.defaultPrevented || document.fullscreenElement ||
        document.querySelector('dialog[open]') || !listRef.current?.getClientRects().length
      ) return;
      e.preventDefault();
      closeScript();
    }
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [script]);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (
      !script ||
      !list ||
      list.contains(document.activeElement) ||
      !list.querySelector('[aria-current=true]')
    )
      return;
    const now = list.querySelector<HTMLButtonElement>('[aria-current=true]')!;
    list.scrollTop += now.getBoundingClientRect().top - list.getBoundingClientRect().top -
      (list.clientHeight - now.offsetHeight) / 2;
    setCursor(idx);
  }, [script, idx]);
  const section = sections.filter(([i]) => idx >= i).at(-1)!;
  return (
    <>
      <div
        className="ozWindow"
        data-note={cuts && t >= 132.1589 && t < 146.053 ? 'warm' : 'live'}
        data-light={
          (cuts && t >= 3.535 && t < 5.1721) || idx === 2 || idx === 5 || idx === 28 || idx === 42
            ? 'dim'
            : 'on'
        }
      >
        {frames && <Camera index={idx} />}
        {insert && (
          <Insert
            key={insert.name}
            name={insert.name}
            prepare={!!upcoming}
            time={upcoming ? 0 : frozen ? lastBenchFrame : t - insert.start}
            run={!upcoming && playing && !waiting && !frozen}
            speed={speed}
          />
        )}
      </div>
      <div className="ozSheet ozShow">
        <audio
          ref={el}
          src={reviewed || !audioShow ? undefined : audioShow}
          preload={reviewed ? "none" : "metadata"}
          muted={mute}
          onWaiting={(e) => {
            if (!e.currentTarget.paused) buffer(true);
          }}
          onTimeUpdate={(e) => {
            const a = e.currentTarget;
            if(reachedEnd(a))return;
            // WebKit can report the old seek origin a frame AFTER pause.
            // Restore once, never override an explicit new cue or replay.
            const mark = pausedAt.current;
            if (
              mark !== null &&
              a.paused &&
              !a.seeking &&
              !a.ended &&
              !a.error &&
              pending.current === null &&
              Math.abs(a.currentTime - mark) > 0.08
            ) {
              pausedAt.current = null;
              a.currentTime = mark;
            }
          }}
          onSeeked={(e) => {
            const a = e.currentTarget;
            // A quick pause may arrive before WebKit finishes the seek.
            if (a.paused && !a.ended && pending.current === null) position(a.currentTime);
          }}
          onPlaying={(e) => {
            buffer(false);
            if (document.hidden || (reviewed && !tracks.permits(revision.current))) suspend();
            else if (e.currentTarget.paused || !requested.current) e.currentTarget.pause();
            else {
              requested.current = true;
              notice(false);
              live(true);
            }
          }}
          onPause={(e) => {
            const a = e.currentTarget;
            if (!a.paused || download.current || (reviewed && !revision.current)) return;
            buffer(false);
            if (requested.current && !a.ended && !a.error) notice(true);
            requested.current = false;
            live(false);
            pausedAt.current = a.ended || a.seeking || a.error ? null : a.currentTime;
            position(pending.current ?? a.currentTime);
          }}
          onError={() => {
            if (download.current || (reviewed && !revision.current)) return;
            stop();
            error(true);
          }}
          onEnded={() => {
            stop();
            position(180);
            done(true);
          }}
        />
        <div className="ozOver">
          {actor.name}　／　单口首演 <span>03:00</span>
        </div>
        <h1>{final ? '谢谢，赶得上。' : '会议室的灯'}</h1>
        <div
          className={'ozProp ' + (playing && line.speaking ? 'isLive' : '')}
          data-prop={line.prop}
        >
          <Icon kind={line.prop === '票' ? 'ticket' : line.prop === '灯' ? 'lamp' : 'mic'} />
          <span>
            {final ? '谢幕' : cuts && t >= 53.1132 && t < 58.58 ? '18:04　／　旧车票' : section[1]}
          </span>
          <span className="ozBars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} />
            ))}
          </span>
          <label className="ozCaptionPicker">
            字幕
            <select aria-label="字幕语言" value={language}
              onKeyDown={e=>{if(e.key==='Escape') e.stopPropagation()}}
              onChange={e=>{setCompact(false);setLanguage(e.target.value as Language)}}>
              <option value="zh">中文</option>
              {(reviewed || localWords.length > 0) && <option value="en">English</option>}
              {(reviewed || localWords.length > 0) && <option value="both">双语</option>}
              <option value="off">关闭</option>
            </select>
          </label>
        </div>
        <div className="ozTrackNote" role="status" data-warn={(reviewed && unavailable)||missing||undefined}>
          <span>{trackHint}{missing ? ' · 本拍显示中文' : ''}</span>
          {reviewed && unavailable && tracks.phase!=='loading' &&
            <button type="button" onClick={()=>void tracks.refresh()}>重新核对</button>}
        </div>
        {language==='both' && words.some(Boolean) && <button className="ozCompactCue" aria-pressed={compact}
          onClick={()=>setCompact(v=>!v)}>{compact?'展开英文字幕':'收起英文字幕'}</button>}
        <Caption pause={stop} language={missing || (language==='both' && compact)?'zh':shown} source={source} translation={translation}
          idle={!playing && t===0 && !final} />
        {actions && (mute || unavailable || !frames) && language !== 'off' && (
          <div className="ozActionCue" aria-live="off">
            {movement && <><span>动作</span>{movement}</>}
          </div>
        )}
        <div className="ozTransport">
          <input
            aria-label="演出进度"
            type="range"
            min={0}
            max={180}
            step={0.1}
            value={t}
            aria-valuetext={timecode(t)}
            onChange={(e) => seek(+e.target.value)}
            style={{
              background: `linear-gradient(90deg,#ffcb87 ${t / 1.8}%,#ffffff45 0) center / 100% 4px no-repeat`,
            }}
          />
          <div className="ozSplit">
            <small>{timecode(t)}　/　03:00</small>
            <small>
              {idx + 1} / {lines.length} 句
            </small>
          </div>
          <div className="ozActions ozControls">
            {(!reviewed && !audioShow) ? <button className="ozPrimary" onClick={()=>seek(captions.find(c => c.at > t + .001)?.at ?? 0)}>下一拍</button> : <button className="ozPrimary" disabled={unavailable} onClick={toggle}>
              <Icon kind={playing || waiting ? 'pause' : final ? 'replay' : 'play'} />
              {playing || waiting
                ? '暂停'
                : failed
                  ? '重试'
                  : final
                    ? '再听一次'
                    : interrupted ? '从停点听' : t > 0
                      ? '继续'
                      : englishRequested ? '听原声' : '播放'}
            </button>}
            <button onClick={() => seek(t - 10)} aria-label="回退十秒">
              −10s
            </button>
            {(reviewed || !!audioShow) && <><button
              aria-label="切换播放速度"
              onClick={() => {
                const n = speed === 1 ? 1.25 : speed === 1.25 ? 0.85 : 1;
                el.current!.playbackRate = n;
                rate(n);
              }}
            >
              {speed}×
            </button>
            <button aria-label={mute ? '打开声音' : '静音'} onClick={() => muted(!mute)}>
              {mute ? '有声' : '静音'}
            </button></>}
          </div>
          {waiting && (
            <p role="status" className="ozFind">
              正在缓冲。可以暂停或看台本。
            </p>
          )}
          {interrupted && !failed && !final && (
            <section className="ozResume" aria-label="中断后继续">
              <p role="status">《会议室的灯》停在 {timecode(t)} · 第 {idx+1} 句。请先确认声音从哪里播放。</p>
              <div>
                {t > 0 && <button type="button" disabled={unavailable} onClick={() => {
                  seek(lines[idx].at);
                  void start(lines[idx].at);
                }}>从这句听</button>}
              </div>
            </section>
          )}
          {failed && !unavailable && (
            <p className="ozFind" role="alert">
              音频暂时无法播放。可重试，或打开逐句台本。
            </p>
          )}
        </div>
        {cuts && final && (
          <div className="ozEncore" aria-label="回听片段" role="group">
            {(
              [
                ['那张票', 50.4089],
                ['举了几次手', 76.846],
                ['空着的座位', 132.1589],
                ['最后一盏灯', 166.5645],
              ] as const
            ).map(([label, at]) => (
              <button
                key={label}
                disabled={unavailable}
                onClick={() => {
                  seek(at);
                  void start(at);
                }}
              >
                <Icon kind="replay" />
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="ozLinks">
          <button
            onClick={() => {
              stop();
              seek(0);
            }}
          >
            停止并回到开头
          </button>
          <button
            ref={scriptButton}
            aria-expanded={script}
            onKeyDown={(e) => {
              if (script && e.key === 'Escape') {
                e.stopPropagation();
                closeScript();
              }
            }}
            onClick={() => {
              setCursor(idx);
              read(!script);
            }}
          >
            {script ? '收起台本' : '逐句台本'}
          </button>
          {script && <button ref={editorButton} aria-haspopup="dialog" onClick={()=>{
            stop();
            setWork({...work,at:work.at??Math.max(0,captions.filter(c=>c.at<=t).length-1)});
            openEditor(true);
          }}>双稿排练</button>}
        </div>
        {rehearse && <RehearsalSheet work={work} setWork={setWork} initial={0}
          close={()=>{stop();openEditor(false);requestAnimationFrame(()=>editorButton.current?.focus())}}
          listenCut={listenRange}
          listen={n=>listenRange(captions[n].at,captions[n].end)}
          unavailable={unavailable} error={failed} busy={waiting||playing} stop={stop}/>}
        {script && (
          <div
            ref={listRef}
            className="ozScript"
            role="group"
            aria-label="台本定位，方向键选句，回车定位，Esc 收起"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeScript();
                return;
              }
              const next =
                e.key === 'ArrowDown'
                  ? cursor + 1
                  : e.key === 'ArrowUp'
                    ? cursor - 1
                    : e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? lines.length - 1
                        : undefined;
              if (next === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
              e.preventDefault();
              const to = Math.min(lines.length - 1, Math.max(0, next));
              e.currentTarget.querySelectorAll('button')[to]?.focus();
            }}
          >
            <small>↑ ↓ 选句　回车定位　Esc 收起</small>
            {lines.map((l, i) => (
              <button
                key={l.at}
                tabIndex={i === cursor ? 0 : -1}
                onFocus={() => setCursor(i)}
                aria-current={idx === i ? 'true' : undefined}
                onClick={() => {
                  setWork({...work,at:Math.max(0,captions.findIndex(c=>c.index===i))});
                  seek(l.at);
                }}
              >
                <small>{timecode(l.at)}</small>
                {l.text}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
export default function FirstShow({ exit, trial = false }: { exit?: () => void; trial?: boolean }) {
  // Private rehearsal only. No storage, tracking or exposure in the normal build.
  const [options] = useState(() => new URLSearchParams(window.location.search));
  const active = options.get('edition') !== 'original' && (trial || options.get('cut') === '1');
  const enabled = (name: string) => active && options.get(name) !== '0';
  const [lamp, setLamp] = useState<Lamp>('natural');
  const [view, setView] = useState<Status>(()=>({level:requestedLevel(options.get('view')),failed:null}));
  const [systemAllows, systemMotion] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useMotionPermission(systemMotion);
  const [channel]=useState(()=>new EventTarget());
  const [covered,cover]=useState(false);
  const [sceneKey,resetScene]=useState(0);
  const [discarding, confirmDiscard] = useState(false);
  const resume=useRef<HTMLHeadingElement>(null);
  const guard=useRef<HTMLButtonElement>(null);
  const shell=useRef<HTMLDivElement>(null);
  const lastFocus=useRef<HTMLElement|null>(null);
  const privateNow=useRef(false);
  const conceal=useCallback(()=>{
    if(privateNow.current)return;
    privateNow.current=true;
    confirmDiscard(false);
    const focus=document.activeElement;
    lastFocus.current=focus instanceof HTMLElement && shell.current?.contains(focus)?focus:null;
    // Hide the scene synchronously, including while a native sheet is in the top layer.
    if (shell.current) {
      shell.current.hidden = true;
      for (const dialog of shell.current.querySelectorAll<HTMLDialogElement>('dialog[open]')) {
        dialog.close?.();
      }
      for (const video of shell.current.querySelectorAll('video')) video.pause();
    }
    channel.dispatchEvent(new Event('stop'));
    cover(true);
  },[channel]);
  useLayoutEffect(()=>{
    if(covered) resume.current?.focus();
    else if(privateNow.current){
      privateNow.current=false;
      const target=lastFocus.current;
      (target?.isConnected && target.getClientRects().length && !target.matches(':disabled')?target:guard.current)?.focus();
      lastFocus.current=null;
    }
  },[covered]);
  const allow=systemAllows && enabled('film');
  const level=resolved(view.level,allow);
  const lastVisual = useRef<Level>('still');
  useLayoutEffect(() => {
    if (level !== 'reader') lastVisual.current = level;
  }, [level]);
  const frames=level==='film';
  const film=!covered && frames;
  const [work,setWork]=useState<Work>({drafts:{}});
  useEffect(()=>{
    if(!Object.keys(work.drafts).length||work.saved===work.drafts)return;
    const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener('beforeunload',guard);
    return ()=>window.removeEventListener('beforeunload',guard);
  },[work]);
  const [mode, choose] = useState(() =>
    options.get('rehearse')==='1'?2:
    trial && options.get('start') === 'bus' ? 1 : trial && options.get('start') === 'stage' ? 2 : 0,
  );
  const autoStill = film && enabled('autoStill');
  useEffect(() => {
    if (!autoStill || !shell.current || typeof WeakRef === 'undefined') return;
    return watchPressure(shell.current, () => {
      if (!privateNow.current) setView(old => degrade(old, 'pressure'));
    });
  }, [autoStill, mode, sceneKey]);
  const lighting = mode === 1 && enabled('rainLight') && level !== 'reader' ? { level: lamp, choose: setLamp } : undefined;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rootEl = root.current!;
    const fallback = (e: Event) => {
      if (privateNow.current || document.hidden || !(e.target instanceof HTMLVideoElement) ||
          !rootEl.querySelector('main')?.contains(e.target)) return;
      if (allow) setView(old => degrade(old, 'video'));
    };
    rootEl.addEventListener('oz-insert-unavailable',fallback);
    const hide = () => { if (document.hidden) conceal(); };
    const onLeave = () => conceal();
    const emergency = (e: KeyboardEvent) => {
      if (e.code !== 'KeyH' || !e.shiftKey || !e.altKey || e.metaKey || e.ctrlKey ||
          privateNow.current || e.repeat || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      conceal();
    };
    document.addEventListener('keydown', emergency, true);
    hide();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',onLeave);
    const keyboard = (e: KeyboardEvent) => {
      if(e.defaultPrevented || privateNow.current || rootEl.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('textarea,input:not([type=range])'))))return;
      if (e.code === 'KeyL' && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
          !e.isComposing && !e.repeat && !document.hidden && !rootEl.querySelector('.ozScript') &&
          !(e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        if ((e.target as HTMLElement | null)?.closest?.('.oz-gesture,.oz-ride-look,.ozFallback'))
          rootEl.querySelector<HTMLButtonElement>('.ozViewKey')?.focus({ preventScroll: true });
        setView(old => ({level: quickView(old.level, lastVisual.current, allow), failed: null}));
        return;
      }
      if(e.key==='Escape' && !document.fullscreenElement && !rootEl.querySelector('dialog[open]') && !rootEl.querySelector('.ozScript')){
        e.preventDefault();
        conceal();
        return;
      }
      if (
        e.key === 'f' &&
        !(e.target instanceof HTMLSelectElement) &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.repeat
      ) {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else rootEl.requestFullscreen?.().catch(() => {});
      }
      if (e.key === 'Escape' && document.fullscreenElement)
        document.exitFullscreen().catch(() => {});
    };
    document.addEventListener('keydown', keyboard);
    window.render_game_to_text = () =>
      privateNow.current ? JSON.stringify({covered:true}) : JSON.stringify({
        mode: modes[mode],
        attempt: trial ? rootEl.querySelector<HTMLElement>('[data-round]')?.dataset : undefined,
        text: rootEl.innerText,
        actions: Array.from(
          rootEl.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        ).map((b) => b.innerText),
        insert: rootEl.querySelector('video')?.dataset.reel,
        space: 'DOM · left to right, top to bottom',
      });
    return () => {
      document.removeEventListener('keydown', emergency, true);
      rootEl.removeEventListener('oz-insert-unavailable',fallback);
      window.removeEventListener('pagehide',onLeave);
      document.removeEventListener('visibilitychange',hide);
      document.removeEventListener('keydown', keyboard);
      delete window.render_game_to_text;
    };
  }, [mode, trial, conceal, allow]);
  return (
    <div className="ozFirst" ref={root}>
      {covered && <section className="ozCurtain" aria-label="暂时收起">
        <Icon kind="cover" />
        <h1 tabIndex={-1} ref={resume}>已收起</h1>
        <p>声音已停，进度留在本页。展开后由你决定何时播放。</p>
        <p className="ozCurtainHelp">按 Tab 选择操作，按回车确认。</p>
        <button className="ozPrimary" onClick={() => { if (!document.hidden) cover(false); }}>展开并继续</button>
        {discarding && <p role="alert">本页有草稿。继续将清空本页草稿，已下载的文件不受影响。</p>}
        <button onClick={()=>{
          if (Object.keys(work.drafts).length && !discarding) {
            confirmDiscard(true);
            return;
          }
          setWork({ drafts: {} });
          lastFocus.current=null;
          resetScene(n=>n+1);
          choose(0);
          cover(false);
          exit?.();
        }}>{discarding ? '确认清空草稿并离开' : '清空本场并离开'}</button>
        {discarding && <button onClick={() => confirmDiscard(false)}>取消清空</button>}
      </section>}
      <div className="ozShell" ref={shell} hidden={covered} aria-hidden={covered || undefined}>
        <header>
          <div className="ozWord">
            <Icon kind="ticket" />
            OFFICE ZOO <span>下班以后</span>
          </div>
          <nav aria-label="试演场次">
            {modes.map((name, i) => (
              <button key={name} aria-pressed={i === mode} onClick={() => choose(i)}>
                <Icon kind={['case', 'bus', 'mic'][i]} />
                {name}
              </button>
            ))}
          </nav>
          <div className="ozHeadActions">
            <ViewControl lighting={lighting} status={{...view,level}} allow={allow} scope={shell} change={v=>setView({level:v,failed:null})}/>
            <button type="button" ref={guard} className="ozCover" aria-keyshortcuts="Escape Alt+Shift+H" title="立即收起并停声 · Alt + Shift + H" onClick={conceal}>
              <Icon kind="cover"/>收起
            </button>
          </div>
        </header>
        {view.failed && <div className="ozFallback">
          <span role="status">{view.failed === 'image'
            ? '场景图暂时打不开，已切到轻读。'
            : view.failed === 'pressure' ? '画面连续丢帧，已切到静帧。'
            : '动态镜头暂时不可用，已切到静帧。'}进度已保留。</span>
          {(view.failed === 'image' || allow) && <button type="button" onClick={() => {
            shell.current?.querySelector<HTMLButtonElement>('.ozViewKey')?.focus({ preventScroll: true });
            setView(old => old.failed ? {level: retryView(old.failed, allow), failed: null} : old);
          }}>{view.failed === 'image' ? '重试场景图' : '重试动态'}</button>}
        </div>}
        <PauseChannel.Provider value={channel}>
        <main key={sceneKey} data-lamp={lighting?.level} data-view={level} onErrorCapture={e=>{
          if (e.target instanceof HTMLImageElement && e.target.isConnected) setView(old=>degrade(old,'image'));
        }} className={'ozHero ozM' + mode} data-fit={enabled('fit') || undefined}>
          {mode !== 1 && level !== 'reader' && <img
            key={mode}
            src={photos[mode]}
            alt={mode === 0 ? '简宁和同事检查蓝页' : '周屿站在红幕前，手持话筒'}
          />}
          {mode === 0 ? (
            <Mystery
              film={film}
              mix={
                !enabled('mix')
                  ? false
                  : options.get('mix') === 'balanced'
                    ? 'balanced'
                    : options.get('mix') === 'strict' || options.get('mix') === '1'
                      ? true
                      : 'topics'
              }
              seed={
                trial && /^\d{1,9}$/.test(options.get('seed') ?? '')
                  ? Number(options.get('seed'))
                  : undefined
              }
              report={enabled('report')}
            />
          ) : mode === 1 ? (
            <Bus evidenceOn={enabled('rideEvidence')} background={level !== 'reader' && <img src={photos[1]}
                alt={trial && options.get('mask') === '1' ? '雨夜的班车后排' : '周屿坐在雨夜的班车上'} />}
              mixer={enabled('rideMix')} paper={enabled('paper')} turnCue={enabled('turnCue')} gestures={enabled('gesture')} looks={enabled('look')} frames={frames} film={film} notesOn={enabled('note')} scene={enabled('scene')}
              details={enabled('receipt')} mask={trial && options.get('mask') === '1'} />
          ) : (
            <Show work={work} setWork={setWork} frames={frames} cuts={enabled('show')} film={film} hold={enabled('hold')} actions={enabled('actionCues')} />
          )}
        </main>
        </PauseChannel.Provider>
        <footer>
          <span>
            {!hasRide && !hasWitness && !audioShow && !reviewed ? '离线试读　·　AI 形象，无配音　·　' : '试演　·　AI 形象与合成语音　·　'}
            {mode === 0
              ? '单机推理，换场即重开'
              : mode === 1
                ? '成年虚构角色，换场即清空'
                : !reviewed && !audioShow ? '逐句选取，回车定位' : '离开即停播，无自动续场'}
          </span>
          {!systemAllows && <span>跟随系统减少动态效果</span>}
          {exit && <button onClick={exit}>返回节目库</button>}
        </footer>
      </div>
    </div>
  );
}
