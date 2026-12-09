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
      { id: "1", title: "Ship", progress: 100, done: true },
      { id: "2", title: "", progress: 30, done: false },
    ],
    habits: [{ id: "h", name: "Read | write", target: 3, weeks: [3, 2, ...Array(11).fill(0)] }],
    wins: "Shipped",
    lessons: "Start earlier",
  });
  expect(md).toContain("Deep work");
  expect(md).toContain("- [x] Ship (100%)");
  expect(md).toContain("- [ ] Untitled (30%)");
  expect(md).toContain("| Habit | Target/wk | W1 | W2 |");
  expect(md).toContain("| Read \\| write | 3 | 3 | 2 | 0 |");
  expect(md).toContain("### Wins\n\nShipped");
  expect(md).toContain("### Lessons\n\nStart earlier");
});
