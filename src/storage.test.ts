import { beforeEach, expect, test, vi } from "vitest";
import { addGoal, addHabit, emptyQuarter } from "./quarter";
import {
  emptyState,
  loadFlag,
  loadInitialState,
  saveFlag,
  loadState,
  parseState,
  loadTab,
  saveState,
  saveTab,
  STORAGE_KEY,
  TAB_KEY,
} from "./storage";

beforeEach(() => localStorage.clear());

test("empty when nothing stored", () => {
  expect(loadState()).toEqual(emptyState());
});

test("round-trips state", () => {
  const q = addHabit(addGoal({ ...emptyQuarter(), theme: "Focus" }, "g"), "h");
  const state = { version: 3 as const, quarters: { "2027-Q1": q } };
  saveState(state);
  expect(loadState()).toEqual(state);
});

test.each([
  ["invalid json", "{nope"],
  ["json null", "null"],
  ["wrong version", JSON.stringify({ version: 4, quarters: {} })],
  ["bad quarters", JSON.stringify({ version: 2, quarters: [] })],
  ["bad v1 quarters", JSON.stringify({ version: 1, quarters: [] })],
])("falls back to empty on %s", (_, raw) => {
  localStorage.setItem(STORAGE_KEY, raw);
  expect(loadState()).toEqual(emptyState());
});

test("sanitizes malformed quarters, goals and habits", () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 2,
      quarters: {
        "bad-key": { theme: "x" },
        "2027-Q2": "nope",
        "2027-Q1": {
          theme: 5,
          goals: [
            { id: "a", title: "ok", status: "done" },
            { id: "b", status: "weird" },
            { title: "no id" },
            3,
          ],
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
  expect(q["2027-Q1"].goals).toEqual([
    { id: "a", title: "ok", status: "done" },
    { id: "b", title: "", status: "not-started" },
  ]);
  expect(q["2027-Q1"].habits).toHaveLength(1);
  expect(q["2027-Q1"].habits[0].target).toBe(7);
  expect(q["2027-Q1"].habits[0].weeks).toEqual([1, 0, 7, ...Array(10).fill(0)]);
});

test("tolerates non-array goals and missing weeks", () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 2,
      quarters: { "2027-Q1": { goals: "x", habits: [{ id: "h" }] } },
    }),
  );
  const q = loadState().quarters["2027-Q1"];
  expect(q.goals).toEqual([]);
  expect(q.habits[0].weeks).toHaveLength(13);
});

test("migrates a v1 fixture to v3 in place, preserving everything else", () => {
  const weeks = [3, 2, ...Array(11).fill(0)];
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      quarters: {
        "2026-Q4": {
          theme: "Focus",
          goals: [
            { id: "a", title: "Finished", progress: 100, done: true },
            { id: "b", title: "Flagged done", progress: 20, done: true },
            { id: "c", title: "Started", progress: 40, done: false },
            { id: "d", title: "Idle", progress: 0, done: false },
            { id: "e", title: "Garbage", progress: "x" },
            "junk",
          ],
          habits: [{ id: "h", name: "Gym", target: 3, weeks }],
          wins: "W",
          lessons: "L",
        },
      },
    }),
  );
  const migrated = loadState();
  expect(migrated.version).toBe(3);
  expect(migrated.quarters["2026-Q4"]).toEqual({
    theme: "Focus",
    goals: [
      { id: "a", title: "Finished", status: "done" },
      { id: "b", title: "Flagged done", status: "done" },
      { id: "c", title: "Started", status: "in-progress" },
      { id: "d", title: "Idle", status: "not-started" },
      { id: "e", title: "Garbage", status: "not-started" },
    ],
    habits: [{ id: "h", name: "Gym", target: 3, weeks }],
    wins: "W",
    lessons: "L",
  });
  saveState(migrated);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(3);
  expect(loadState()).toEqual(migrated);
});

test("migrates a v2 fixture to v3 by discarding goal targets only", () => {
  const weeks = [1, ...Array(12).fill(0)];
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 2,
      quarters: {
        "2026-Q4": {
          theme: "T",
          goals: [
            { id: "a", title: "Run", target: "10k", status: "in-progress" },
            { id: "b", title: "Save", target: "", status: "done" },
          ],
          habits: [{ id: "h", name: "Gym", target: 2, weeks }],
          wins: "W",
          lessons: "L",
        },
      },
    }),
  );
  const migrated = loadState();
  expect(migrated.version).toBe(3);
  expect(migrated.quarters["2026-Q4"]).toEqual({
    theme: "T",
    goals: [
      { id: "a", title: "Run", status: "in-progress" },
      { id: "b", title: "Save", status: "done" },
    ],
    habits: [{ id: "h", name: "Gym", target: 2, weeks }],
    wins: "W",
    lessons: "L",
  });
});

test("remembers the active tab and falls back to goals", () => {
  expect(loadTab()).toBe("goals");
  saveTab("review");
  expect(loadTab()).toBe("review");
  localStorage.setItem(TAB_KEY, "nope");
  expect(loadTab()).toBe("goals");
});

test("saveState reports failure instead of throwing", () => {
  const full = {
    setItem: () => {
      throw new Error("quota");
    },
  } as unknown as Storage;
  expect(saveState(emptyState(), full)).toBe(false);
  expect(saveState(emptyState())).toBe(true);
  expect(() => saveTab("goals", full)).not.toThrow();
});

test("unreadable data is copied aside, not lost", () => {
  localStorage.setItem(STORAGE_KEY, "{nope");
  const { state, notice } = loadInitialState(localStorage, 42);
  expect(state).toEqual(emptyState());
  expect(notice).toContain("qdoc:state:corrupt-42");
  expect(localStorage.getItem("qdoc:state:corrupt-42")).toBe("{nope");
  expect(localStorage.getItem(STORAGE_KEY)).toBe("{nope");
});

test("initial load: nothing stored or valid data gives no notice; failed copy is reported", () => {
  expect(loadInitialState().notice).toBe("");
  saveState(emptyState());
  expect(loadInitialState().notice).toBe("");
  localStorage.setItem(STORAGE_KEY, "{nope");
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  expect(loadInitialState().notice).toContain("no copy");
  spy.mockRestore();
});

test("parseState validates backups", () => {
  expect(parseState("{nope")).toBeNull();
  expect(
    parseState(JSON.stringify({ version: 3, quarters: { "2027-Q1": { theme: "x" } } }))?.quarters[
      "2027-Q1"
    ].theme,
  ).toBe("x");
});

test("loading survives a throwing storage", () => {
  const broken = {
    getItem: () => {
      throw new Error("denied");
    },
  } as unknown as Storage;
  expect(loadState(broken)).toEqual(emptyState());
});

test("flags persist and tolerate a broken storage", () => {
  expect(loadFlag("qdoc:x")).toBe(false);
  saveFlag("qdoc:x");
  expect(loadFlag("qdoc:x")).toBe(true);
  const broken = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("denied");
    },
  } as unknown as Storage;
  expect(loadFlag("qdoc:x", broken)).toBe(false);
  expect(() => saveFlag("qdoc:x", broken)).not.toThrow();
});
