import { expect, test } from "vitest";
import { quarterToMarkdown } from "./export";
import { emptyQuarter } from "./quarter";

test("exports an empty quarter with placeholders", () => {
  const md = quarterToMarkdown("2027-Q1", emptyQuarter());
  expect(md).toContain("# Q1 2027");
  expect(md).toContain("_Not set_");
  expect(md).toContain("_No goals_");
  expect(md).toContain("_No habits_");
  expect(md.match(/_None yet_/g)).toHaveLength(2);
});

test("exports theme, goals, habits table and review", () => {
  const md = quarterToMarkdown("2027-Q1", {
    theme: "Deep work",
    goals: [
      { id: "1", title: "Ship", target: "v1.0", status: "done" },
      { id: "2", title: "", target: "", status: "in-progress" },
      { id: "3", title: "Save", target: "€5k saved", status: "not-started" },
    ],
    habits: [{ id: "h", name: "Read | write", target: 3, weeks: [3, 2, ...Array(11).fill(0)] }],
    wins: "Shipped",
    lessons: "Start earlier",
  });
  expect(md).toContain("Deep work");
  expect(md).toContain("Goals: 1/3 done, 1 in progress");
  expect(md).toContain("- [x] Ship — target: v1.0");
  expect(md).toContain("- [~] Untitled\n");
  expect(md).toContain("- [ ] Save — target: €5k saved");
  expect(md).toContain("| Habit | Target/wk | W1 | W2 |");
  expect(md).toContain("| Read \\| write | 3 | 3 | 2 | 0 |");
  expect(md).toContain("### Wins\n\nShipped");
  expect(md).toContain("### Lessons\n\nStart earlier");
});

test("escapes table cells and keeps multi-line goal text on one line", () => {
  const md = quarterToMarkdown("2027-Q1", {
    ...emptyQuarter(),
    goals: [{ id: "1", title: "Line one\n\nline two", target: "a\nb", status: "done" }],
    habits: [{ id: "h", name: "a\\b | c\nd", target: 1, weeks: Array(13).fill(0) }],
  });
  expect(md).toContain("- [x] Line one line two — target: a b\n");
  expect(md).toContain("| a\\\\b \\| c d | 1 |");
});
