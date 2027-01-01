import { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  book,
  type Notes,
  pending,
  saveNotes,
  loadNotes,
} from "./dialogueBook";
import "./dialogueDesk.css";
export function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const scenes = [...new Set(book.map((b) => b.scene))];
import { PairDesk } from "./PairDesk";
function Desk() {
  const [pairs, switchMode] = useState(false);
  const [notes, setNotes] = useState<Notes>({});
  const [id, setId] = useState(book[55].id);
  const [scene, setScene] = useState("");
  const [message, tell] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const subset = scene ? book.filter((b) => b.scene === scene) : book;
  const line = subset.find((b) => b.id === id) ?? subset[0];
  const pos = subset.indexOf(line);
  const item = notes[line.id] ?? { wording: "", question: "" };
  const questions = book.filter((b) => pending(b, notes[b.id]));
  const update = (patch: Partial<typeof item>) => {
    setNotes({ ...notes, [line.id]: { ...item, ...patch } });
    tell("改动仅在本页。离开前请下载草稿。");
  };
  const save = (only: boolean) => {
    try {
      download(only ? "questions" : "notes", saveNotes(notes, only));
      tell(
        only
          ? "已请求下载问题单，仅含原文资料与问题。"
          : "已请求下载本地草稿。",
      );
    } catch {
      tell("无法导出，请检查文本或浏览器的下载设置。草稿未清空。");
    }
  };
  async function open(f: File) {
    setBusy(true);
    try {
      if (f.size > 480000) throw Error();
      const data = loadNotes(await f.text());
      if (
        Object.keys(notes).length &&
        !confirm("用文件里的草稿替换本页所有译文和问题？")
      )
        return;
      setNotes(data);
      setScene("");
      setId(Object.keys(data)[0] ?? book[55].id);
      tell("已载入本地草稿。");
    } catch {
      tell("打不开这份草稿。请核对格式、原句和人物。本页改动已保留。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <b>OFFICE ZOO　 /　文字排练</b>
        <h1>对白工作台</h1>
      </header>
      <div className="mode row">
        <button
          disabled={busy}
          aria-pressed={!pairs}
          onClick={() => switchMode(false)}
        >
          逐句核对
        </button>
        <button
          disabled={busy}
          aria-pressed={pairs}
          onClick={() => switchMode(true)}
        >
          笑点对照
        </button>
      </div>
      <div hidden={!pairs}>
        <PairDesk save={download} active={pairs} />
      </div>
      <fieldset hidden={pairs} disabled={busy}>
        <legend>译稿 · 仅在本页编辑</legend>
        <nav>
          <label>
            场景
            <select
              value={scene}
              onChange={(e) => {
                const next = e.target.value;
                setScene(next);
                setId(book.find((b) => !next || b.scene === next)!.id);
              }}
            >
              <option value="">全部场景</option>
              {scenes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            台词 · {pos + 1} / {subset.length}
            <select value={line.id} onChange={(e) => setId(e.target.value)}>
              {subset.map((b) => (
                <option key={b.id} value={b.id}>
                  {book.indexOf(b) + 1}　{b.text.slice(0, 22)}
                </option>
              ))}
            </select>
          </label>
        </nav>
        <div className="spread">
          <article>
            <div className="row">
              <b>{line.scene}</b>
              <time>{line.seconds.toFixed(2)} 秒</time>
            </div>
            <h2 aria-live="polite">
              {line.from}　→　{line.to}
            </h2>
            <blockquote>{line.text}</blockquote>
            <small>{line.context}</small>
            <hr />
            <p>
              <strong>称呼</strong>　{line.note}
            </p>
            <p>
              <strong>动作</strong>　{line.action}
            </p>
            <small>
              {line.origin}　/　{line.id}
            </small>
            <div className="row steps">
              <button
                disabled={pos === 0}
                onClick={() => setId(subset[pos - 1].id)}
              >
                上一句
              </button>
              <button
                disabled={pos === subset.length - 1}
                onClick={() => setId(subset[pos + 1].id)}
              >
                下一句
              </button>
            </div>
          </article>
          <section>
            <label>
              译文草稿
              <textarea
                value={item.wording}
                maxLength={360}
                onChange={(e) => update({ wording: e.target.value })}
                placeholder="按当前听者的关系选称呼"
                rows={3}
              />
            </label>
            <label>
              退回作者的问题
              <textarea
                value={item.question}
                maxLength={360}
                onChange={(e) => update({ question: e.target.value })}
                rows={2}
                placeholder={pending(line) || "哪一点需要作者确认？"}
              />
            </label>
            <p className="amber">{pending(line, item) || "本句暂无问题。"}</p>
            <div className="row">
              <button
                onClick={() => {
                  setScene("");
                  setId(
                    (
                      questions.find(
                        (b) => book.indexOf(b) > book.indexOf(line),
                      ) ?? questions[0]
                    ).id,
                  );
                }}
                disabled={!questions.length}
              >
                下一处疑问
              </button>
              <button onClick={() => save(true)} disabled={!questions.length}>
                下载问题单（{questions.length}）
              </button>
            </div>
            <small>
              只交原文资料与疑问。未署名的说话人保留待确认，问题单不含译文。
            </small>
          </section>
        </div>
        <footer>
          <div className="row">
            <button onClick={() => file.current?.click()}>打开草稿</button>
            <input
              type="file"
              hidden
              ref={file}
              accept=".json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void open(f);
              }}
            />
            <button className="primary" onClick={() => save(false)}>
              下载草稿
            </button>
          </div>
          <div role="status">
            {message || "仅供试译，不会覆盖原稿。周屿读 Zhōu Yǔ。"}
          </div>
        </footer>
      </fieldset>
    </>
  );
}
createRoot(document.getElementById("desk")!).render(<Desk />);
