import { expect, test } from "vitest";

const during = new Date(2027, 1, 10);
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
  const md = quarterToMarkdown(
    "2027-Q1",
    {
      theme: "Deep work",
      goals: [
        { id: "1", title: "Ship", status: "done" },
        { id: "2", title: "", status: "in-progress" },
        { id: "3", title: "Save", status: "not-started" },
      ],
      habits: [{ id: "h", name: "Read | write", target: 3, weeks: [3, 2, ...Array(11).fill(0)] }],
      wins: "Shipped",
      lessons: "Start earlier",
    },
    during,
  );
  expect(md).toContain("Deep work");
  expect(md).toContain("Goals: 1/2 done, 0 in progress");
  expect(md).toContain("- [x] Ship\n");
  expect(md).not.toContain("Untitled");
  expect(md).toContain("- [ ] Save\n");
  expect(md).toContain("| Habit | Target/wk | Met | W1 | W2 |");
  expect(md).toContain("| Read \\| write | 3 | 1/6 | 3 | 2 | 0 | 0 | 0 | 0 | — |");
  expect(md.startsWith("---\nquarter: Q1 2027\nexported: 2027-02-10\n---\n")).toBe(true);
  expect(md).toContain("### Wins\n\nShipped");
  expect(md).toContain("### Lessons\n\nStart earlier");
});

test("escapes table cells and keeps multi-line goal text on one line", () => {
  const md = quarterToMarkdown(
    "2027-Q1",
    {
      ...emptyQuarter(),
      goals: [{ id: "1", title: "Line one\n\nline two", status: "done" }],
      habits: [{ id: "h", name: "a\\b | c\nd", target: 1, weeks: Array(13).fill(0) }],
    },
    during,
  );
  expect(md).toContain("- [x] Line one line two\n");
  expect(md).toContain("| a\\\\b \\| c d | 1 |");
});

test("past quarters export every week; future quarters export none", () => {
  const q = {
    ...emptyQuarter(),
    habits: [{ id: "h", name: "R", target: 1, weeks: Array(13).fill(1) }],
  };
  expect(quarterToMarkdown("2027-Q1", q, new Date(2027, 5, 1))).toContain(
    "| R | 1 | 13/13 | 1 | 1 |",
  );
  const future = quarterToMarkdown("2027-Q1", q, new Date(2026, 5, 1));
  expect(future).toContain("| R | 1 | — | — | — |");
});

test("blank goals and habits are skipped", () => {
  const md = quarterToMarkdown("2027-Q1", {
    ...emptyQuarter(),
    goals: [{ id: "1", title: "  ", status: "done" }],
    habits: [{ id: "h", name: "", target: 1, weeks: Array(13).fill(0) }],
  });
  expect(md).toContain("_No goals_");
  expect(md).toContain("_No habits_");
});
