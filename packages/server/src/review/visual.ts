type Look = 'paper' | 'film';
type Task = 'speaker' | 'portrait';
type Pick = { task: Task; correct: boolean; position: number; targetPosition: number; ms: number };
type Mark = { look: Look; picks: Pick[]; clarity: number; share: number };
const actors = ['周屿', '梁策', '许澈'];
const looks = { paper: '行政公示', film: '夜班物语' };
const reasons = ['发言标记', '人物辨认', '文字阅读', '故事氛围', '分享顾虑', '说不准'];
const ways = ['愿意', '不确定', '不愿意'];
const version = 'd7.1';
export function order(reverse: boolean): Look[] {
  return reverse ? ['film', 'paper'] : ['paper', 'film'];
}
export function choose(random = Math.random) {
  const a = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function watch(now: () => number) {
  let start: number | null = null,
    spent = 0;
  return {
    pause() {
      if (start !== null) {
        spent += Math.max(0, now() - start);
        start = null;
      }
    },
    resume() {
      if (start === null) start = now();
    },
    stop() {
      this.pause();
      return Math.round(spent);
    },
  };
}
export function vote(task: Task, list: number[], position: number, ms: number): Pick {
  if (
    [...list].sort().join(',') !== '0,1,2' ||
    !Number.isInteger(position) ||
    list[position] === undefined ||
    !Number.isSafeInteger(ms) ||
    ms < 0
  )
    throw Error('Invalid observation');
  return {
    task,
    correct: list[position] === 0,
    position: position + 1,
    targetPosition: list.indexOf(0) + 1,
    ms,
  };
}
export function result(
  marks: Mark[],
  preference: number,
  reason: number,
  previewed: boolean,
  automated: boolean,
  interrupted: boolean,
) {
  if (
    marks.length !== 2 ||
    new Set(marks.map((m) => m.look)).size !== 2 ||
    ![0, 1, 2].includes(preference) ||
    !reasons[reason]
  )
    throw Error('Incomplete');
  return {
    version,
    mode: automated ? 'automation' : previewed ? 'practice' : 'unverified',
    interrupted,
    rounds: marks.map((m) => {
      if (
        !Object.hasOwn(looks, m.look) ||
        ![1, 2, 3, 4, 5, 6, 7].includes(m.clarity) ||
        !ways[m.share] ||
        m.picks.length !== 2 ||
        m.picks[0].task !== 'speaker' ||
        m.picks[1].task !== 'portrait'
      )
        throw Error('Incomplete round');
      return {
        look: m.look,
        clarity: m.clarity,
        share: ways[m.share],
        picks: m.picks.map(({ task, correct, position, targetPosition, ms }) => ({
          task,
          correct,
          position,
          targetPosition,
          ms,
        })),
      };
    }),
    preferred: preference === 2 ? ('tie' as const) : marks[preference].look,
    reason: reasons[reason],
  };
}
function icon(type: 'ticket' | 'voice' | 'download' | 'next') {
  const lines = {
    ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v3m0 3v2m0 3v3',
    voice: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    next: 'M4 12h16m-7-7 7 7-7 7',
  };
  return (
    '<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' +
    lines[type] +
    '"/></svg>'
  );
}
function mount() {
  const main = document.querySelector('main')!;
  const src: string[] = JSON.parse(document.getElementById('portraits')!.textContent!);
  let look: Look = 'paper',
    page: Task = 'speaker',
    sequence: Look[] = order(false),
    marks: Mark[] = [],
    picks: Pick[] = [],
    list: number[] = [],
    active = false,
    seen = false,
    practice = false,
    interrupted = false;
  let rating = -1,
    share = -1,
    preference = -1,
    reason = -1,
    ready = false;
  let timer = watch(() => performance.now()),
    revision = 0;
  const images = src.map((url) => {
    const i = new Image();
    if (url) i.src = url;
    return i;
  });
  const good = (i: number) => !!images[i]?.naturalWidth;
  const all = () => src.length === 3 && [0, 1, 2].every(good);
  const mark = (n: string, id: string, css = '', state?: boolean) =>
    '<button data-act="' +
    id +
    '" class="' +
    css +
    '"' +
    (state === undefined ? '' : ' aria-pressed="' + state + '"') +
    '>' +
    n +
    '</button>';
  const next = (s: string, id: string) => mark(s + '　' + icon('next'), id, 'primary');
  function face(i: number) {
    return (
      '<div class="portrait" aria-hidden="true">' +
      (good(i) ? '<img alt="" src="' + src[i] + '">' : '<span>' + actors[i].slice(0, 1) + '</span>') +
      '</div>'
    );
  }
  function show(body: string, out = 'home', label = '返回') {
    ready = false;
    revision++;
    timer.pause();
    main.innerHTML =
      '<header><b>' +
      icon('ticket') +
      'OFFICE ZOO</b>' +
      (out ? mark(label, out) : '<small>设计试映 · 07</small>') +
      '</header>' +
      body;
    const h = main.querySelector('h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }
  function home() {
    active = false;
    marks = [];
    picks = [];
    show(
      '<section class="home"><div class="rail">18:04　/　晚班车</div><h1>末班车不等审批</h1><p>表上说末站没人下车。提议撤站的那个人，今天却上了这班车。</p><div class="rows">' +
        next('开始盲评', 'intro') +
        mark('自由看稿', 'gallery') +
        '</div></section><footer>两轮短任务 · 可随时退出<span>本地试稿，角色图为临时素材</span></footer>' +
        (seen ? '<p class="notice">已看过稿件，本页后续评审仅作练习。</p>' : ''),
      '',
    );
  }
  function missing() {
    active = false;
    marks = [];
    picks = [];
    show(
      '<section class="help"><h1>角色图没有加载完整</h1><p>本次评审未计分。可重新检查图片，或用文字替代图预览。文件有缺损时请换用完整的离线稿。</p><div class="rows">' +
        mark('重新检查', 'retry', 'primary') +
        mark('继续预览', 'gallery') +
        '</div></section>',
    );
  }
  function intro() {
    if (!all()) return missing();
    show(
      '<section class="help"><div class="rail">D7　/　两轮独立判断</div><h1>先看谁在说话，再凭头像认人</h1><p>点出正在发言的同事。准备好后，点「开始认人」，选出刚才那张脸。每题只记第一次选择，答完两轮再看结果。</p><p>两轮内容相同，顺序随机。只在本页记录用时、选择和打分。切到后台会暂停计时。退出清空本次记录，结果由你决定是否保存。</p><p>辨认需要看图，不方便时可以自由看稿。</p><div class="rows">' +
        next(seen ? '开始练习' : '开始计时', 'start') +
        mark('自由看稿', 'gallery') +
        '</div></section>',
    );
  }
  function card(style: Look, profile: boolean, mask = false) {
    const copy = profile
      ? '<div class="profile"><strong>' +
        (mask ? '他是谁？' : '周屿') +
        '</strong><p>29 岁 · 客户端工程师</p><p>他把工牌翻到背面，夹层里藏着一叠旧车票。要是撤了末站，他就赶得及去接上夜班的父亲。</p></div>'
      : '<div><div class="speaker">' +
        icon('voice') +
        '周屿　正在发言</div><blockquote>表上说，末站没人下车。那这张票呢？我昨晚在站台捡的。</blockquote></div>';
    return (
      '<section class="sheet ' +
      style +
      (mask ? ' recognition' : '') +
      '"><div class="byline">' +
      icon('ticket') +
      (profile ? '散场档案　/　01' : '改线听证　/　第 2 轮') +
      '</div><div class="scene">' +
      copy +
      '<div class="hero">' +
      (mask
        ? '<div class="stub" aria-hidden="true"><b>夜 07</b><span>园区东门　→　末站</span><i>NO. 001804</i></div>'
        : face(0)) +
      '</div></div><div class="line"><span>18:04　末班车不等审批</span><span class="stamp">AI 角色</span></div></section>'
    );
  }
  function group(labels: string[], id: string, current: number) {
    return labels.map((t, i) => mark(t, id + i, '', i === current)).join('');
  }
  function gallery() {
    seen = true;
    show(
      '<h1>同一班车，两种讲法</h1><nav><div class="rows">' +
        group(Object.values(looks), 'look', look === 'film' ? 1 : 0) +
        '</div><div class="rows">' +
        group(['发言现场', '散场档案'], 'page', page === 'portrait' ? 1 : 0) +
        '</div></nav>' +
        card(look, page === 'portrait') +
        '<footer>临时角色图 · 仅供内部评审' +
        mark('打印这张稿', 'print') +
        '</footer>' +
        (!all() ? '<p class="notice">部分角色图缺失，已关闭计时评审。</p>' : ''),
    );
  }
  function ask(t: Task) {
    if (!all()) return missing();
    seen = true;
    page = t;
    list = choose();
    const speaker = t === 'speaker';
    const buttons = list
      .map((n, i) => mark(speaker ? actors[n] : face(n) + '头像 ' + (i + 1), 'pick' + i))
      .join('');
    show(
      '<h1>' +
        (speaker ? '谁正在发言？' : '哪张脸属于刚才的发言者？') +
        '</h1>' +
        card(sequence[marks.length], !speaker, !speaker) +
        '<div class="choices">' +
        buttons +
        '</div><footer>第 ' +
        (marks.length + 1) +
        ' / 2 轮　·　' +
        (speaker ? '找发言者' : '认同事') +
        mark('无法判断，结束评审', 'quit') +
        '</footer>',
      'quit',
      '退出评审',
    );
    const r = revision;
    const buttonsToEnable = main.querySelectorAll<HTMLButtonElement>('.choices button');
    buttonsToEnable.forEach((b) => (b.disabled = true));
    timer = watch(() => performance.now());
    requestAnimationFrame(() => {
      if (revision === r) {
        buttonsToEnable.forEach((b) => (b.disabled = false));
        ready = true;
        if (!document.hidden) timer.resume();
      }
    });
  }
  function scale() {
    rating = share = -1;
    show(
      '<h1>第 ' +
        (marks.length + 1) +
        ' 轮，读起来怎么样？</h1>' +
        card(sequence[marks.length], true) +
        '<fieldset><legend>阅读清晰度　1 很费力 · 7 很轻松</legend><div class="rating">' +
        group(['1', '2', '3', '4', '5', '6', '7'], 'rate', -1) +
        '</div></fieldset><fieldset><legend>你愿意分享这张档案吗？</legend><div class="rows">' +
        group(ways, 'share', -1) +
        '</div></fieldset><p class="notice" role="status"></p>' +
        next(marks.length ? '比较两轮' : '准备下一轮', 'save'),
      'quit',
      '退出评审',
    );
  }
  function compare() {
    preference = reason = -1;
    show(
      '<h1>你更喜欢哪一轮？</h1><p>按刚才看到的顺序回顾两张稿。</p>' +
        marks.map((m, i) => '<h2>第 ' + (i + 1) + ' 轮</h2>' + card(m.look, false) + '<br>').join('') +
        '<fieldset><legend>视觉偏好</legend><div class="rows">' +
        group(['第一轮', '第二轮', '没有偏好'], 'prefer', -1) +
        '</div></fieldset><fieldset><legend>对你影响最大的是</legend><div class="rows">' +
        group(reasons, 'why', -1) +
        '</div></fieldset><p class="notice" role="status"></p>' +
        next('查看结果', 'finish'),
      'quit',
      '退出评审',
    );
  }
  function notice(s: string) {
    main.querySelector('[role=status]')!.textContent = s;
  }
  function summary() {
    const data = result(marks, preference, reason, practice, navigator.webdriver, interrupted);
    active = false;
    show(
      '<h1>这次的选择</h1><p>偏好　' +
        (data.preferred === 'tie' ? '没有偏好' : looks[data.preferred]) +
        '　·　' +
        data.reason +
        '</p>' +
        data.rounds
          .map(
            (m) =>
              '<h2>' +
              looks[m.look] +
              '</h2><p>' +
              m.picks
                .map(
                  (p) =>
                    (p.task === 'speaker' ? '找发言者' : '认同事') +
                    '　' +
                    (p.correct ? '正确' : '误选') +
                    '　' +
                    (p.ms / 1000).toFixed(2) +
                    ' 秒',
                )
                .join('<br>') +
              '<br>清晰度 ' +
              m.clarity +
              ' / 7　·　' +
              m.share +
              '分享</p>',
          )
          .join('') +
        '<p>' +
        (data.mode === 'automation' ? '自动检查' : practice ? '预览后练习' : '未核验样本') +
        (interrupted ? ' · 中途切至后台' : '') +
        '。第二轮可能受熟悉度影响。结果仅保留在本页，返回后清空。</p><div class="rows">' +
        mark(icon('download') + ' 保存匿名结果', 'export', 'primary') +
        '</div><p class="notice" role="status"></p><details><summary>查看可复制的记录</summary><pre></pre></details>',
      'home',
      '清空并返回',
    );
    main.querySelector('pre')!.textContent = JSON.stringify(data, null, 2);
  }
  function download() {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([main.querySelector('pre')!.textContent!], { type: 'application/json' }),
      );
      a.download = 'office-zoo-d7.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      notice('已请求保存。若浏览器拦截，可展开下方记录手动复制。');
    } catch {
      main.querySelector('details')!.open = true;
      notice('保存不可用，请复制下方记录。');
    }
  }
  async function load(retry = false) {
    show('<h1>正在检查本地角色图…</h1>', '', '');
    images.forEach((img, i) => {
      if (!good(i) && src[i]) img.src = src[i];
    });
    await Promise.allSettled(images.map((i) => i.decode()));
    if (retry) return intro();
    home();
  }
  document.addEventListener('visibilitychange', () => {
    if (!active) return;
    if (document.hidden) interrupted = true;
    if (!ready) return;
    if (document.hidden) {
      timer.pause();
    } else timer.resume();
  });
  document.addEventListener('keydown', (e) => {
    if (active && e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    if (e.key === 'Escape' && active) home();
  });
  main.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest('button');
    if (!btn?.dataset.act || !main.contains(btn)) return;
    const id = btn.dataset.act;
    const n = Number(id.slice(-1));
    switch (id.replace(/\d+$/, '')) {
      case 'home':
        return home();
      case 'intro':
        return intro();
      case 'retry':
        return void load(true);
      case 'gallery':
        return gallery();
      case 'print':
        return window.print();
      case 'quit':
        return home();
      case 'look':
        look = n ? 'film' : 'paper';
        gallery();
        break;
      case 'page':
        page = n ? 'portrait' : 'speaker';
        gallery();
        break;
      case 'start':
        practice = seen;
        active = true;
        interrupted = false;
        sequence = order(Math.random() < 0.5);
        marks = [];
        picks = [];
        return ask('speaker');
      case 'pick':
        if (!ready || !active || document.hidden) return;
        picks.push(vote(page, list, n, timer.stop()));
        if (page === 'portrait') return scale();
        return show(
          '<section class="help"><h1>刚才说话的人，你还认得吗？</h1><p>下一题从三张头像里选一张。出现头像后才开始计时。</p>' +
            next('开始认人', 'recognize') +
            '</section>',
          'quit',
          '退出评审',
        );
      case 'recognize':
        return ask('portrait');
      case 'rate':
        rating = n;
        break;
      case 'share':
        share = n;
        break;
      case 'prefer':
        preference = n;
        break;
      case 'why':
        reason = n;
        break;
      case 'save':
        if (rating < 0 || share < 0) return notice('请先选清晰度和分享意愿。');
        marks.push({ look: sequence[marks.length], picks, clarity: rating + 1, share });
        picks = [];
        if (marks.length === 2) return compare();
        return show(
          '<section class="help"><h1>接下来是第二轮</h1><p>故事和人物相同，请按这次的画面选择。</p>' +
            next('开始第二轮', 'again') +
            '</section>',
          'quit',
          '退出评审',
        );
      case 'again':
        return ask('speaker');
      case 'finish':
        if (preference < 0 || reason < 0) return notice('请选择偏好和一个原因。');
        return summary();
      case 'export':
        return download();
      default:
        return;
    }
    const current = main.querySelector<HTMLButtonElement>('[data-act="' + id + '"]')!;
    current
      .parentElement!.querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === current)));
    current.focus({ preventScroll: true });
    if (main.querySelector('[role=status]')) notice('');
  });
  void load();
}
if (typeof document !== 'undefined' && document.getElementById('portraits')) mount();
