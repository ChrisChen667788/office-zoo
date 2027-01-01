import { expect, it } from "vitest";
import { createPressureCheck } from "../videoPressure";
import { degrade } from "../viewMode";
const frame = (totalVideoFrames: number, droppedVideoFrames: number) => ({
  totalVideoFrames,
  droppedVideoFrames,
});
it("only falls back on two consecutive windows, never on startup history", () => {
  const test = createPressureCheck().sample;
  expect(test(frame(100, 99))).toBe(false);
  expect(test(frame(112, 102))).toBe(false);
  expect(test(frame(124, 102))).toBe(false);
  expect(test(frame(136, 105))).toBe(false);
  expect(test(frame(147, 111))).toBe(false);
  expect(test(frame(148, 111))).toBe(true);
});
it.each([
  undefined,
  frame(0, 0),
  frame(100, 1),
  frame(20, 50),
  frame(26, 22),
  frame(NaN, 1),
])("clears history on missing or invalid counters %#", (invalid) => {
  const { sample } = createPressureCheck();
  sample(frame(12, 0));
  sample(frame(24, 5));
  expect(sample(invalid)).toBe(false);
  expect(sample(frame(38, 10))).toBe(false);
});
it("resets between shots and protects the lighter modes", () => {
  const { sample, reset } = createPressureCheck();
  sample(frame(0, 0));
  sample(frame(12, 9));
  reset();
  expect(sample(frame(24, 18))).toBe(false);
  for (const level of ["still", "reader"] as const) {
    const status = { level, failed: null };
    expect(degrade(status, "pressure")).toBe(status);
  }
  expect(degrade({ level: "film", failed: null }, "pressure")).toEqual({
    level: "still",
    failed: "pressure",
  });
});
