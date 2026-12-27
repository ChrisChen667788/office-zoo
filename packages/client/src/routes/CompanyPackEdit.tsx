import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cover, Desk, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import Glyph from '../components/ui/Glyph';
import Sheet from '../components/ui/Sheet';
import { getUserId } from '../utils/userId';
import {
  AVATAR_CHOICES,
  ROLE_HINTS,
  PERSONALITY_HINTS,
  MAX_NPCS,
  MIN_NPCS,
  blankRow,
  cleanRows,
  unpack,
  rosterIssues,
  type NpcRow,
  type Pack,
} from '../utils/pack';
import './pack.css';

export default function CompanyPackEdit() {
  const { packId } = useParams();
  const navigate = useNavigate();
  const loaded = useDeskData(packId ? '/api/company-pack/' + encodeURIComponent(packId) : null, unpack);
  if (packId && !loaded.value)
    return (
      <Desk tone="team" back="回大厅" to="/">
        <Cover label="经典局" title="编辑主题包" />
        <LoadState {...loaded} label="这份主题包" />
        {loaded.failed && <p className="desk-detail">请检查分享链接和网络。原名单没有被改动。</p>}
      </Desk>
    );
  if (packId && loaded.value?.ownerUserId !== getUserId())
    return (
      <Desk tone="team" back="回大厅" to="/">
        <Cover label="经典局" title="这份名单只能查看" />
        <div className="desk-empty">
          <p>当前浏览器没有编辑权限。可以在分享页另存一份副本，再改成自己的阵容。</p>
          <button
            className="desk-btn"
            data-primary
            onClick={() => navigate('/company-pack/view/' + encodeURIComponent(packId))}
          >
            查看名单
            <Glyph name="next" />
          </button>
        </div>
      </Desk>
    );
  return <PackEditor key={packId || 'new'} pack={packId ? loaded.value : undefined} />;
}

function PackEditor({ pack }: { pack?: Pack }) {
  const navigate = useNavigate();
  const [name, setName] = useState(pack?.name || '');
  const [rows, setRows] = useState<NpcRow[]>(() => pack?.npcs || Array.from({ length: MIN_NPCS }, blankRow));
  const [dirty, mark] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, lock] = useState(false);
  const [error, fail] = useState('');
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const [undo, setUndo] = useState<{ row: NpcRow; index: number } | null>(null);
  const [modal, setModal] = useState<'delete' | 'leave' | null>(null);
  const heading = useRef<HTMLInputElement>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const issues = rosterIssues(rows);
  const valid = rows.length - issues.filter(Boolean).length;
  const share = location.origin + '/company-pack/view/' + pack?.packId;
  function edit() {
    mark(true);
    fail('');
    setCopied(false);
  }
  function focus(index: number) {
    requestAnimationFrame(() => inputs.current[index]?.focus());
  }
  function leave() {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  }
  function update(i: number, patch: Partial<NpcRow>) {
    edit();
    setRows((prev) => prev.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  }
  function remove(index: number) {
    edit();
    setUndo({ row: rows[index], index });
    setRows(rows.filter((_, i) => i !== index));
    focus(Math.min(index, rows.length - 2));
  }
  async function write(deleting = false) {
    if (busy) return;
    if (!deleting) {
      setTried(true);
      if (!name.trim()) {
        heading.current?.focus();
        return;
      }
      if (valid !== rows.length) {
        focus(issues.findIndex(Boolean));
        return;
      }
    }
    lock(true);
    fail('');
    setModal(null);
    try {
      const r = await fetch('/api/company-pack' + (deleting ? '/' + pack!.packId : ''), {
        method: deleting ? 'DELETE' : 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json', 'X-User-Id': getUserId() },
        body: deleting
          ? undefined
          : JSON.stringify({ packId: pack?.packId, name: name.trim(), npcs: cleanRows(rows) }),
      });
      if (deleting && (r.ok || r.status === 404)) {
        navigate('/', { replace: true });
        return;
      }
      if (!r.ok) {
        fail(
          r.status === 403
            ? '没有修改权限，请使用创建时的浏览器。'
            : r.status === 404
              ? '这份主题包已不存在。'
              : r.status === 429
                ? '最多可保存 5 份主题包，请先整理已有名单。'
                : deleting
                  ? '删除未确认，请重新查看名单。'
                  : '保存未确认，输入仍在。请先查看大厅名单，再决定是否重试。',
        );
        return;
      }
      const saved = unpack(await r.json());
      navigate('/?pack=' + saved.packId, { replace: true });
    } catch {
      fail('暂未收到操作结果，输入仍在。请先检查大厅名单。');
    } finally {
      lock(false);
    }
  }
  return (
    <Desk
      tone="team"
      back="返回"
      to={() => {
        if (!busy) dirty ? setModal('leave') : leave();
      }}
    >
      <Cover label="经典局　/　公司主题包" title={pack ? '编辑同事名单' : '组一桌熟面孔'}>
        <p>用 6 至 12 个不同的昵称开局。</p>
      </Cover>
      <form
        className="desk-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void write();
        }}
      >
        <fieldset className="desk-panel" disabled={busy}>
          <div className="desk-caption">
            <label htmlFor="pack-title">主题包名称</label>
            <span>{name.trim().length} / 32</span>
          </div>
          <input
            id="pack-title"
            ref={heading}
            value={name}
            placeholder="例如，周五不加班小组"
            className="desk-field"
            maxLength={32}
            aria-invalid={tried && !name.trim()}
            onChange={(e) => {
              edit();
              setName(e.target.value);
            }}
          />
          {tried && !name.trim() && (
            <p role="alert" className="desk-danger">
              给这份名单起个名字
            </p>
          )}
          <div className="pack-title">
            <Heading
              icon="people"
              aside={
                <span>
                  已填好 {valid} / {rows.length} 人
                </span>
              }
            >
              同事名单
            </Heading>
          </div>
          <p className="desk-detail">头像、岗位与性格可选。知道分享链接的人可以看到名单，请别填真实姓名。</p>
          <div className="pack-list">
            {rows.map((row, i) => {
              const err = tried || row.name.trim() ? issues[i] : '';
              const label = '第 ' + (i + 1) + ' 人';
              return (
                <div className="pack-row" key={i}>
                  <span className="pack-index">{String(i + 1).padStart(2, '0')}</span>
                  <select
                    className="desk-field"
                    aria-label={label + '头像'}
                    value={row.avatar}
                    onChange={(e) => update(i, { avatar: e.target.value })}
                  >
                    {AVATAR_CHOICES.map((a) => (
                      <option key={a} value={a}>
                        {a || '默认'}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={label + '昵称'}
                    ref={(e) => {
                      inputs.current[i] = e;
                    }}
                    placeholder="昵称"
                    className="desk-field"
                    value={row.name}
                    aria-invalid={!!err}
                    aria-describedby={err ? 'pack-err-' + i : undefined}
                    maxLength={16}
                    onChange={(e) => update(i, { name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        if (i < rows.length - 1) focus(i + 1);
                        else document.querySelector<HTMLButtonElement>('.pack-save')?.focus();
                      }
                    }}
                  />
                  <select
                    className="desk-field"
                    aria-label={label + '岗位'}
                    value={row.role}
                    onChange={(e) => update(i, { role: e.target.value })}
                  >
                    {ROLE_HINTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="desk-field"
                    aria-label={label + '性格'}
                    value={row.personality}
                    onChange={(e) => update(i, { personality: e.target.value })}
                  >
                    {PERSONALITY_HINTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  {rows.length > MIN_NPCS && (
                    <button
                      type="button"
                      className="oz-icon"
                      aria-label={'移除' + label}
                      onClick={() => remove(i)}
                    >
                      <Glyph name="close" />
                    </button>
                  )}
                  {err && (
                    <span className="desk-danger" id={'pack-err-' + i}>
                      {label} · {err}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {undo && (
            <div className="desk-line" role="status">
              移除了{undo.row.name || '空位'}
              <button
                className="desk-btn"
                type="button"
                onClick={() => {
                  const next = [...rows];
                  next.splice(undo.index, 0, undo.row);
                  setRows(next);
                  focus(undo.index);
                  setUndo(null);
                }}
              >
                <Glyph name="undo" />
                撤销移除
              </button>
            </div>
          )}
          <div className="desk-line pack-tools">
            <button
              type="button"
              className="desk-btn"
              disabled={rows.length >= MAX_NPCS}
              onClick={() => {
                edit();
                setUndo(null);
                setRows([...rows, blankRow()]);
                focus(rows.length);
              }}
            >
              <Glyph name="plus" />
              添加同事
            </button>
            <button className="desk-btn pack-save" data-primary type="submit">
              {busy ? '正在处理…' : '保存并设置对局'}
              <Glyph name="next" />
            </button>
          </div>
          {error && <Notice error>{error}</Notice>}
        </fieldset>
      </form>
      {pack && (
        <div className="desk-panel desk-stack">
          <div className="desk-line">
            <button
              className="desk-btn"
              disabled={busy || dirty}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(share);
                  setCopied(true);
                } catch {
                  setManual(true);
                }
              }}
            >
              <Glyph name="share" />
              {copied ? '链接已复制' : '复制分享链接'}
            </button>
            <button className="desk-btn desk-danger" disabled={busy} onClick={() => setModal('delete')}>
              <Glyph name="bin" />
              删除主题包
            </button>
          </div>
          {dirty && <span className="desk-detail">保存后可分享最新名单。</span>}
          {manual && (
            <input
              aria-label="手动复制链接"
              readOnly
              className="desk-field"
              value={share}
              onFocus={(e) => e.target.select()}
            />
          )}
        </div>
      )}
      {modal && (
        <Sheet
          title={modal === 'leave' ? '放弃这次编辑？' : '删除这份主题包？'}
          onClose={() => setModal(null)}
        >
          <div className="desk-confirm">
            <p>
              {modal === 'leave'
                ? '未保存的改动将丢失。'
                : '将永久删除「' + pack?.name + '」及名单，已有分享链接会失效。'}
            </p>
            <div className="desk-pair">
              <button className="desk-btn" onClick={() => setModal(null)}>
                继续编辑
              </button>
              <button
                className="desk-btn desk-danger"
                onClick={modal === 'leave' ? leave : () => write(true)}
              >
                {modal === 'leave' ? '放弃改动' : '确认删除'}
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </Desk>
  );
}
