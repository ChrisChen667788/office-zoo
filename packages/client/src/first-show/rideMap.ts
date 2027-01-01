import { takes } from './takes';
import { story, type Scene, boarding, rideNext, rideLine } from './story';
import { auditRide, repairRide, type Report, type Script } from './rideAudit';

declare const TAKES: number[];
const assets = new Set<number>(TAKES.length ? TAKES : Object.keys(takes).map(Number));
const el = (id: string) => document.getElementById(id)!;
const selection = el('example') as HTMLSelectElement;
const files = el('file') as HTMLInputElement;
const write = (id: string, value: string) => {
  el(id).textContent = value;
};
const valid = (s: unknown) => typeof s === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(s);
const label = (s: unknown) => typeof s === 'string' && s.length <= 1024;
const parse = (s: string): Script => {
  const book = JSON.parse(s);
  if (!book || Array.isArray(book) || typeof book !== 'object' || Object.keys(book).length > 128)
    throw Error();
  const clean: Script = Object.create(null);
  for (const [id, record] of Object.entries(book) as [string, Scene][]) {
    if (
      !valid(id) ||
      !record ||
      Object.keys(record).sort().join() !== 'beat,choices,direction,line,name' ||
      ![record.name, record.beat, record.direction].every(label) ||
      !Number.isInteger(record.line) ||
      record.line < 0 ||
      record.line > 9999 ||
      !Array.isArray(record.choices) ||
      record.choices.length > 16 ||
      !record.choices.every((c) => Array.isArray(c) && c.length === 2 && label(c[0]) && valid(c[1]))
    )
      throw Error();
    clean[id] = record;
  }
  return clean;
};
const undo = el('undo') as HTMLButtonElement,
  download = el('download') as HTMLButtonElement;
const snapshots: Script[] = [];
let refs: ReturnType<typeof auditRide>['uses'] = [];
let edited = false;
function discard() {
  return !edited || window.confirm('离开会丢失本页的修改。仍要切换稿件吗？');
}
let current = 'story';
let book = story,
  trail = ['seat'],
  pick = 0,
  warnings: Report[] = [],
  active = -1,
  seq = 0,
  source = '';
function tag(name: string, text: string) {
  const n = document.createElement(name);
  n.textContent = text;
  return n;
}
function control(text: string, fn: () => void) {
  const b = tag('button', text);
  b.onclick = fn;
  return b;
}
function focusScene() {
  el('scene').focus();
}
function show() {
  const rail = el('rail'),
    dest = el('dest');
  rail.replaceChildren();
  dest.replaceChildren();
  trail.forEach((id, i) => {
    const entry = tag('li', ''),
      sc = Object.hasOwn(book, id) ? book[id] : null;
    const b = control(i + 1 + '　' + (sc?.name || id), () => {
      pick = i;
      show();
      focusScene();
    });
    if (i === pick) b.setAttribute('aria-current', 'step');
    b.append(tag('small', sc?.beat || '缺少场次'));
    entry.append(b);
    if (i + 1 < trail.length)
      entry.append(
        tag('p', '↓　' + (sc?.choices.find(([, to]) => to === trail[i + 1])?.[0] || '未找到选择')),
      );
    rail.append(entry);
  });
  write('route', String(pick + 1) + ' / ' + trail.length);
  const id = trail[pick],
    sc = Object.hasOwn(book, id) ? book[id] : null;
  const state = trail.slice(0, pick + 1).reduce((s, to) => rideNext(s, to), boarding);
  const voice = sc && id !== 'quiet' ? '　·　语音 ' + rideLine(id, state, sc.line) : '';
  renderEditor(id, sc);
  write('source', id + voice);
  write('name', sc?.name || '找不到该场次');
  write('direction', sc?.direction || '请核对上一处选择的目标。');
  write('fix', warnings[active]?.at === id ? warnings[active].needs : '');
  write(
    'where',
    sc?.choices.length
      ? '接下来怎么选？'
      : sc && ['signed', 'quiet', 'keep', 'wait'].includes(id)
        ? '到站了。'
        : '路线中断',
  );
  if (sc)
    for (const [word, to] of sc.choices) {
      const b = control(word + '　→　' + (Object.hasOwn(book, to) ? book[to].name : to), () => {
        if (pick >= 127) {
          write('fix', '单次预览最多 128 站。可退回前一站或从头走。');
          return;
        }
        trail = [...trail.slice(0, pick + 1), to];
        pick++;
        active = warnings.findIndex((t) => t.path.join('/') === trail.join('/'));
        refresh();
        show();
        focusScene();
      });
      dest.append(b);
    }
  (el('back') as HTMLButtonElement).disabled = pick === 0;
}
function refresh() {
  const box = el('issues');
  box.replaceChildren();
  el('issueTitle').hidden = warnings.length === 0;
  warnings.forEach((issue, i) => {
    const b = control(issue.at + '　·　' + issue.needs, () => {
      active = i;
      trail = [...issue.path];
      pick = trail.length - 1;
      refresh();
      show();
      focusScene();
    });
    b.setAttribute('aria-pressed', String(i === active));
    box.append(b);
  });
}
function use(draft: Script, name: string, editing = false) {
  const r = auditRide(draft, assets);
  if (!editing) {
    snapshots.length = 0;
    edited = false;
  }
  refs = r.uses;
  book = draft;
  warnings = r.issues;
  source = name;
  undo.disabled = !snapshots.length;
  download.disabled = !edited || !r.ok;
  write(
    'revision',
    !edited
      ? '只在副本中修改。原文件会保留。'
      : r.ok
        ? '所有路线已通过检查，可以下载。'
        : '副本已更新。修复剩余问题后才能下载。',
  );
  active = warnings.length ? 0 : -1;
  trail = active < 0 ? ['seat'] : [...warnings[0].path];
  pick = trail.length - 1;
  el('status').className = r.ok ? '' : 'bad';
  write(
    'status',
    name +
      '　·　' +
      r.scenes +
      ' 场，' +
      r.states +
      ' 种状态，' +
      r.endings.length +
      ' 个可达结局　·　' +
      (TAKES.length ? '' : '仅核对台词编号，未验音频 · ') + (r.ok ? '检查通过' : warnings.length + ' 处待检查'),
  );
  refresh();
  show();
}
function reset() {
  current = 'story';
  seq++;
  selection.querySelector('[value=local]')?.remove();
  selection.value = 'story';
  use(story, '原稿');
}
selection.onchange = () => {
  if (!discard()) {
    selection.value = current;
    return;
  }
  current = selection.value;
  seq++;
  const d = structuredClone(story);
  if (selection.value === 'ticket') d.list.choices.push(['直接开始数人', 'count']);
  else if (selection.value === 'zero') d.blank.direction = '上车 0 人';
  else if (selection.value === 'loop') d.bag.choices = [['再问一遍', 'bag']];
  else if (selection.value === 'ending') delete d.wait;
  else return reset();
  selection.querySelector('[value=local]')?.remove();
  use(d, '故障样稿');
};
el('home').onclick = () => {
  trail = ['seat'];
  pick = 0;
  active = -1;
  refresh();
  show();
  focusScene();
};
el('back').onclick = () => {
  if (pick) {
    trail = trail.slice(0, pick);
    pick--;
    active = -1;
    refresh();
    show();
    focusScene();
  }
};
el('jump').onclick = () => {
  const step = el('rail').querySelector<HTMLButtonElement>('[aria-current=step]');
  step?.focus({ preventScroll: true });
  step?.scrollIntoView({ block: 'center' });
};
el('reset').onclick = () => {
  if (discard()) reset();
};
el('upload').onclick = () => files.click();
files.onchange = async () => {
  const file = files.files?.[0];
  files.value = '';
  if (!file) return;
  const local = ++seq;
  try {
    if (file.size > 256 * 1024) throw Error();
    const data = parse(await file.text());
    if (local !== seq) return;
    if (!discard()) return;
    current = 'local';
    use(data, '本地副本');
    if (!selection.querySelector('[value=local]')) selection.add(new Option('本地副本', 'local'));
    selection.value = 'local';
  } catch {
    if (local === seq) {
      el('status').className = 'bad';
      write('status', '无法打开。请核对模板及 256 KB 大小限制。仍在查看' + source + '。');
    }
  }
};
function save(draft: Script, name: string) {
  try {
    const a = document.createElement('a'),
      url = URL.createObjectURL(new Blob([JSON.stringify(draft)], { type: 'application/json' }));
    a.href = url;
    a.download = name;
    document.body.append(a);
    try {
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  } catch {
    write('status', '模板未下载。请核对浏览器设置并重试。');
  }
}
el('save').onclick = () => save(story, 'last-shuttle.json');
download.onclick = () => {
  if (!edited || !auditRide(book, assets).ok) return;
  save(book, 'last-shuttle-revised.json');
  write('revision', '已请求下载，请确认文件。仍可撤销修改。');
};
function apply(change: Parameters<typeof repairRide>[1]) {
  const draft = repairRide(book, change);
  if (JSON.stringify(draft) === JSON.stringify(book)) {
    write('revision', '场次与当前内容相同。');
    return;
  }
  if (
    new TextEncoder().encode(JSON.stringify(draft)).length > 256 * 1024 ||
    Object.keys(draft).length > 128
  ) {
    write('revision', '修改后超出 128 场或 256 KB 限制，未改动。');
    return;
  }
  seq++;
  snapshots.push(book);
  if (snapshots.length > 30) snapshots.shift();
  edited = true;
  use(draft, source, true);
  focusScene();
}
undo.onclick = () => {
  const last = snapshots.pop();
  if (last) {
    seq++;
    edited = true;
    use(last, source, true);
    focusScene();
  }
};
function renderEditor(id: string, node: Scene | null) {
  const box = el('editor'),
    list = el('uses');
  box.replaceChildren();
  list.replaceChildren();
  const problem = warnings[active];
  if (problem && problem.path.length > 1 && pick === trail.length - 1) {
    const from = problem.path.at(-2)!;
    box.append(
      control('检查上一步 · ' + (book[from]?.name || from), () => {
        pick--;
        show();
        focusScene();
      }),
    );
  }
  if (Object.hasOwn(story, id) && JSON.stringify(story[id]) !== JSON.stringify(node))
    box.append(control('从原稿还原本场', () => apply({ type: 'restore', scene: id })));
  if (!node) {
    list.append(tag('p', '此处缺少场次。'));
    return;
  }
  const own = new Set(refs.filter((r) => r.page === id).map((r) => r.take));
  if (!own.size) list.append(tag('p', '没有可达的台词录音。'));
  for (const ref of refs.filter((r) => own.has(r.take))) {
    list.append(
      control('语音 ' + ref.take + ' · ' + ref.path.map((i) => book[i].name).join(' → '), () => {
        active = -1;
        trail = [...ref.path];
        pick = trail.length - 1;
        refresh();
        show();
        focusScene();
      }),
    );
  }
  if (!node.choices.length) return;
  const details = document.createElement('details');
  const title = tag('summary', '编辑本站的 ' + node.choices.length + ' 条去向');
  details.append(title);
  details.open = !!problem && pick === trail.length - 2;
  node.choices.forEach(([word, to], index) => {
    const label = tag('label', word || '未命名选项 ' + (index + 1));
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', '去向 ' + (index + 1) + ' ' + word);
    if (!Object.hasOwn(book, to)) sel.add(new Option('缺失 · ' + to, to));
    for (const dest of Object.keys(book))
      if (dest !== 'exit') sel.add(new Option(book[dest].name + ' · ' + dest, dest));
    sel.value = to;
    label.append(sel);
    const row = tag('div', '');
    row.className = 'row';
    const update = (dest: string | null) => apply({ type: 'edge', scene: id, index, to: dest });
    const change = control('更改去向', () => update(sel.value)) as HTMLButtonElement;
    change.disabled = true;
    sel.onchange = () => {
      change.disabled = sel.value === to;
    };
    const remove = control('移除选项', () => update(null));
    [change, remove].forEach((b) =>
      b.setAttribute('aria-label', b.textContent + ' ' + (index + 1) + ' ' + word),
    );
    row.append(change, remove);
    details.append(label, row);
  });
  box.append(details);
}
reset();
