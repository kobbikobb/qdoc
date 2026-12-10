import { describe, expect, test } from "vitest";
import { addGoal, addHabit, emptyQuarter } from "../quarter";
import { emptyState } from "../storage";
import { eventToKey } from "./keys";
import type { Tab } from "./cursor";
import { initVim, quarterOf, reduce, type Effect, type VimState } from "./reducer";

let n = 0;
function press(s: VimState, keys: string[]): { state: VimState; effects: Effect[] } {
  const effects: Effect[] = [];
  for (const key of keys) {
    const r = reduce(s, { type: "key", key, id: `id${n++}` });
    s = r.state;
    effects.push(...r.effects);
  }
  return { state: s, effects };
}
const run = (s: VimState, str: string) => press(s, str.split("")).state;
const esc = (s: VimState) => press(s, ["Escape"]).state;
const cmd = (s: VimState, text: string) => press(s, [":", ...text.split(""), "Enter"]);

// Rows: 0 theme, 1..goals goals, then habits, then wins and lessons.
function seeded(goals = 3, habits = 2, tab: Tab = "goals"): VimState {
  let q = emptyQuarter();
  for (let i = 0; i < goals; i++) q = addGoal(q, `g${i}`);
  for (let i = 0; i < habits; i++) q = addHabit(q, `h${i}`);
  return initVim({ version: 3, quarters: { "2027-Q1": q } }, "2027-Q1", tab);
}
// Types "x" into the goal being edited (the reducer leaves typing to the browser).
const fill = (s: VimState) =>
  reduce(s, {
    type: "update",
    fn: (q) => ({
      ...q,
      goals: q.goals.map((g, i) => (i === s.cursor.row - 1 ? { ...g, title: "x" } : g)),
    }),
  }).state;
const goal = (s: VimState, i: number) => quarterOf(s).goals[i];
const habit = (s: VimState, i: number) => quarterOf(s).habits[i];

describe("navigation", () => {
  test("j/k with counts and clamping stay inside the tab", () => {
    let s = run(seeded(), "j");
    expect(s.cursor.row).toBe(2);
    s = run(s, "5j");
    expect(s.cursor.row).toBe(3);
    s = run(s, "k");
    expect(s.cursor.row).toBe(2);
    expect(run(s, "9k").cursor.row).toBe(1);
  });

  test("arrows, h/l, 0, $ and cell clamping across rows", () => {
    let s = press(seeded(), ["ArrowDown", "ArrowRight", "ArrowRight"]).state;
    expect(s.cursor).toEqual({ row: 2, cell: 1 });
    s = press(s, ["ArrowLeft", "ArrowUp"]).state;
    expect(s.cursor).toEqual({ row: 1, cell: 0 });
    s = run(seeded(), "3$");
    expect(s.cursor).toEqual({ row: 4, cell: 14 });
    expect(run(s, "0").cursor.cell).toBe(0);
    expect(run(s, "hhh").cursor.cell).toBe(11);
    expect(run(run(s, "5j"), "l").cursor.row).toBe(5);
  });

  test("gg, G, counted G and gg are relative to the tab", () => {
    let s = run(seeded(), "G");
    expect(s.cursor.row).toBe(3);
    s = run(s, "gg");
    expect(s.cursor.row).toBe(1);
    expect(run(s, "5G").cursor.row).toBe(3);
    expect(run(s, "G5gg").cursor.row).toBe(3);
    expect(run(run(seeded(), "3"), "G").cursor.row).toBe(5);
    expect(run(run(seeded(), "4"), "G").cursor.row).toBe(7);
  });

  test("1-4 switch tabs and land on the tab's first row", () => {
    let s = run(seeded(), "4");
    expect(s).toMatchObject({ tab: "review", cursor: { row: 6, cell: 0 } });
    s = run(s, "3");
    expect(s).toMatchObject({ tab: "habits", cursor: { row: 4 } });
    s = run(s, "1");
    expect(s).toMatchObject({ tab: "theme", cursor: { row: 0 } });
    expect(run(s, "j").cursor.row).toBe(0);
    expect(run(s, "2")).toMatchObject({ tab: "goals", cursor: { row: 1 } });
  });

  test("digits extend a pending count instead of switching tabs; 0 never switches", () => {
    let s = run(seeded(), "5");
    expect(s.pending).toBe("5");
    s = run(s, "1");
    expect(s).toMatchObject({ pending: "51", tab: "goals" });
    expect(run(s, "j").cursor.row).toBe(3);
    expect(run(seeded(), "0")).toMatchObject({ tab: "goals", pending: "" });
    expect(run(seeded(), "5").tab).toBe("goals");
  });

  test("]] and [[ move to the next / previous tab without wrapping", () => {
    let s = run(seeded(), "]]");
    expect(s).toMatchObject({ tab: "habits", cursor: { row: 4 } });
    s = run(s, "]]]]");
    expect(s.tab).toBe("review");
    expect(run(s, "[[").tab).toBe("habits");
    expect(run(run(s, "[["), "[[[[[[").tab).toBe("theme");
    expect(run(seeded(), "5]]").tab).toBe("review");
    expect(run(seeded(), "5[[").tab).toBe("theme");
  });

  test("empty tabs have no rows: movement and actions are no-ops, o adds", () => {
    const s = seeded(0, 0);
    expect(s.cursor).toEqual({ row: 1, cell: 0 });
    for (const k of ["j", "l", "$", "G", "x", "i", "dd", "+"]) {
      expect(run(s, k).cursor.row).toBe(1);
      expect(run(s, k).mode).toBe("normal");
    }
    expect(run(s, "x").message).toMatch(/Nothing/);
    expect(run(s, "i").message).toMatch(/Nothing/);
    expect(run(s, "Enter".slice(0, 0) + "o")).toMatchObject({ mode: "insert", tab: "goals" });
    expect(quarterOf(run(run(s, "3"), "O")).habits).toHaveLength(1);
  });

  test("tab switching survives a quarter change and clamps on delete", () => {
    expect(run(run(seeded(), "3"), "gt")).toMatchObject({ tab: "habits", key: "2027-Q2" });
    expect(run(run(seeded(), "3"), "gt").cursor.row).toBe(1);
    const s = run(run(seeded(), "3"), "dddd");
    expect(quarterOf(s).habits).toHaveLength(0);
    expect(s.cursor.row).toBe(4);
  });

  test("gt, gT, counts and T switch quarters", () => {
    let s = run(seeded(), "gt");
    expect(s.key).toBe("2027-Q2");
    s = run(s, "5gt");
    expect(s.key).toBe("2028-Q3");
    s = run(s, "gT");
    expect(s.key).toBe("2028-Q2");
    expect(run(s, "T").key).toBe("2027-Q1");
  });

  test("pending is shown and cancelled by Escape or an unknown key", () => {
    const s = run(seeded(), "5d");
    expect(s.pending).toBe("5d");
    expect(run(s, "z").pending).toBe("");
    expect(esc(s).pending).toBe("");
    expect(run(seeded(), "56").pending).toBe("56");
    expect(run(seeded(), "gx").pending).toBe("");
  });
});

describe("editing", () => {
  test("i, a, Enter and cc enter INSERT on text cells only; Esc leaves", () => {
    for (const k of ["i", "a", "Enter", "cc"]) {
      const s = press(run(seeded(), "1"), k === "Enter" ? ["Enter"] : k.split("")).state;
      expect(s.mode).toBe("insert");
      expect(esc(s).mode).toBe("normal");
      expect(press(s, ["ctrl-["]).state.mode).toBe("normal");
    }
    const week = run(seeded(), "3lll");
    expect(run(week, "i").mode).toBe("normal");
    expect(run(week, "i").message).toMatch(/text/);
    expect(run(seeded(), "i")).toMatchObject({ mode: "insert", cursor: { row: 1, cell: 1 } });
  });

  test("INSERT ignores everything but Esc and does not claim keys", () => {
    const s = run(seeded(), "i");
    const r = reduce(s, { type: "key", key: "j", id: "x" });
    expect(r.handled).toBe(false);
    expect(r.state).toBe(s);
    expect(reduce(s, { type: "key", key: "Escape", id: "x" }).handled).toBe(true);
  });

  test("o and O add goals and habits and enter INSERT on the title", () => {
    let s = run(seeded(), "o");
    expect(quarterOf(s).goals.map((g) => g.id)).toEqual(["g0", expect.any(String), "g1", "g2"]);
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 2, cell: 1 } });
    s = run(esc(fill(s)), "O");
    expect(quarterOf(s).goals).toHaveLength(5);
    expect(s.cursor.row).toBe(2);
    expect(quarterOf(s).goals[1].id).not.toBe("g0");

    s = run(run(seeded(), "3"), "o");
    expect(quarterOf(s).habits.map((h) => h.id)).toEqual(["h0", expect.any(String), "h1"]);
    expect(s.cursor.row).toBe(5);
  });

  test("Esc on a fresh blank row removes it without touching undo; a filled one stays", () => {
    const before = seeded();
    const added = run(before, "o");
    const gone = esc(added);
    expect(quarterOf(gone)).toEqual(quarterOf(before));
    expect(gone).toMatchObject({ mode: "normal", past: before.past, future: [] });
    expect(gone.message).toBe("Empty goal removed");
    const habitGone = esc(run(seeded(3, 2, "habits"), "o"));
    expect(quarterOf(habitGone).habits).toHaveLength(2);
    const id = quarterOf(added).goals[1].id;
    const reducedToBlank = reduce(added, {
      type: "update",
      fn: (q) => ({ ...q, goals: q.goals.map((g) => (g.id === id ? { ...g, title: "x" } : g)) }),
    }).state;
    expect(quarterOf(esc(reducedToBlank)).goals).toHaveLength(4);
    // moving away with Ctrl+Down keeps the blank row (it is skipped on export)
    const moved = press(added, ["ctrl-ArrowDown"]).state;
    expect(quarterOf(esc(moved)).goals).toHaveLength(4);
  });

  test("focusing the field already being edited keeps the fresh row", () => {
    const added = run(seeded(), "o");
    const again = reduce(added, { type: "focus", row: 2, cell: 1, text: true }).state;
    expect(again).toBe(added);
  });

  test("o on theme or review adds nothing", () => {
    for (const tab of ["1", "4"]) {
      const s = run(run(seeded(), tab), "o");
      expect(s.mode).toBe("normal");
      expect(s.message).toMatch(/Jump to Goals \(2\) or Habits \(3\)/);
      expect(quarterOf(s)).toEqual(quarterOf(seeded()));
    }
  });

  test("dd deletes goals/habits only, clamps the cursor, undo restores", () => {
    let s = run(seeded(), "dd");
    expect(quarterOf(s).goals.map((g) => g.id)).toEqual(["g1", "g2"]);
    expect(s.cursor.row).toBe(1);
    s = run(s, "u");
    expect(quarterOf(s).goals).toHaveLength(3);
    s = run(s, "Gdd");
    expect(s.cursor.row).toBe(2);
    expect(run(run(s, "1"), "dd").message).toMatch(/Only goals/);
  });

  test("typing in INSERT is one undo step", () => {
    let s = run(seeded(), "i");
    s = reduce(s, { type: "update", fn: (q) => ({ ...q, theme: "a" }) }).state;
    s = reduce(s, { type: "update", fn: (q) => ({ ...q, theme: "ab" }) }).state;
    s = esc(s);
    expect(s.past).toHaveLength(1);
    s = run(s, "u");
    expect(quarterOf(s).theme).toBe("");
    s = press(s, ["ctrl-r"]).state;
    expect(quarterOf(s).theme).toBe("ab");
  });

  test("an INSERT without changes leaves history alone", () => {
    expect(esc(run(seeded(), "i")).past).toHaveLength(0);
  });
});

describe("INSERT navigation (Ctrl/Alt+Arrow)", () => {
  const nav = (s: VimState, ...keys: string[]) => press(s, keys).state;
  const key = (s: VimState, k: string) => reduce(s, { type: "key", key: k, id: "x" });

  test("Down/Up move between rows of the tab and stay in INSERT", () => {
    let s = nav(run(seeded(), "i"), "ctrl-ArrowDown");
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 2, cell: 1 } });
    s = nav(s, "alt-ArrowDown");
    expect(s.cursor).toEqual({ row: 3, cell: 1 });
    s = nav(s, "ctrl-ArrowUp");
    expect(s.cursor.row).toBe(2);
    const habits = nav(run(seeded(), "3i"), "alt-ArrowDown");
    expect(habits.cursor).toEqual({ row: 5, cell: 0 });
  });

  test("never crosses the tab edge: no-op and the key is left to the browser", () => {
    const first = run(seeded(), "i");
    const last = nav(run(seeded(), "Gi"));
    for (const [s, k] of [
      [first, "ctrl-ArrowUp"],
      [first, "alt-ArrowLeft"],
      [first, "ctrl-ArrowRight"],
      [last, "ctrl-ArrowDown"],
      [run(run(seeded(), "1"), "i"), "alt-ArrowDown"],
      [run(run(seeded(), "4"), "i"), "alt-ArrowUp"],
    ] as const) {
      const r = key(s, k);
      expect(r.handled).toBe(false);
      expect(r.state).toBe(s);
    }
    expect(key(run(seeded(), "j"), "ctrl-ArrowDown").handled).toBe(false);
  });

  test("Left/Right move between editable fields only", () => {
    let s = run(seeded(), "3i");
    s = nav(s, "ctrl-ArrowRight");
    expect(s.cursor).toEqual({ row: 4, cell: 1 });
    expect(key(s, "ctrl-ArrowRight").handled).toBe(false);
    expect(nav(s, "alt-ArrowLeft")).toMatchObject({ mode: "insert", cursor: { cell: 0 } });
  });

  test("review rows are reachable in INSERT", () => {
    const s = nav(run(run(seeded(), "4"), "i"), "ctrl-ArrowDown");
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 7, cell: 0 } });
  });

  test("moving saves the edit as exactly one undo step and keeps INSERT", () => {
    let s = run(seeded(), "i");
    s = reduce(s, { type: "update", fn: (q) => ({ ...q, theme: "a" }) }).state;
    s = nav(s, "ctrl-ArrowDown");
    expect(s.mode).toBe("insert");
    expect(s.past).toHaveLength(1);
    s = reduce(s, { type: "update", fn: (q) => ({ ...q, wins: "w" }) }).state;
    s = esc(nav(s, "ctrl-ArrowDown"));
    expect(s.past).toHaveLength(2);
    expect(s.mode).toBe("normal");
  });
});

describe("actions", () => {
  test("x and Space cycle goal status; counts and Enter on the status cell too", () => {
    let s = run(seeded(), "x");
    expect(goal(s, 0).status).toBe("in-progress");
    s = run(s, " ");
    expect(goal(s, 0).status).toBe("done");
    expect(goal(run(s, "x"), 0).status).toBe("not-started");
    expect(goal(run(s, "5x"), 0).status).toBe("in-progress");
    s = press(s, ["Enter"]).state;
    expect(goal(s, 0).status).toBe("not-started");
    expect(run(run(seeded(), "1"), "x").message).toMatch(/Nothing/);
  });

  test("x cycles habit week cells, honours counts and wraps at the target", () => {
    let s = run(seeded(), "3lll");
    s = run(s, "x");
    expect(habit(s, 0).weeks[1]).toBe(1);
    expect(habit(run(s, "5x"), 0).weeks[1]).toBe(2);
    expect(habit(run(s, "7x"), 0).weeks[1]).toBe(0);
    s = run(s, "hhx");
    expect(s.message).toMatch(/Nothing/);
  });

  test("+ and - do nothing on goals", () => {
    const s = run(seeded(), "+");
    expect(s.message).toMatch(/Nothing/);
    expect(goal(s, 0)).toEqual(goal(seeded(), 0));
    expect(run(seeded(), "-").message).toMatch(/Nothing/);
  });

  test("+ and - change the habit target 1..7 and clamp weeks", () => {
    let s = run(seeded(), "3lll");
    s = run(s, "7x");
    s = run(s, "hhh");
    s = run(s, "+");
    expect(habit(s, 0).target).toBe(4);
    s = run(s, "9+");
    expect(habit(s, 0).target).toBe(7);
    s = run(s, "5-");
    expect(habit(s, 0).target).toBe(2);
    expect(habit(s, 0).weeks[1]).toBe(2);
    expect(habit(run(s, "9-"), 0).target).toBe(1);
    expect(run(s, "lll+").message).toMatch(/Nothing/);
  });
});

describe("undo/redo", () => {
  test("counts, bounded history, redo cleared by new edits", () => {
    let s = run(seeded(), "xx");
    expect(goal(s, 0).status).toBe("done");
    s = run(s, "5u");
    expect(goal(s, 0).status).toBe("not-started");
    s = press(s, ["ctrl-r"]).state;
    expect(goal(s, 0).status).toBe("in-progress");
    s = run(s, "x");
    expect(s.future).toHaveLength(0);
    expect(run(run(s, "9u"), "u").message).toMatch(/oldest/);
    expect(press(s, ["ctrl-r"]).state.message).toMatch(/newest/);

    let big = seeded();
    for (let i = 0; i < 130; i++) big = run(big, "x");
    expect(big.past).toHaveLength(100);
  });

  test("undo clamps the cursor when rows disappear", () => {
    let s = esc(run(run(seeded(), "3"), "o"));
    s = run(s, "Gu");
    expect(s.cursor.row).toBe(5);
  });
});

describe("command line and help", () => {
  test("`:export` and `:w` emit an export effect; Esc/Backspace cancel", () => {
    for (const c of ["export", "w"]) {
      const { state, effects } = cmd(seeded(), c);
      expect(effects).toEqual([{ type: "export" }]);
      expect(state.mode).toBe("normal");
    }
    const typing = run(seeded(), ":ex");
    expect(typing).toMatchObject({ mode: "command", command: "ex" });
    expect(esc(typing)).toMatchObject({ mode: "normal", command: "" });
    expect(press(typing, ["Backspace"]).state.command).toBe("e");
    expect(press(run(seeded(), ":"), ["Backspace"]).state.mode).toBe("normal");
    expect(press(run(seeded(), ":"), ["ArrowUp"]).state.mode).toBe("command");
  });

  test("`:export json` and `:import` emit effects; replace swaps data and clears history", () => {
    expect(cmd(seeded(), "export json").effects).toEqual([{ type: "export-json" }]);
    expect(cmd(seeded(), "import").effects).toEqual([{ type: "import" }]);
    let s = run(run(seeded(), "x"), "i");
    s = reduce(s, { type: "replace", data: emptyState() }).state;
    expect(s).toMatchObject({ mode: "normal", past: [], future: [] });
    expect(quarterOf(s).goals).toHaveLength(0);
  });

  test("`:carry` copies open goals and habits from the previous quarter, undoable", () => {
    let q = addHabit(addGoal(addGoal(emptyQuarter(), "a"), "b"), "h");
    q = {
      ...q,
      goals: q.goals.map((g, i) => ({ ...g, status: i ? ("done" as const) : g.status })),
    };
    const s0 = initVim({ version: 3, quarters: { "2026-Q4": q } }, "2027-Q1");
    const { state } = cmd(s0, "carry");
    expect(quarterOf(state).goals).toHaveLength(1);
    expect(quarterOf(state).habits).toHaveLength(1);
    expect(state.message).toContain("from Q4 2026");
    expect(quarterOf(run(state, "u")).goals).toHaveLength(0);
    expect(cmd(state, "carry").state.message).toContain("Carried");
    expect(cmd(seeded(), "carry").state.message).toBe("Nothing to carry over from Q4 2026");
    const viaAction = reduce(s0, { type: "carry", id: "z" }).state;
    expect(quarterOf(viaAction).goals).toHaveLength(1);
  });

  test(":help, :goal, :habit, empty and unknown commands", () => {
    expect(cmd(seeded(), "help").state.help).toBe(true);
    expect(quarterOf(cmd(seeded(), "goal").state).goals).toHaveLength(4);
    const h = cmd(seeded(), "habit").state;
    expect(quarterOf(h).habits).toHaveLength(3);
    expect(h.mode).toBe("insert");
    expect(cmd(seeded(), "").state.mode).toBe("normal");
    expect(cmd(seeded(), "nope").state.message).toBe("Not a command: nope");
  });

  test("? toggles help, which swallows keys until closed", () => {
    const s = run(seeded(), "?");
    expect(s.help).toBe(true);
    expect(run(s, "j").cursor.row).toBe(1);
    expect(run(s, "?").help).toBe(false);
    expect(esc(s).help).toBe(false);
  });
});

describe("mouse actions", () => {
  test("focus on a text field enters INSERT at that cell; blur leaves it", () => {
    const start = reduce(seeded(), { type: "tab", tab: "habits" }).state;
    let s = reduce(start, { type: "focus", row: 5, cell: 0, text: true }).state;
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 5, cell: 0 } });
    s = reduce(s, { type: "focus", row: 4, cell: 3, text: false }).state;
    expect(s).toMatchObject({ mode: "normal", cursor: { row: 4, cell: 3 } });
    s = reduce(s, { type: "focus", row: 4, cell: 0, text: true }).state;
    expect(reduce(s, { type: "blur" }).state.mode).toBe("normal");
    expect(reduce(seeded(), { type: "blur" }).state.mode).toBe("normal");
  });

  test("clicking a tab saves an INSERT edit and switches", () => {
    let s = run(seeded(), "i");
    s = reduce(s, { type: "update", fn: (q) => ({ ...q, theme: "a" }) }).state;
    s = reduce(s, { type: "tab", tab: "review" }).state;
    expect(s).toMatchObject({ mode: "normal", tab: "review", cursor: { row: 6 } });
    expect(s.past).toHaveLength(1);
  });

  test("update outside INSERT is undoable; goto switches quarter", () => {
    let s = reduce(seeded(), { type: "update", fn: (q) => ({ ...q, theme: "x" }) }).state;
    expect(run(s, "u").past).toHaveLength(0);
    s = reduce(s, { type: "goto", key: "2028-Q1" }).state;
    expect(quarterOf(s)).toEqual(emptyQuarter());
    expect(
      reduce(initVim(emptyState(), "2027-Q1"), { type: "goto", key: "2027-Q2" }).state.key,
    ).toBe("2027-Q2");
  });
});

describe("eventToKey", () => {
  test("passes plain keys, drops browser/OS shortcuts", () => {
    expect(eventToKey({ key: "j" })).toBe("j");
    expect(eventToKey({ key: "G", shiftKey: true })).toBe("G");
    expect(eventToKey({ key: "Escape" })).toBe("Escape");
    expect(eventToKey({ key: " " })).toBe(" ");
    expect(eventToKey({ key: "r", ctrlKey: true })).toBe("ctrl-r");
    expect(eventToKey({ key: "[", ctrlKey: true })).toBe("ctrl-[");
    expect(eventToKey({ key: "R", ctrlKey: true, shiftKey: true })).toBeNull();
    expect(eventToKey({ key: "c", ctrlKey: true })).toBeNull();
    expect(eventToKey({ key: "r", metaKey: true })).toBeNull();
    expect(eventToKey({ key: "d", altKey: true })).toBeNull();
    expect(eventToKey({ key: "ArrowDown", ctrlKey: true })).toBe("ctrl-ArrowDown");
    expect(eventToKey({ key: "ArrowLeft", altKey: true })).toBe("alt-ArrowLeft");
    expect(eventToKey({ key: "ArrowLeft", altKey: true, shiftKey: true })).toBeNull();
    expect(eventToKey({ key: "ArrowLeft", ctrlKey: true, altKey: true })).toBeNull();
    expect(eventToKey({ key: "ArrowLeft", metaKey: true })).toBeNull();
    expect(eventToKey({ key: "j", ctrlKey: true })).toBe("ctrl-ArrowDown");
    expect(eventToKey({ key: "k", ctrlKey: true })).toBe("ctrl-ArrowUp");
    expect(eventToKey({ key: "h", ctrlKey: true })).toBe("ctrl-ArrowLeft");
    expect(eventToKey({ key: "l", ctrlKey: true })).toBe("ctrl-ArrowRight");
    expect(eventToKey({ key: "∆", code: "KeyJ", altKey: true })).toBe("alt-ArrowDown");
    expect(eventToKey({ key: "l", code: "KeyL", altKey: true })).toBe("alt-ArrowRight");
    expect(eventToKey({ key: "J", ctrlKey: true, shiftKey: true })).toBeNull();
    expect(eventToKey({ key: "j", ctrlKey: true, altKey: true })).toBeNull();
    expect(eventToKey({ key: "Tab" })).toBeNull();
    expect(eventToKey({ key: "Shift" })).toBeNull();
  });
});

describe("keyboard polish", () => {
  test("unknown keys and prefix mismatches say so; ZZ, :wq and :q", () => {
    expect(run(seeded(), "Q").message).toBe("Unknown key: Q — ? for help");
    expect(run(seeded(), "gx").message).toBe("Unknown key: gx — ? for help");
    expect(run(run(seeded(), "Q"), "j").message).toBe("");
    expect(press(seeded(), ["Shift"]).state.message).toBe("");
    const zz = press(seeded(), ["Z", "Z"]);
    expect(zz.effects).toEqual([{ type: "export" }]);
    expect(zz.state.message).toBe("Exported qdoc-2027-Q1.md");
    expect(cmd(seeded(), "wq").effects).toEqual([{ type: "export" }]);
    expect(cmd(seeded(), "q")).toMatchObject({
      effects: [],
      state: { message: "Nothing to quit — data is saved automatically" },
    });
  });

  test("dot repeats x, Space, + and - with their count; a new count overrides", () => {
    expect(run(seeded(), ".").message).toBe("Nothing to repeat");
    let s = run(seeded(), "x");
    s = run(s, ".");
    expect(goal(s, 0).status).toBe("done");
    let h = run(seeded(3, 2, "habits"), "$");
    h = run(h, "3x");
    h = run(h, ".");
    expect(habit(h, 0).weeks[12]).toBe(0);
    let t = run(seeded(3, 2, "habits"), "l");
    t = run(t, "+");
    t = run(t, "5.");
    expect(habit(t, 0).target).toBe(7);
    t = run(run(t, "5-"), ".");
    expect(habit(t, 0).target).toBe(1);
    const sp = run(run(seeded(), " "), ".");
    expect(goal(sp, 0).status).toBe("done");
    expect(run(sp, "j").lastAct).toEqual({ key: " ", count: 1 });
  });

  test("w and b step through cells and across rows", () => {
    let s = run(seeded(), "w");
    expect(s.cursor).toEqual({ row: 1, cell: 1 });
    s = run(s, "w");
    expect(s.cursor).toEqual({ row: 2, cell: 0 });
    s = run(s, "b");
    expect(s.cursor).toEqual({ row: 1, cell: 1 });
    expect(run(seeded(), "b").cursor).toEqual({ row: 1, cell: 0 });
    expect(run(run(seeded(), "G"), "w").cursor).toEqual({ row: 3, cell: 1 });
    expect(run(seeded(0, 0), "w").cursor.row).toBe(1);
    expect(run(seeded(), "5w").cursor).toEqual({ row: 3, cell: 1 });
  });

  test("yy / p duplicates a goal or habit below; habit weeks are cleared", () => {
    expect(run(seeded(), "p").message).toMatch(/Nothing yanked/);
    let s = run(run(seeded(), "Gx"), "yy");
    expect(s.message).toMatch(/Yanked goal/);
    s = run(s, "p");
    expect(quarterOf(s).goals.map((g) => g.status)).toEqual([
      "not-started",
      "not-started",
      "in-progress",
      "in-progress",
    ]);
    expect(s.cursor.row).toBe(4);
    expect(run(s, "u").mode).toBe("normal");
    let h = run(seeded(3, 2, "habits"), "$x");
    h = run(h, "yy");
    expect(h.message).toMatch(/Yanked habit/);
    h = run(h, "p");
    expect(quarterOf(h).habits).toHaveLength(3);
    expect(habit(h, 1).weeks.every((w) => w === 0)).toBe(true);
    expect(habit(h, 1).name).toBe(habit(h, 0).name);
    expect(run(run(seeded(), "1"), "yy").message).toMatch(/Only goals and habits/);
    const pastedAtEnd = run(run(run(seeded(), "yy"), "3"), "p");
    expect(quarterOf(pastedAtEnd).habits).toHaveLength(2);
    const onThemeTab = run(run(run(seeded(), "yy"), "1"), "p");
    expect(quarterOf(onThemeTab).goals).toHaveLength(4);
  });

  test("deleting reports how to undo", () => {
    expect(run(seeded(), "dd").message).toBe("Deleted goal — u to undo");
    expect(run(seeded(3, 2, "habits"), "dd").message).toBe("Deleted habit — u to undo");
    expect(run(run(seeded(), "1"), "dd").message).toMatch(/Only goals/);
  });
});
