import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  inspectContacts,
  type Sheet,
  type ContactMark,
} from "../../../server/src/review/inspectContacts";
import { captions, stageAction } from "./performance";
import { cueId } from "./rehearsal";
import "./dialogueDesk.css";

declare const SOURCE_SHEET: Sheet;
const sheet = SOURCE_SHEET;
const kinds = {
  p: "p · 闭唇",
  b: "b · 闭唇",
  m: "m · 闭唇",
  pause: "停顿",
  occluded: "看不清口形",
};
const blank = {
  format: sheet.format,
  language: sheet.language,
  binding: sheet.binding,
  marks: [] as ContactMark[],
};
function save(data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = "contacts.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function ContactDesk() {
  const [review, set] = useState(blank);
  const [clip, change] = useState(0);
  const [frame, seek] = useState(0);
  const [kind, pick] = useState<ContactMark["kind"]>("m");
  const [timing, write] = useState("");
  const [message, tell] = useState("");
  const [busy, wait] = useState(false);
  const [image, loaded] = useState("");
  const [retry, bump] = useState(0);
  const [undo, remember] = useState<typeof review>();
  const upload = useRef<HTMLInputElement>(null);
  const shot = sheet.clips[clip],
    at = shot.framesUs[frame];
  const src = shot.name + "-" + frame + ".jpg";
  const here = sheet.beats.find((b) => at >= b.from && at < b.until);
  const current = review.marks.find(
    (m) => m.frame === frame && m.clip === shot.name,
  );
  const summary = inspectContacts(sheet, review);
  const excluded = kind === "pause" || kind === "occluded";
  const time = /^\d{1,3}(\.\d{1,6})?$/.test(timing)
    ? Math.round(Number(timing) * 1e6)
    : NaN;
  const target = excluded
    ? (here ??
      sheet.beats.find((b) => at >= b.from - 500000 && at < b.until + 500000))
    : sheet.beats.find((b) => time >= b.from && time < b.until);
  const delta = (at - time) / 1000;
  function go(c: number, f: number, data = review) {
    const mark = data.marks.find(
      (m) => m.clip === sheet.clips[c].name && m.frame === f,
    );
    change(c);
    seek(f);
    pick(mark?.kind ?? "m");
    write(mark?.soundUs != null ? (mark.soundUs / 1e6).toFixed(6) : "");
    tell("");
  }
  function apply(next: typeof review) {
    inspectContacts(sheet, next);
    remember(review);
    set(next);
  }
  function record(remove: boolean) {
    const rest = review.marks.filter((m) => m !== current);
    try {
      if (!remove) {
        if (!target || image !== src) throw Error();
        rest.push({
          clip: shot.name,
          frame,
          kind,
          beat: target.beat,
          soundUs: excluded ? null : time,
        });
      }
      apply({ ...review, marks: rest });
      if (remove) go(clip, frame, { ...review, marks: rest });
      tell(remove ? "已移除。" : "已记下本帧。");
    } catch {
      tell("入点超出本段、位于空隙或已使用。标注未更改。");
    }
  }
  async function open(file: File) {
    wait(true);
    try {
      if (file.size > 180000) throw Error();
      const next = JSON.parse(await file.text());
      inspectContacts(sheet, next);
      if (review.marks.length && !confirm("用导入文件替换所有标注？")) return;
      apply(next);
      const first = next.marks[0];
      go(
        first ? sheet.clips.findIndex((s) => s.name === first.clip) : 0,
        first?.frame ?? 0,
        next,
      );
      tell("已载入同版标注。");
    } catch {
      tell("素材或标注不匹配。当前记录已保留。");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <header>
        <b>OFFICE ZOO　/　配音复核</b>
        <h1>逐帧对音</h1>
      </header>
      <fieldset disabled={busy}>
        <legend>中文原片 · 左右方向键可在时间尺上单步移动</legend>
        <nav>
          <label>
            镜头
            <select
              value={clip}
              onChange={(e) => go(Number(e.target.value), 0)}
            >
              {["翻工牌", "举手", "长椅", "电梯"].map((s, i) => (
                <option key={i} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            第 {frame + 1} / {shot.framesUs.length} 帧 · {(at / 1e6).toFixed(6)}{" "}
            秒
            <input
              aria-label="画面时间尺"
              type="range"
              min={0}
              max={shot.framesUs.length - 1}
              value={frame}
              onChange={(e) => go(clip, Number(e.target.value))}
            />
          </label>
        </nav>
        <div className="spread">
          <article>
            <img
              className="reviewFrame"
              key={src + "-" + retry}
              src={src}
              alt={"原片第 " + (frame + 1) + " 帧"}
              onLoad={() => loaded(src)}
              onError={() => loaded("error")}
            />
            {image === "error" && (
              <button
                onClick={() => {
                  loaded("");
                  bump(retry + 1);
                }}
              >
                重试画面
              </button>
            )}
            <div className="row">
              <button disabled={!frame} onClick={() => go(clip, frame - 1)}>
                上一帧
              </button>
              <button
                disabled={frame === shot.framesUs.length - 1}
                onClick={() => go(clip, frame + 1)}
              >
                下一帧
              </button>
            </div>
            <b>
              {stageAction(at / 1e6) ?? "动作未标注"}　
              {here && cueId(here.beat - 1)}
            </b>
            <p>{here ? captions[here.beat - 1].text : "当前帧在两拍之间。"}</p>
            <small>
              视频帧从 1 开始显示，存档使用从 0 开始的帧号。时间从整场起点计算。
            </small>
          </article>
          <section>
            <label>
              接触类型
              <select
                value={kind}
                onChange={(e) => {
                  pick(e.target.value as ContactMark["kind"]);
                  write("");
                  tell("");
                }}
              >
                {Object.entries(kinds).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              实测声音入点 · 秒
              <input
                type="text"
                inputMode="decimal"
                maxLength={10}
                value={timing}
                disabled={excluded}
                placeholder="整场秒数，最多 6 位小数"
                onChange={(e) => {
                  write(e.target.value);
                  tell("");
                }}
              />
            </label>
            <small>
              在获准使用的原声里量取闭唇音的时间。这里没有音轨，无法确认时请跳过。
            </small>
            <p className="amber" aria-live="polite">
              {excluded
                ? "不计入偏差"
                : !target
                  ? "尚无对应台词"
                  : cueId(target.beat - 1) +
                    " · " +
                    (delta === 0
                      ? "同步"
                      : (delta > 0 ? "画面晚 " : "画面早 ") +
                        Math.abs(delta) +
                        " ms") +
                    (Math.abs(delta) > 150 ? " · 建议重录" : "")}
            </p>
            <div className="row">
              <button
                className="primary"
                disabled={!target || image !== src}
                onClick={() => record(false)}
              >
                {current ? "更新标注" : "记下本帧"}
              </button>
              <button disabled={!current} onClick={() => record(true)}>
                移除
              </button>
            </div>
            <p role="status">{message}</p>
          </section>
        </div>
        <footer>
          <button onClick={() => upload.current?.click()}>打开标注</button>
          <input
            type="file"
            ref={upload}
            hidden
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void open(f);
            }}
          />
          <button
            disabled={!review.marks.length}
            onClick={() => {
              try {
                save(review);
                tell("已请求下载中文标注。");
              } catch {
                tell("下载失败，标注仍在本页。");
              }
            }}
          >
            下载标注
          </button>
          <button
            disabled={!undo}
            onClick={() => {
              if (undo) {
                set(undo);
                go(clip, frame, undo);
                remember(undefined);
                tell("已撤销。");
              }
            }}
          >
            撤销修改
          </button>
        </footer>
        <hr />
        <h2>
          已测 {summary.lines} 句 · P95{" "}
          {summary.p95Ms === null ? "待测" : summary.p95Ms + " ms"}
        </h2>
        <p>
          距离 30 句还差 {summary.needsMore}{" "}
          句。以每句最大绝对偏差统计。仅供排查，不作验收结论。
        </p>
        <div className="row marks">
          {summary.samples.map((m) => (
            <button
              key={m.clip + m.frame}
              onClick={() =>
                go(
                  sheet.clips.findIndex((s) => s.name === m.clip),
                  m.frame,
                )
              }
            >
              {cueId(m.beat - 1)} · 第 {m.frame + 1} 帧 ·{" "}
              {m.deltaMs === null ? "不计" : m.deltaMs + " ms"}{" "}
              {m.deltaMs !== null && Math.abs(m.deltaMs) > 150 ? "重录" : ""}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
createRoot(document.getElementById("desk")!).render(<ContactDesk />);
