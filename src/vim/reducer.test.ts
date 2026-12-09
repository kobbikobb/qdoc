import { describe, expect, test } from "vitest";
import { addGoal, addHabit, emptyQuarter } from "../quarter";
import { emptyState } from "../storage";
import { eventToKey } from "./keys";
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
function seeded(goals = 3, habits = 2): VimState {
  let q = emptyQuarter();
  for (let i = 0; i < goals; i++) q = addGoal(q, `g${i}`);
  for (let i = 0; i < habits; i++) q = addHabit(q, `h${i}`);
  return initVim({ version: 2, quarters: { "2027-Q1": q } }, "2027-Q1");
}
const goal = (s: VimState, i: number) => quarterOf(s).goals[i];
const habit = (s: VimState, i: number) => quarterOf(s).habits[i];

describe("navigation", () => {
  test("j/k with counts and clamping, document order", () => {
    let s = run(seeded(), "3j");
    expect(s.cursor.row).toBe(3);
    s = run(s, "j");
    expect(s.cursor.row).toBe(4);
    s = run(s, "99j");
    expect(s.cursor.row).toBe(7);
    s = run(s, "kk");
    expect(s.cursor.row).toBe(5);
    expect(run(s, "99k").cursor.row).toBe(0);
  });

  test("arrows, h/l, 0, $ and cell clamping across rows", () => {
    let s = press(seeded(), ["ArrowDown", "ArrowDown"]).state;
    s = run(s, "2l");
    expect(s.cursor).toEqual({ row: 2, cell: 2 });
    s = press(s, ["ArrowRight"]).state;
    expect(s.cursor.cell).toBe(2);
    s = press(s, ["ArrowLeft", "ArrowUp"]).state;
    expect(s.cursor).toEqual({ row: 1, cell: 1 });
    s = run(s, "3j$");
    expect(s.cursor).toEqual({ row: 4, cell: 14 });
    expect(run(s, "0").cursor.cell).toBe(0);
    expect(run(s, "hhh").cursor.cell).toBe(11);
  });

  test("gg, G, counted G and gg", () => {
    let s = run(seeded(), "G");
    expect(s.cursor.row).toBe(7);
    s = run(s, "gg");
    expect(s.cursor.row).toBe(0);
    expect(run(s, "4G").cursor.row).toBe(3);
    expect(run(s, "G3gg").cursor.row).toBe(2);
  });

  test("section jumps ]] and [[", () => {
    let s = run(seeded(), "]]");
    expect(s.cursor.row).toBe(1);
    s = run(s, "]]");
    expect(s.cursor.row).toBe(4);
    s = run(s, "]]");
    expect(s.cursor.row).toBe(6);
    expect(run(s, "]]").cursor.row).toBe(7);
    expect(run(s, "[[").cursor.row).toBe(4);
    expect(run(run(s, "j"), "[[").cursor.row).toBe(6);
    expect(run(seeded(0, 0), "]]").cursor.row).toBe(1);
    expect(run(run(seeded(), "jj"), "[[").cursor.row).toBe(1);
    expect(run(seeded(), "[[").cursor.row).toBe(0);
  });

  test("gt, gT, counts and T switch quarters", () => {
    let s = run(seeded(), "gt");
    expect(s.key).toBe("2027-Q2");
    s = run(s, "2gt");
    expect(s.key).toBe("2027-Q4");
    s = run(s, "gT");
    expect(s.key).toBe("2027-Q3");
    expect(run(s, "T").key).toBe("2027-Q1");
    expect(run(run(s, "gt"), "j").cursor.row).toBe(1);
  });

  test("pending is shown and cancelled by Escape or an unknown key", () => {
    const s = run(seeded(), "3d");
    expect(s.pending).toBe("3d");
    expect(run(s, "z").pending).toBe("");
    expect(esc(s).pending).toBe("");
    expect(run(seeded(), "12").pending).toBe("12");
    expect(run(seeded(), "gx").pending).toBe("");
  });
});

describe("editing", () => {
  test("i, a, Enter and cc enter INSERT on text cells only; Esc leaves", () => {
    for (const k of ["i", "a", "Enter", "cc"]) {
      const s = press(seeded(), k === "Enter" ? ["Enter"] : k.split("")).state;
      expect(s.mode).toBe("insert");
      expect(esc(s).mode).toBe("normal");
      expect(press(s, ["ctrl-["]).state.mode).toBe("normal");
    }
    const week = run(seeded(), "4jlll");
    expect(run(week, "i").mode).toBe("normal");
    expect(run(week, "i").message).toMatch(/text/);
    expect(run(seeded(), "ji")).toMatchObject({ mode: "insert", cursor: { row: 1, cell: 1 } });
  });

  test("INSERT ignores everything but Esc and does not claim keys", () => {
    const s = run(seeded(), "i");
    const r = reduce(s, { type: "key", key: "j", id: "x" });
    expect(r.handled).toBe(false);
    expect(r.state).toBe(s);
    expect(reduce(s, { type: "key", key: "Escape", id: "x" }).handled).toBe(true);
  });

  test("o and O add goals and habits and enter INSERT on the title", () => {
    let s = run(seeded(), "jo");
    expect(quarterOf(s).goals.map((g) => g.id)).toEqual(["g0", expect.any(String), "g1", "g2"]);
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 2, cell: 1 } });
    s = run(esc(s), "O");
    expect(quarterOf(s).goals).toHaveLength(5);
    expect(s.cursor.row).toBe(2);
    expect(quarterOf(s).goals[1].id).not.toBe("g0");

    s = run(seeded(), "4jo");
    expect(quarterOf(s).habits.map((h) => h.id)).toEqual(["h0", expect.any(String), "h1"]);
    expect(s.cursor.row).toBe(5);
  });

  test("o on theme adds the first goal; o on review adds a habit at the end", () => {
    const s = run(seeded(), "o");
    expect(quarterOf(s).goals[0].id).not.toBe("g0");
    expect(s.cursor.row).toBe(1);
    expect(quarterOf(run(seeded(0, 0), "Go")).habits).toHaveLength(1);
  });

  test("dd deletes goals/habits only, clamps the cursor, undo restores", () => {
    let s = run(seeded(), "jdd");
    expect(quarterOf(s).goals.map((g) => g.id)).toEqual(["g1", "g2"]);
    expect(s.cursor.row).toBe(1);
    s = run(s, "u");
    expect(quarterOf(s).goals).toHaveLength(3);
    s = run(s, "3jdddd");
    expect(quarterOf(s).habits).toHaveLength(0);
    expect(run(s, "dd").message).toMatch(/Only goals/);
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

  test("Down/Up move between rows and stay in INSERT on the first field", () => {
    let s = nav(run(seeded(), "i"), "ctrl-ArrowDown");
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 1, cell: 1 } });
    s = nav(s, "alt-ArrowDown", "alt-ArrowDown", "alt-ArrowDown");
    expect(s.cursor).toEqual({ row: 4, cell: 0 });
    s = nav(s, "ctrl-ArrowUp");
    expect(s.cursor).toEqual({ row: 3, cell: 1 });
    const last = nav(run(seeded(), "Gi"), "ctrl-ArrowDown");
    expect(last.cursor.row).toBe(7);
  });

  test("Left/Right move between editable fields only", () => {
    let s = run(seeded(), "ji");
    s = nav(s, "ctrl-ArrowRight");
    expect(s.cursor).toEqual({ row: 1, cell: 2 });
    expect(nav(s, "ctrl-ArrowRight").cursor.cell).toBe(2);
    expect(nav(s, "alt-ArrowLeft").cursor.cell).toBe(1);
    expect(nav(nav(s, "alt-ArrowLeft"), "alt-ArrowLeft").cursor.cell).toBe(1); // status is not editable
    s = run(seeded(), "4ji");
    expect(nav(s, "alt-ArrowRight")).toMatchObject({ mode: "insert", cursor: { cell: 1 } });
  });

  test("no target means no-op and the key is left to the browser", () => {
    const s = run(seeded(), "i");
    for (const k of ["ctrl-ArrowUp", "alt-ArrowLeft"]) {
      const r = reduce(s, { type: "key", key: k, id: "x" });
      expect(r.handled).toBe(false);
      expect(r.state).toBe(s);
    }
    expect(
      reduce(run(seeded(), "j"), { type: "key", key: "ctrl-ArrowDown", id: "x" }).handled,
    ).toBe(false);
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
    expect(quarterOf(run(s, "u")).wins).toBe("");
    expect(quarterOf(run(s, "u")).theme).toBe("a");
  });
});

describe("actions", () => {
  test("x and Space cycle goal status from any cell; counts and Enter on the status cell too", () => {
    let s = run(seeded(), "jx");
    expect(goal(s, 0).status).toBe("in-progress");
    s = run(s, " ");
    expect(goal(s, 0).status).toBe("done");
    expect(goal(run(s, "x"), 0).status).toBe("not-started");
    expect(goal(run(s, "2x"), 0).status).toBe("in-progress");
    s = press(run(s, "hh"), ["Enter"]).state;
    expect(goal(s, 0).status).toBe("not-started");
  });

  test("x cycles habit week cells, honours counts and wraps at the target", () => {
    let s = run(seeded(), "4jlll");
    s = run(s, "x");
    expect(habit(s, 0).weeks[1]).toBe(1);
    expect(habit(run(s, "2x"), 0).weeks[1]).toBe(3);
    expect(habit(run(s, "3x"), 0).weeks[1]).toBe(0);
    s = run(s, "hhx");
    expect(s.message).toMatch(/Nothing/);
    expect(run(seeded(), "x").message).toMatch(/Nothing/);
  });

  test("+ and - do nothing on goals", () => {
    const s = run(seeded(), "j+");
    expect(s.message).toMatch(/Nothing/);
    expect(goal(s, 0)).toEqual(goal(seeded(), 0));
    expect(run(seeded(), "-").message).toMatch(/Nothing/);
  });

  test("+ and - change the habit target 1..7 and clamp weeks", () => {
    let s = run(seeded(), "4jlll");
    s = run(s, "3x");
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
    let s = run(seeded(), "jxx");
    expect(goal(s, 0).status).toBe("done");
    s = run(s, "2u");
    expect(goal(s, 0).status).toBe("not-started");
    s = press(s, ["ctrl-r"]).state;
    expect(goal(s, 0).status).toBe("in-progress");
    s = run(s, "x");
    expect(s.future).toHaveLength(0);
    expect(run(run(s, "9u"), "u").message).toMatch(/oldest/);
    expect(press(s, ["ctrl-r"]).state.message).toMatch(/newest/);

    let big = run(seeded(), "j");
    for (let i = 0; i < 130; i++) big = run(big, "x");
    expect(big.past).toHaveLength(100);
  });

  test("undo clamps the cursor when rows disappear", () => {
    let s = esc(run(seeded(), "4jo"));
    s = run(s, "Guu");
    expect(s.cursor.row).toBe(7);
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
    expect(run(s, "j").cursor.row).toBe(0);
    expect(run(s, "?").help).toBe(false);
    expect(esc(s).help).toBe(false);
  });
});

describe("mouse actions", () => {
  test("focus on a text field enters INSERT at that cell; blur leaves it", () => {
    let s = reduce(seeded(), { type: "focus", row: 2, cell: 0, text: true }).state;
    expect(s).toMatchObject({ mode: "insert", cursor: { row: 2, cell: 0 } });
    s = reduce(s, { type: "focus", row: 4, cell: 3, text: false }).state;
    expect(s).toMatchObject({ mode: "normal", cursor: { row: 4, cell: 3 } });
    s = reduce(s, { type: "focus", row: 1, cell: 0, text: true }).state;
    expect(reduce(s, { type: "blur" }).state.mode).toBe("normal");
    expect(reduce(seeded(), { type: "blur" }).state.mode).toBe("normal");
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
