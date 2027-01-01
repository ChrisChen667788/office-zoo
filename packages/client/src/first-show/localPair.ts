import { book } from "./dialogueBook";
import { captions } from "./performance";

// Each anchor points at the actual spoken turn, never a proportion of the string.
export const motifs = [
  {
    title: "举手和挥手",
    lines: [16, 17, 59, 60],
    why: "他举手想发言，却只被当成开灯的人。最后一次挥手，他自己决定离场。",
    gesture: ["手举到一半", "灯亮，话被截断", "起身挥手", "说完就走"],
  },
  {
    title: "瘪书包和空位",
    lines: [54, 55, 56],
    why: "包没有重量。父亲借它占住座位，好让儿子歇一会儿。",
    gesture: ["看一眼空包", "拍一下书包", "给儿子让座"],
  },
  {
    title: "车票和电梯",
    lines: [21, 22, 65, 66, 67, 68],
    why: "先给出末班车时间。经理记住了，替他按住电梯。周屿最后自愿接下照明。",
    gesture: [
      "翻过工牌",
      "指向车次",
      "按住电梯",
      "开口要座位",
      "往里让",
      "指向灯",
    ],
  },
];
export type Part = { line: string; mark: string; action: string };
export interface Adaptation {
  language: string;
  reason: string;
  parts: Part[];
}
export function blank(group: number): Adaptation {
  return {
    language: "",
    reason: "",
    parts: motifs[group].lines.map(() => ({ line: "", mark: "", action: "" })),
  };
}
const safe = (text: string) =>
  typeof text === "string" &&
  text.length <= 360 &&
  text.trim() !== "" &&
  !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(text);
export function review(group: number, copy: Adaptation) {
  const motif = motifs[group];
  const errors: string[] = [];
  if (!safe(copy.language) || copy.language.length > 60)
    errors.push("补上目标语言");
  if (!safe(copy.reason)) errors.push("说明为什么前后仍能呼应");
  if (!Array.isArray(copy.parts) || copy.parts.length !== motif.lines.length)
    throw Error("length");
  const rows = motif.lines.map((n, i) => {
    const { at, end } = captions[n],
      { line, mark, action } = copy.parts[i];
    const limit = Math.floor((end - at) * 1000 + 1e-6);
    const tag =
      i === 0
        ? "铺垫"
        : i === motif.lines.length - 1
          ? "回扣"
          : "第 " + (i + 1) + " 拍";
    if (!safe(line) || line.trim() === book[n].text)
      errors.push(tag + "还缺改写");
    if (!safe(action)) errors.push(tag + "还缺动作");
    if (
      typeof mark !== "string" ||
      !/^\d{1,5}$/.test(mark) ||
      Number(mark) >= limit
    )
      errors.push(tag + "的动作须在本拍内");
    return { id: book[n].id, text: book[n].text, at, end, line, mark, action };
  });
  return { errors, rows };
}
export function pairFile(group: number, copy: Adaptation) {
  const { rows, errors } = review(group, copy);
  if (errors.length) throw Error("incomplete");
  return JSON.stringify(
    {
      format: "oz-callback-review-1",
      title: motifs[group].title,
      language: copy.language,
      reason: copy.reason,
      rows,
    },
    null,
    2,
  );
}
export function readPair(raw: string) {
  if (raw.length > 50000) throw Error("size");
  const data = JSON.parse(raw);
  const group = motifs.findIndex((m) => m.title === data.title);
  if (
    group < 0 ||
    !Array.isArray(data.rows) ||
    data.rows.length !== motifs[group].lines.length
  )
    throw Error("source");
  const copy: Adaptation = {
    language: data.language,
    reason: data.reason,
    parts: data.rows.map(({ line, mark, action }: Part) => ({
      line,
      mark,
      action,
    })),
  };
  if (pairFile(group, copy) !== JSON.stringify(data, null, 2))
    throw Error("source");
  return { group, copy };
}
