import { useRef, useState, useEffect } from "react";
import {
  motifs,
  blank,
  pairFile,
  review,
  readPair,
  type Part,
} from "./localPair";
import { book } from "./dialogueBook";
import { captions } from "./performance";

function Audition({
  line,
  text,
  part,
}: {
  line: number;
  text: string;
  part: Part;
}) {
  const { at, end } = captions[line];
  const length = end - at;
  const audio = useRef<HTMLAudioElement>(null);
  const [src, set] = useState("");
  const [hint, say] = useState("");
  const [now, tick] = useState(-1);
  const [preview, show] = useState(false);
  useEffect(() => {
    const playing = audio.current;
    return () => {
      if (playing && playing.src === src) playing.pause();
      if (src) URL.revokeObjectURL(src);
    };
  }, [src]);
  useEffect(() => {
    if (!preview) return;
    const start = performance.now();
    let id = 0;
    const update = () => {
      const t = (performance.now() - start) / 1000;
      if (t >= length) {
        show(false);
        tick(-1);
        say("本拍结束。");
        return;
      }
      tick(t);
      id = requestAnimationFrame(update);
    };
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [preview, length]);
  function stop() {
    show(false);
    tick(-1);
    if (audio.current) {
      audio.current.pause();
      audio.current.currentTime = 0;
    }
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  const ready =
    /^\d{1,5}$/.test(part.mark) &&
    Number(part.mark) < length * 1000 &&
    part.action.trim() &&
    part.line.trim();
  return (
    <div className="soundcheck">
      <p>{now < 0 ? "试读时只显示当前一句" : text}</p>
      <p className="amber">
        {now >= 0 && now * 1000 >= Number(part.mark) ? part.action : "　"}
      </p>
      <div className="row">
        <button
          disabled={!ready}
          onClick={() => {
            stop();
            say("按原稿时长试读。");
            show(true);
          }}
        >
          静音试读
        </button>
        <button
          onClick={() => {
            stop();
            say("已停止。");
          }}
        >
          停止试读
        </button>
      </div>
      <label>
        本句配音 · 仅本机试听，限已获许可的单句音频
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            stop();
            say("");
            if (
              !file.type.startsWith("audio/") ||
              file.size > 12 * 1024 * 1024
            ) {
              set("");
              say("请选择 12 MB 以内的音频。");
              return;
            }
            set(URL.createObjectURL(file));
          }}
        />
      </label>
      {src && (
        <audio
          key={src}
          ref={audio}
          controls
          preload="metadata"
          src={src}
          onLoadedMetadata={(e) => {
            if (e.currentTarget !== audio.current) return;
            const d = e.currentTarget.duration;
            if (!Number.isFinite(d) || d > length + 0.001) {
              say("配音超过本拍时长，请剪短后再试。");
              set("");
            }
          }}
          onPlay={() => {
            show(false);
            say("仅试听，不随译稿交付。");
          }}
          onTimeUpdate={(e) => {
            if (!e.currentTarget.paused) tick(e.currentTarget.currentTime);
          }}
          onEnded={() => tick(-1)}
          onError={(e) => {
            if (e.currentTarget !== audio.current) return;
            say("音频无法解码，请换一条。");
            set("");
          }}
        />
      )}
      <small role="status">{hint}</small>
    </div>
  );
}
export function PairDesk({
  save,
  active,
}: {
  active: boolean;
  save: (name: string, data: string) => void;
}) {
  const [group, select] = useState(0);
  const [drafts, replace] = useState(motifs.map((_, i) => blank(i)));
  const [beat, jump] = useState(0);
  const [msg, tell] = useState("");
  const [busy, wait] = useState(false);
  const [revision, bump] = useState(0);
  const file = useRef<HTMLInputElement>(null),
    motif = motifs[group],
    copy = drafts[group];
  const n = motif.lines[beat],
    part = copy.parts[beat];
  const change = (patch: Partial<typeof copy>) => {
    tell("仅在本页保存，切换主题仍保留。");
    replace(drafts.map((d, i) => (i === group ? { ...copy, ...patch } : d)));
  };
  const edit = (patch: Partial<Part>) => {
    change({
      parts: copy.parts.map((p, i) => (i === beat ? { ...p, ...patch } : p)),
    });
    bump((r) => r + 1);
  };
  const { errors } = review(group, copy);
  async function open(f: File) {
    wait(true);
    try {
      if (f.size > 180000) throw Error();
      const loaded = readPair(await f.text());
      if (
        JSON.stringify(drafts[loaded.group]) !==
          JSON.stringify(blank(loaded.group)) &&
        !confirm("替换这个主题的试译？")
      )
        return;
      replace(drafts.map((d, k) => (k === loaded.group ? loaded.copy : d)));
      select(loaded.group);
      jump(0);
      bump((r) => r + 1);
      tell("已核对原句和时间。");
    } catch {
      tell("试译不完整或原稿不符，已保留当前改写。");
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <legend>改写一组笑点 · 单独保存，与逐句译稿分开</legend>
      <nav>
        <label>
          铺垫与回扣
          <select
            value={group}
            onChange={(e) => {
              select(Number(e.target.value));
              jump(0);
              tell("");
            }}
          >
            {motifs.map((m, i) => (
              <option key={i} value={i}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          目标语言
          <input
            type="text"
            maxLength={60}
            value={copy.language}
            onChange={(e) => change({ language: e.target.value })}
            placeholder="例如 英语"
          />
        </label>
      </nav>
      <div className="spread">
        <article>
          <b>需要保留的因果</b>
          <p>{motif.why}</p>
          {motif.lines.map((index, k) => (
            <button
              className="beat"
              key={k}
              aria-pressed={k === beat}
              onClick={() => jump(k)}
            >
              <strong>
                {k === 0
                  ? "铺垫"
                  : k === motif.lines.length - 1
                    ? "回扣"
                    : "承接"}{" "}
                · {k + 1}
              </strong>
              　{book[index].text}
              <small>{copy.parts[k].line || "尚未改写"}</small>
            </button>
          ))}
          <label>
            改写理由
            <textarea
              rows={2}
              maxLength={360}
              value={copy.reason}
              onChange={(e) => change({ reason: e.target.value })}
              placeholder="改了什么道具或表达？为什么仍成立？"
            />
          </label>
        </article>
        <section>
          <b>
            {book[n].scene} · {book[n].seconds.toFixed(2)} 秒
          </b>
          <p>{book[n].text}</p>
          <label>
            本拍改写
            <textarea
              maxLength={360}
              value={part.line}
              onChange={(e) => edit({ line: e.target.value })}
              rows={2}
            />
          </label>
          <label>
            新动作
            <input
              type="text"
              maxLength={360}
              placeholder={"原意 · " + motif.gesture[beat]}
              value={part.action}
              onChange={(e) => edit({ action: e.target.value })}
            />
          </label>
          <label>
            动作入点 · 距本拍开始的毫秒数
            <input
              type="text"
              inputMode="numeric"
              maxLength={5}
              value={part.mark}
              placeholder={
                "0 – " + (Math.floor(book[n].seconds * 1000 + 1e-6) - 1)
              }
              onChange={(e) => edit({ mark: e.target.value })}
            />
          </label>
          {active && (
            <Audition
              key={n + "-" + revision}
              line={n}
              part={part}
              text={part.line}
            />
          )}
        </section>
      </div>
      <footer>
        <button onClick={() => file.current?.click()}>打开对照稿</button>
        <input
          hidden
          type="file"
          ref={file}
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void open(f);
          }}
        />
        <button
          className="primary"
          disabled={errors.length > 0}
          onClick={() => {
            try {
              save("paired-draft", pairFile(group, copy));
              tell("已请求下载本主题对照稿，不含声音。");
            } catch {
              tell("导出失败，改写已保留。");
            }
          }}
        >
          下载对照稿
        </button>
        <p role="status">{msg}</p>
      </footer>
      <p className="amber" aria-live="polite">
        {errors.length
          ? "待补 " + errors.length + " 项 · " + errors[0]
          : "原句和入点齐全。笑点仍需母语听众复核。"}
      </p>
    </fieldset>
  );
}
