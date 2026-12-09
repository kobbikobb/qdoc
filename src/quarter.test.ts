import { expect, test } from "vitest";
import {
  addGoal,
  carryOver,
  hasCarryOver,
  isBlank,
  quarterProgress,
  weeksMet,
  cycleGoalStatus,
  addHabit,
  currentQuarterKey,
  cycleWeek,
  emptyQuarter,
  formatQuarterKey,
  goalSummary,
  isWeekMet,
  removeGoal,
  removeHabit,
  shiftQuarter,
  updateGoal,
  updateHabit,
} from "./quarter";

test("derives the current quarter from a date", () => {
  expect(currentQuarterKey(new Date(2027, 0, 1))).toBe("2027-Q1");
  expect(currentQuarterKey(new Date(2027, 5, 30))).toBe("2027-Q2");
  expect(currentQuarterKey(new Date(2027, 11, 31))).toBe("2027-Q4");
});

test("shifts across year boundaries and formats", () => {
  expect(shiftQuarter("2027-Q1", -1)).toBe("2026-Q4");
  expect(shiftQuarter("2026-Q4", 1)).toBe("2027-Q1");
  expect(shiftQuarter("2027-Q2", 0)).toBe("2027-Q2");
  expect(formatQuarterKey("2027-Q1")).toBe("Q1 2027");
});

test("goal lifecycle: add, edit, cycle status, summary, remove", () => {
  let q = addGoal(emptyQuarter(), "g1");
  expect(q.goals[0]).toEqual({ id: "g1", title: "", status: "not-started" });
  q = updateGoal(q, "g1", { title: "Run" });
  expect(q.goals[0]).toMatchObject({ title: "Run" });
  expect(updateGoal(q, "zzz", { title: "x" })).toEqual(q);
  q = addGoal(addGoal(q, "g2"), "g3");
  q = cycleGoalStatus(cycleGoalStatus(q, "g1"), "g2");
  expect(q.goals.map((g) => g.status)).toEqual(["in-progress", "in-progress", "not-started"]);
  q = cycleGoalStatus(cycleGoalStatus(q, "g1"), "nope");
  expect(q.goals[0].status).toBe("done");
  expect(goalSummary(q)).toEqual({ done: 1, inProgress: 1, total: 3 });
  expect(cycleGoalStatus(q, "g1").goals[0].status).toBe("not-started");
  expect(removeGoal(q, "g1").goals).toHaveLength(2);
});

test("habit lifecycle: add, edit, clamp target, cycle weeks, remove", () => {
  let q = addHabit(emptyQuarter(), "h1");
  expect(q.habits[0]).toMatchObject({ target: 3, name: "" });
  expect(q.habits[0].weeks).toHaveLength(13);
  q = updateHabit(q, "h1", { name: "Gym", target: 2 });
  expect(updateHabit(q, "h1", { target: 99 }).habits[0].target).toBe(7);
  expect(updateHabit(q, "h1", { target: 0 }).habits[0].target).toBe(1);
  expect(updateHabit(q, "other", { name: "x" })).toEqual(q);
  q = cycleWeek(q, "h1", 4);
  expect(q.habits[0].weeks[4]).toBe(1);
  expect(isWeekMet(q.habits[0], 4)).toBe(false);
  q = cycleWeek(q, "h1", 4);
  expect(isWeekMet(q.habits[0], 4)).toBe(true);
  q = cycleWeek(q, "h1", 4);
  expect(q.habits[0].weeks[4]).toBe(0);
  expect(cycleWeek(q, "h1", 13)).toEqual(q);
  expect(cycleWeek(q, "nope", 0)).toEqual(q);
  expect(removeHabit(q, "h1").habits).toEqual([]);
});

test("quarterProgress: current week, past and future quarters", () => {
  expect(quarterProgress("2027-Q1", new Date(2027, 0, 1))).toMatchObject({
    week: 1,
    label: "Week 1 of 13",
  });
  expect(quarterProgress("2027-Q1", new Date(2027, 0, 7)).week).toBe(1);
  expect(quarterProgress("2027-Q1", new Date(2027, 0, 8)).week).toBe(2);
  expect(quarterProgress("2027-Q1", new Date(2027, 2, 31))).toMatchObject({
    week: 13,
    elapsed: 13,
  });
  expect(quarterProgress("2027-Q1", new Date(2027, 3, 1))).toMatchObject({
    phase: "past",
    label: "Ended",
    week: null,
  });
  expect(quarterProgress("2027-Q2", new Date(2027, 2, 31))).toMatchObject({
    phase: "future",
    elapsed: 0,
    label: "Starts Apr 1, 2027",
  });
});

test("weeksMet counts only elapsed weeks", () => {
  const h = { id: "h", name: "", target: 2, weeks: [2, 1, 2, 2, ...Array(9).fill(2)] };
  expect(weeksMet(h, 3)).toBe(2);
  expect(weeksMet(h, 0)).toBe(0);
});

test("carryOver keeps open goals and all habits as zeroed copies", () => {
  const prev = {
    ...emptyQuarter(),
    goals: [
      { id: "a", title: "Done", status: "done" as const },
      { id: "b", title: "Open", status: "in-progress" as const },
    ],
    habits: [{ id: "h", name: "Read", target: 4, weeks: Array(13).fill(4) }],
  };
  let n = 0;
  const out = carryOver(prev, () => `n${n++}`);
  expect(out.goals).toEqual([{ id: "n0", title: "Open", status: "not-started" }]);
  expect(out.habits[0]).toMatchObject({
    id: "n1",
    name: "Read",
    target: 4,
    weeks: Array(13).fill(0),
  });
  expect(hasCarryOver(prev)).toBe(true);
  expect(hasCarryOver({ ...emptyQuarter(), goals: [prev.goals[0]] })).toBe(false);
  expect(isBlank(emptyQuarter())).toBe(true);
  expect(isBlank({ ...emptyQuarter(), lessons: "x" })).toBe(false);
});
