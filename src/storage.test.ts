import { beforeEach, expect, test } from "vitest";
import { addGoal, addHabit, emptyQuarter } from "./quarter";
import { emptyState, loadState, saveState, STORAGE_KEY } from "./storage";

beforeEach(() => localStorage.clear());

test("empty when nothing stored", () => {
  expect(loadState()).toEqual(emptyState());
});

test("round-trips state", () => {
  const q = addHabit(addGoal({ ...emptyQuarter(), theme: "Focus" }, "g"), "h");
  const state = { version: 1 as const, quarters: { "2027-Q1": q } };
  saveState(state);
  expect(loadState()).toEqual(state);
});

test.each([
  ["invalid json", "{nope"],
  ["json null", "null"],
  ["wrong version", JSON.stringify({ version: 2, quarters: {} })],
  ["bad quarters", JSON.stringify({ version: 1, quarters: [] })],
])("falls back to empty on %s", (_, raw) => {
  localStorage.setItem(STORAGE_KEY, raw);
  expect(loadState()).toEqual(emptyState());
});

test("sanitizes malformed quarters, goals and habits", () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      quarters: {
        "bad-key": { theme: "x" },
        "2027-Q2": "nope",
        "2027-Q1": {
          theme: 5,
          goals: [{ id: "a", title: "ok", progress: 900, done: true }, { title: "no id" }, 3],
          habits: [{ id: "h", name: "n", target: 50, weeks: [1, "x", 99] }, { name: "no id" }],
          wins: "w",
        },
      },
    }),
  );
  const q = loadState().quarters;
  expect(Object.keys(q)).toEqual(["2027-Q1"]);
  expect(q["2027-Q1"].theme).toBe("");
  expect(q["2027-Q1"].wins).toBe("w");
  expect(q["2027-Q1"].goals).toEqual([{ id: "a", title: "ok", progress: 100, done: true }]);
  expect(q["2027-Q1"].habits).toHaveLength(1);
  expect(q["2027-Q1"].habits[0].target).toBe(7);
  expect(q["2027-Q1"].habits[0].weeks).toEqual([1, 0, 7, ...Array(10).fill(0)]);
});

test("tolerates non-array goals and missing weeks", () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      quarters: { "2027-Q1": { goals: "x", habits: [{ id: "h" }] } },
    }),
  );
  const q = loadState().quarters["2027-Q1"];
  expect(q.goals).toEqual([]);
  expect(q.habits[0].weeks).toHaveLength(13);
});
