import { captions, stageAction } from "./performance";
import { cueId } from "./rehearsal";
import cast from "./actor";
import { story, reply, boarding, rideNext, timecode } from "./story";

// A solo performer quotes several people. Credit the performer separately
// from the person speaking inside the remembered scene.
type Address = [string, string, string];
const roles: Record<number, Address> = {
  5: ["经理", "周屿", "“小周”是下属。把鼓掌当成同意。"],
  6: ["周屿", "经理", "新员工解释鼓掌，指的是灯。"],
  7: ["经理", "周屿", "上级示范，第二句仍对小周说。"],
  17: ["经理", "周屿", "误把发言当成开灯。"],
  18: ["周屿", "经理", "他想发言，问题还没问。"],
  19: ["经理", "周屿", "回答上一句。"],
  20: ["经理", "周屿", "延续上句，说的是感应灯。"],
  29: [
    "周屿 → 数字分身",
    "数字分身 → 周屿",
    "问句后换人。“您”是分身对本人的称谓。",
  ],
  30: ["数字分身", "周屿", "模仿周屿开会。引语里的“您”是共享屏幕的人。"],
  31: ["周屿", "数字分身", "本人提出反例。"],
  32: ["数字分身", "周屿", "先核对次数，下一拍才给结论。"],
  33: ["数字分身", "周屿", "延续上一拍。"],
  34: ["数字分身", "周屿", "保持礼貌的系统口吻。"],
  35: ["数字分身", "周屿", "备注说的是会议室。"],
  37: ["会议纪要", "周屿", "小周是接到提醒的人。"],
  38: ["会议纪要", "周屿", "任务内容，沿用上一拍的收件人。"],
  39: ["会议纪要", "周屿", "截止时间，沿用上一拍的收件人。"],
  40: ["经理", "周屿", "经理叫小周，实际执行动作的是分身。"],
  42: ["经理", "周屿", "请他动得更明显。"],
  45: ["会场中未具名的人", "未说明", "工资表已放大。原稿没指明发话人和对象。"],
  48: ["经理", "新同事", "以为她起身是为了开灯。"],
  49: ["新同事", "经理", "接受感谢，转身离开。"],
  54: ["周屿", "父亲", "“爸”点明父子关系。问的是为什么不坐屋里。"],
  55: ["父亲", "周屿", "以包累了为由给儿子留座。"],
  56: ["父亲", "周屿", "“你”仍指儿子。留给他休息的时间。"],
  58: ["周屿", "新同事", "回应她刚想起身的动作。"],
  60: ["周屿", "同事们", "挥手是在告别。"],
  61: ["经理", "周屿", "喊住“小周”，尚未说出理由。"],
  65: ["经理", "周屿", "赶车的是周屿。经理按住电梯。"],
  66: ["经理", "周屿", "换成同行的口吻，提出留座。"],
  67: ["周屿", "经理", "沿用下属对经理的敬称。不是在医院对父亲说。"],
  68: ["周屿", "经理", "接上句。主动接下照明，语气松下来。"],
};
function scene(n: number) {
  if (n < 21) return "会议室";
  if (n < 27) return "台上 · 车票";
  if (n < 36) return "数字分身";
  if (n < 46) return "远程会议";
  if (n < 53) return "回到门口";
  if (n < 57) return "医院长椅";
  if (n < 64) return "次日散会";
  return "电梯口";
}
export interface Line {
  id: string;
  scene: string;
  from: string;
  to: string;
  note: string;
  action: string;
  text: string;
  seconds: number;
  origin: string;
  context: string;
}
const stage: Line[] = captions.map(({ text, at, end, prop }, n) => {
  const [from, to, note] = roles[n] ?? [
    "周屿",
    "现场观众",
    "台上讲述。提到的人不一定是听者。",
  ];
  return {
    id: cueId(n),
    scene: scene(n),
    from,
    to,
    note,
    text,
    seconds: end - at,
    action: stageAction((at + end) / 2) ?? (prop ? "提示物 · " + prop : "讲述"),
    origin: "会议室的灯 · " + timecode(at) + " – " + timecode(end),
    context: n > 0 ? "前一拍　" + captions[n - 1].text : "开场",
  };
});
function rideBook() {
  const rows = new Map<number, Line>();
  function visit(
    page: string,
    prior: typeof boarding,
    path: string[],
    reason: string,
  ) {
    if (path.includes(page)) throw Error("循环场次");
    if (page === "quiet") return;
    const ride = rideNext(prior, page),
      take = reply(page, ride);
    const { name, choices, direction } = story[page];
    const { at, end, text } = cast[take];
    if (!rows.has(take))
      rows.set(take, {
        id: "bus-" + page + "-" + take,
        scene: "晚班车",
        from: "周屿",
        to: "同行的你",
        text,
        seconds: end - at,
        note:
          take === 1
            ? "引述父亲的话，听者仍是同车人。"
            : take === 16
              ? "已亲自数过前门乘客。"
              : take === 11
                ? "原表缺列，不能把空白译作零。"
                : "周屿和玩家同行。",
        action: direction,
        origin: "晚班车 · " + name + " · 录音 " + take,
        context: reason,
      });
    for (const [choice, next] of choices)
      visit(next, ride, [...path, page], "上一步　" + choice);
  }
  visit("seat", boarding, [], "上车");
  const card = cast[14];
  rows.set(14, {
    id: "bus-badge-14",
    scene: "晚班车",
    from: "周屿",
    to: "同行的你",
    text: card.text,
    seconds: card.end - card.at,
    note: "姓名读 Zhōu Yǔ。车票来自父亲。",
    action: "翻到工牌背面。",
    origin: "晚班车 · 工牌 · 录音 14",
    context: "查看工牌",
  });
  return [...rows.values()];
}
export const book = [...stage, ...rideBook()];
export type Entry = { wording: string; question: string };
export type Notes = Record<string, Entry>;
export function pending(line: Line, item?: Entry) {
  return (
    item?.question.trim() ||
    (line.to === "未说明" ? "请作者确认这句说给谁听。" : "")
  );
}
const clean = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= 360 &&
  !/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
export function saveNotes(notes: Notes, questions = false) {
  const rows = book
    .filter((l) => (questions ? pending(l, notes[l.id]) : notes[l.id]))
    .map((l) => {
      const item = notes[l.id] ?? { wording: "", question: "" };
      if (!clean(item.question) || !clean(item.wording))
        throw Error("invalid text");
      return questions
        ? { source: l, question: pending(l, item) }
        : { source: l, ...item };
    });
  return JSON.stringify(
    {
      format: questions ? "oz-author-questions-1" : "oz-dialogue-notes-1",
      rows,
    },
    null,
    2,
  );
}
export function loadNotes(raw: string) {
  if (raw.length > 240000) throw Error("size");
  const data = JSON.parse(raw),
    notes: Notes = {};
  if (
    data.format !== "oz-dialogue-notes-1" ||
    !Array.isArray(data.rows) ||
    data.rows.length > book.length
  )
    throw Error("format");
  for (const { source, wording, question } of data.rows) {
    const row = book.find((l) => l.id === source.id);
    if (
      !row ||
      notes[row.id] ||
      JSON.stringify(row) !== JSON.stringify(source) ||
      !clean(wording) ||
      !clean(question)
    )
      throw Error("source");
    notes[row.id] = { wording, question };
  }
  return notes;
}
