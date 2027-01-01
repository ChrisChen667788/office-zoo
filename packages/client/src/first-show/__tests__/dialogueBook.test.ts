import { expect, it } from "vitest";
import { book, saveNotes, loadNotes, pending } from "../dialogueBook";
import { cueId } from "../rehearsal";
import { captions } from "../performance";
it("keeps the quoted listener independent of performer, prop and near-identical cues", () => {
  expect(book).toHaveLength(69 + 15);
  expect(new Set(book.map((b) => b.id)).size).toBe(book.length);
  expect(book.slice(0, 69).map((b) => b.text)).toEqual(
    captions.map((b) => b.text),
  );
  expect(
    book.every((b) => b.seconds > 0 && b.to && b.from && b.note && b.action),
  ).toBe(true);
  expect([54, 55, 56, 67, 68].map((n) => [book[n].from, book[n].to])).toEqual([
    ["周屿", "父亲"],
    ["父亲", "周屿"],
    ["父亲", "周屿"],
    ["周屿", "经理"],
    ["周屿", "经理"],
  ]);
  expect(book.filter((b) => pending(b)).map((b) => b.id)).toEqual([cueId(45)]);
  expect(book[42].from).not.toBe(book[45].from);
  expect(
    book
      .filter((b) => b.id.startsWith("bus-wait-"))
      .map((b) => b.id)
      .sort(),
  ).toEqual(["bus-wait-11", "bus-wait-16"]);
  expect(book.some((b) => b.id.includes("quiet"))).toBe(false);
});
it("round trips annotated lines, rejects stale identities and keeps drafts out of questions", () => {
  const notes = {
    [cueId(55)]: { wording: "draft only", question: "保留拟人？" },
  };
  const raw = saveNotes(notes);
  expect(loadNotes(raw)).toEqual(notes);
  expect(saveNotes(notes, true)).not.toContain("draft only");
  expect(JSON.parse(saveNotes(notes, true)).rows).toHaveLength(2);
  const data = JSON.parse(raw);
  expect(() => loadNotes(raw.replace("父亲", "经理"))).toThrow();
  data.rows.push(data.rows[0]);
  expect(() => loadNotes(JSON.stringify(data))).toThrow();
  expect(() => loadNotes(saveNotes(notes, true))).toThrow();
});
