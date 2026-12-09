import { expect, test } from "vitest";
import {
  addGoal,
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

test("goal lifecycle: add, edit, done sets progress, un-done keeps it, clamp, remove", () => {
  let q = addGoal(emptyQuarter(), "g1");
  q = updateGoal(q, "g1", { title: "Run" });
  q = updateGoal(q, "g1", { progress: 40 });
  expect(q.goals[0]).toEqual({ id: "g1", title: "Run", progress: 40, done: false });
  q = updateGoal(q, "g1", { done: true });
  expect(q.goals[0].progress).toBe(100);
  q = updateGoal(q, "g1", { progress: 60 });
  q = updateGoal(q, "g1", { done: false });
  expect(q.goals[0]).toMatchObject({ progress: 60, done: false });
  expect(updateGoal(q, "g1", { progress: 250 }).goals[0].progress).toBe(100);
  expect(updateGoal(q, "g1", { progress: -5 }).goals[0].progress).toBe(0);
  expect(updateGoal(q, "zzz", { title: "x" })).toEqual(q);
  expect(goalSummary(updateGoal(q, "g1", { done: true }))).toEqual({ done: 1, total: 1 });
  expect(removeGoal(q, "g1").goals).toEqual([]);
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
