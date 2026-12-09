import { expect, test } from "vitest";
import { addGoal, countGoals, parseDoc, toggleGoal } from "./doc";

const DOC = "# Q1\n\n- [ ] a\n* [X] b\nplain\n";

test("parses headings, goals, text and blanks", () => {
  expect(parseDoc(DOC)).toEqual([
    { kind: "heading", index: 0, level: 1, text: "Q1" },
    { kind: "blank", index: 1 },
    { kind: "goal", index: 2, text: "a", done: false },
    { kind: "goal", index: 3, text: "b", done: true },
    { kind: "text", index: 4, text: "plain" },
    { kind: "blank", index: 5 },
  ]);
});

test("toggles a goal both ways and leaves the rest untouched", () => {
  const checked = toggleGoal(DOC, 2);
  expect(checked).toBe("# Q1\n\n- [x] a\n* [X] b\nplain\n");
  expect(toggleGoal(checked, 2)).toBe(DOC);
  expect(toggleGoal(DOC, 3)).toBe("# Q1\n\n- [ ] a\n* [ ] b\nplain\n");
});

test("toggle ignores non-goal and out-of-range lines", () => {
  expect(toggleGoal(DOC, 0)).toBe(DOC);
  expect(toggleGoal(DOC, 99)).toBe(DOC);
});

test("adds a goal, handling missing trailing newline and empty docs", () => {
  expect(addGoal("# Q1\n", "x")).toBe("# Q1\n- [ ] x\n");
  expect(addGoal("# Q1", "  x  y ")).toBe("# Q1\n- [ ] x y\n");
  expect(addGoal("", "x")).toBe("- [ ] x\n");
  expect(addGoal("# Q1", "   ")).toBe("# Q1");
});

test("counts done and total goals", () => {
  expect(countGoals(DOC)).toEqual({ done: 1, total: 2 });
  expect(countGoals("")).toEqual({ done: 0, total: 0 });
});
