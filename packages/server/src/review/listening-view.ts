import {
  readWav,
  stripped,
  pair,
  maxBytes,
  sequence,
  fresh,
  measured,
  record,
  mergeRanges,
  type Clip,
  type Pass,
  type Span,
} from './listening';
const root = document.querySelector('main')!;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const press = (id: string, fn: () => void) => {
  $(id).onclick = fn;
};
const icons = {
  file: 'M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 002 2h12a2 2 0 002-2v-5',
  ok: 'M4 12l5 5L20 6',
  play: 'M7 4l12 8-12 8z',
  pause: 'M8 5v14m8-14v14',
  next: 'M4 12h16m-6-6 6 6-6 6',
  mark: 'M6 21V4l12-1v11L6 15',
};
const icon = (key: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const clock = (time: number) =>
  [Math.floor(time / 60), Math.floor(time % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const automated = navigator.webdriver;
const names = ['第一场', '第二场'];
let slot = 1,
  order: Clip[] = [],
  duration = 0,
  passes: Pass[] = [],
  urls: Partial<Record<Clip, string>> = {};
let active: HTMLAudioElement | undefined,
  epoch = 0,
  ticket = 0;
const notice = (text: string, bad = false) => {
  const el = $('notice');
  el.className = bad ? 'bad' : '';
  el.textContent = text;
};
function screen(stage: string, title: string, body: string, focus = true) {
  root.classList.remove('playing');
  root.innerHTML = `<div class="eyebrow">${stage}</div><h1 tabindex="-1">${title}</h1>${body}`;
  if (focus) {
    window.scrollTo(0, 0);
    root.querySelector('h1')!.focus();
  }
}
const feedback = '<div id="notice" role="status" aria-live="polite"></div>';
function dispose() {
  const old = active;
  active = undefined;
  ticket++;
  if (old) {
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }
}
function clearUrls() {
  dispose();
  for (const url of Object.values(urls)) URL.revokeObjectURL(url);
  urls = {};
}
function setup(focus = true) {
  epoch++;
  clearUrls();
  passes = [];
  order = [];
  duration = 0;
  const upload = (id: Clip, title: string) =>
    `<label class="slot"><input type="file" accept="audio/wav,.wav" id="${id}" aria-label="选择${title}"><i>${icon('file')}</i>${title}<span>选择 WAV</span></label>`;
  screen(
    '主持人准备',
    '听两场，留一个选择',
    `
 <p>请准备同一声线的两份等长录音。每份 171–189 秒，16 位 PCM WAV，不超过 <span style="white-space:nowrap">40 MiB</span>。</p>
 <div class="pair">${upload('set', '新整场')}${upload('mix', '旧拼盘')}</div>
 <div class="row"><label for="slot">分配场次<select id="slot">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}">${String(i + 1).padStart(2, '0')}</option>`).join('')}</select></label><span class="soft">轮换先后顺序</span></div>
 <label class="confirm"><input type="checkbox" id="ready">${automated ? '自动化测试，仅用合成信号走查流程。' : '我已确认两份录音获准使用、声线相同，且成年听众同意参与。'}</label>
 ${feedback}<div class="actions"><button id="begin" class="primary">进入盲听 ${icon('next')}</button></div>`,
    focus,
  );
  for (const id of ['set', 'mix']) {
    const input = $<HTMLInputElement>(id);
    input.onchange = () => {
      const label = input.parentElement!,
        has = !!input.files?.length;
      label.toggleAttribute('data-ready', has);
      label.querySelector('i')!.innerHTML = icon(has ? 'ok' : 'file');
      label.querySelector('span')!.textContent = has ? '已选 · 更换' : '选择 WAV';
      notice('');
    };
  }
  press('begin', prepare);
}
async function prepare() {
  const files = ['set', 'mix'].map((id) => $<HTMLInputElement>(id).files?.[0]);
  if (files.some((f) => !f)) return notice('请分别选择两份录音。', true);
  if (!$<HTMLInputElement>('ready').checked) return notice('请先勾选确认项。', true);
  if (files.some((f) => f!.size > maxBytes)) return notice('单个文件不能超过 40 MiB。', true);
  const guard = ++epoch;
  slot = Number($<HTMLSelectElement>('slot').value);
  order = sequence(slot);
  root.querySelectorAll('input,button,select').forEach((e) => e.setAttribute('disabled', ''));
  notice('正在本机检查音轨…');
  try {
    const [a, b] = await Promise.all(
      files.map(async (f) =>
        readWav(
          await f!.arrayBuffer().catch(() => {
            throw Error('文件读取失败，请重新选择。');
          }),
        ),
      ),
    );
    if (guard !== epoch) return;
    duration = pair(a, b);
    urls.set = URL.createObjectURL(stripped(a));
    urls.mix = URL.createObjectURL(stripped(b));
    startTake();
  } catch (error) {
    if (guard !== epoch) return;
    clearUrls();
    root.querySelectorAll('input,button,select').forEach((e) => e.removeAttribute('disabled'));
    notice(
      error instanceof Error && error.constructor === Error
        ? error.message
        : '本机无法读取音频，请换浏览器重试。',
      true,
    );
    $('begin').focus();
  }
}
const endButton =
  '<div class="end"><button id="stop" class="quiet" aria-keyshortcuts="Escape">提前结束</button></div>';
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.repeat && !e.isComposing && document.getElementById('stop')) {
    e.preventDefault();
    $('stop').click();
  }
});
function startTake() {
  const pass = fresh();
  passes.push(pass);
  const index = passes.length - 1;
  screen(
    `盲听　${index + 1} / 2`,
    names[index],
    `
 <p>想关掉时，点一下「记下这一秒」。如果一直想听，就让它播完。</p>
 <div id="deck">
 <div class="row"><time id="time">00:00</time><span id="state" role="status">等你开始</span></div>
 <div class="track" aria-hidden="true"><i id="fill" style="width:0%"></i></div>
 <div class="row soft"><span id="marker">还没标记</span><span>共 ${clock(duration)}</span></div>
 </div>
 <div class="actions"><button id="play" class="primary">${icon('play')}开始播放</button>
 <button id="flag">${icon('mark')}记下这一秒</button></div>${feedback}${endButton}`,
  );
  const clip = urls[order[index]]!;
  root.classList.add('playing');
  let resume = 0,
    needsReload = false,
    starting = false,
    lastPosition = 0;
  function collect(audio: HTMLAudioElement) {
    const ranges: Span[] = [];
    const played = audio.played;
    for (let i = 0; i < played.length; i++) ranges.push([played.start(i), played.end(i)]);
    pass.spans = mergeRanges([...pass.spans, ...ranges], duration);
  }
  function paint(time: number) {
    $('time').textContent = clock(time);
    $('fill').style.width = String(Math.min(100, (100 * time) / duration)) + '%';
  }
  function control(state: string, button: string, playing = false) {
    $('state').textContent = state;
    $('play').innerHTML = icon(playing ? 'pause' : 'play') + button;
  }
  function pause(hidden = false) {
    if (!active || (!starting && active.paused)) return;
    ticket++;
    starting = false;
    active.pause();
    collect(active);
    if (hidden) pass.hiddenCount++;
    else pass.pauseCount++;
    control(hidden ? '离开页面，已暂停' : '已暂停', '继续播放');
  }
  function load() {
    dispose();
    const audio = new Audio();
    active = audio;
    needsReload = false;
    audio.hidden = true;
    audio.preload = 'metadata';
    audio.disableRemotePlayback = true;
    document.body.append(audio);
    const fail = () => {
      if (active !== audio || needsReload) return;
      ticket++;
      starting = false;
      collect(audio);
      resume = audio.currentTime || lastPosition;
      needsReload = true;
      pass.errors++;
      audio.pause();
      control('播放中断', '重新加载');
      notice('无法继续解码。重试会保留已有标记，也可以提前结束。', true);
    };
    audio.onerror = fail;
    audio.onwaiting = () => {
      if (active === audio && !audio.paused && !needsReload) $('state').textContent = '缓冲中';
    };
    audio.onplaying = () => {
      if (active !== audio || audio.paused || needsReload) return;
      if (document.hidden) {
        pause(true);
        return;
      }
      starting = false;
      notice('');
      control('播放中', '暂停', true);
    };
    audio.onpause = () => {
      if (
        active !== audio ||
        !audio.paused ||
        audio.ended ||
        needsReload ||
        !['播放中', '缓冲中'].includes($('state').textContent!)
      )
        return;
      collect(audio);
      control('已暂停', '继续播放');
    };
    audio.ontimeupdate = () => {
      if (active === audio && !needsReload) {
        lastPosition = audio.currentTime;
        paint(lastPosition);
      }
    };
    audio.onended = () => {
      if (active !== audio || needsReload) return;
      ticket++;
      starting = false;
      collect(audio);
      pass.ended = true;
      if (!measured(pass.spans, duration, true).coverage90) {
        needsReload = true;
        audio.pause();
        lastPosition = audio.currentTime;
        resume = 0;
        control('播放不完整', '从头补听');
        notice('有效播放不足九成或缺少结尾。可补听或提前结束。', true);
        return;
      }
      dispose();
      recall();
    };
    audio.src = clip;
    if (resume) audio.currentTime = resume;
    return audio;
  }
  function recap() {
    const mark = pass.mark;
    return mark === null ? '未标记想停的时刻' : `想停的时刻　${clock(mark / 1000)}`;
  }
  function recall() {
    document.onvisibilitychange = null;
    const choice = (id: string, text: string) => `<button id="${id}">${text}${icon('next')}</button>`;
    screen(
      `${names[index]} · ${recap()}`,
      '你记住了什么？',
      `
  <p>凭第一印象说给主持人听。这里不录音，也不保存你的原话。</p>
  <div class="stack">${choice('said', '已经说了')}${choice('none', '暂时没想起来')}${choice('skip', '跳过这题')}</div>${endButton}`,
    );
    for (const key of ['said', 'none', 'skip'] as const)
      press(key, () => {
        pass.recall = key;
        if (index === 0) startTake();
        else choose();
      });
    press('stop', () => finish(null));
  }
  load();
  press('play', async () => {
    if (starting || !active?.paused) {
      pause();
      return;
    }
    const audio = needsReload ? load() : active;
    const id = ++ticket;
    starting = true;
    control('加载中', '暂停', true);
    notice('');
    try {
      await audio.play();
      if (id === ticket) starting = false;
    } catch {
      if (id !== ticket) return;
      starting = false;
      pass.errors++;
      control('未能开始', '重试播放');
      notice('请检查设备的媒体播放权限，再点一次播放。', true);
    }
  });
  press('flag', () => {
    if (pass.mark !== null) {
      pass.mark = null;
      $('flag').innerHTML = icon('mark') + '记下这一秒';
      $('marker').textContent = '还没标记';
      notice('已撤销标记。');
    } else if (active && active.currentTime > 0 && !needsReload) {
      pass.mark = Math.round(active.currentTime * 1000);
      $('flag').innerHTML = icon('ok') + '撤销标记';
      $('marker').textContent = recap();
      notice('已记下这一秒。');
    } else notice('播放后可以标记。');
  });
  press('stop', () => {
    if (!active) return;
    pause();
    collect(active);
    pass.stoppedAt = Math.round((needsReload ? resume || lastPosition : active.currentTime) * 1000);
    finish(null);
  });
  document.onvisibilitychange = () => {
    if (document.hidden) pause(true);
  };
}
function choose() {
  screen(
    '两场都听完了',
    '更愿意接着听哪场？',
    `
 <p>只选一次。也可以不作选择，直接结束。</p><div class="stack">
 <button id="first">第一场 ${icon('next')}</button><button id="second">第二场 ${icon('next')}</button>
 <button id="tie">两场都一样 ${icon('next')}</button></div>${endButton}`,
  );
  press('first', () => finish(0));
  press('second', () => finish(1));
  press('tie', () => finish(2));
  press('stop', () => finish(null));
}
function finish(vote: 0 | 1 | 2 | null) {
  document.onvisibilitychange = null;
  clearUrls();
  const report = JSON.stringify(record(slot, duration, passes, vote, automated), null, 2);
  screen(
    '交还主持人 · ' + (automated ? '自动化样本' : '待人工复核'),
    vote === null ? '本次已结束，未计偏好' : '谢谢你听完两场',
    `
 <p>录音已从播放器移除。仅导出本次选择和播放记录，不含文件名或录音。请在清空前保存。</p>
 <div class="actions"><button id="save" class="primary">保存记录</button><button id="reset">清空并返回</button></div>
 ${feedback}<details><summary>手动复制记录</summary><pre id="report"></pre></details>`,
  );
  $('report').textContent = report;
  press('save', () => {
    try {
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([report], { type: 'application/json' }));
      link.href = url;
      link.download = `e1-${slot}.json`;
      try {
        link.click();
        notice('已请求下载。若没有保存，请展开下方记录并复制。');
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
    } catch {
      notice('无法下载，请展开下方记录并复制。', true);
    }
  });
  press('reset', () => setup());
}
window.addEventListener('pagehide', () => {
  document.onvisibilitychange = null;
  setup(false);
});
setup(false);
