import { expect, test } from "vitest";
import {
  addGoal,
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
  expect(q.goals[0]).toEqual({ id: "g1", title: "", target: "", status: "not-started" });
  q = updateGoal(q, "g1", { title: "Run", target: "10k" });
  expect(q.goals[0]).toMatchObject({ title: "Run", target: "10k" });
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
