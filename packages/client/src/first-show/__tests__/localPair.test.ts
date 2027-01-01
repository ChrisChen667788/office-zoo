import { expect, it } from "vitest";
import { motifs, blank, pairFile, readPair, review } from "../localPair";
import { book } from "../dialogueBook";
it.each([0, 1, 2])(
  "does not allow a detached punch line or an action outside the actual beat %i",
  (group) => {
    const draft = blank(group);
    draft.language = "test";
    draft.reason = "preserve the link";
    draft.parts.at(-1)!.line = "ending";
    expect(review(group, draft).errors).toContain("铺垫还缺改写");
    expect(() => pairFile(group, draft)).toThrow();
    draft.parts.forEach((p, i) =>
      Object.assign(p, { line: "part " + i, mark: "20", action: "move" }),
    );
    const data = pairFile(group, draft);
    expect(readPair(data)).toEqual({ group, copy: draft });
    const stale = JSON.parse(data);
    stale.rows[0].at += 0.2;
    expect(() => readPair(JSON.stringify(stale))).toThrow();
    const part = draft.parts[0];
    for (const m of [
      "-1",
      "1.5",
      "",
      String(Math.ceil(book[motifs[group].lines[0]].seconds * 1000)),
    ]) {
      part.mark = m;
      expect(() => pairFile(group, draft)).toThrow();
    }
  },
);
