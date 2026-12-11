import {
  addGoal,
  addHabit,
  cycleGoalStatus,
  cycleWeek,
  carryOver,
  emptyQuarter,
  formatQuarterKey,
  hasCarryOver,
  removeGoal,
  removeHabit,
  shiftQuarter,
  updateHabit,
  type Goal,
  type Habit,
  type Quarter,
  type QuarterKey,
} from "../quarter";
import type { State } from "../storage";
import {
  cellCount,
  clampToTab,
  DEFAULT_TAB,
  HABIT_CELL,
  firstEditableCell,
  GOAL_CELL,
  isEditableCell,
  isTextCell,
  locateIn,
  rowIndex,
  rowsOf,
  tabForRow,
  TABS,
  tabRange,
  type Cursor,
  type RowKind,
  type Tab,
} from "./cursor";

export type Mode = "normal" | "insert" | "command";

export type VimState = {
  data: State;
  key: QuarterKey;
  tab: Tab;
  today: QuarterKey;
  cursor: Cursor;
  mode: Mode;
  pending: string;
  command: string;
  help: boolean;
  message: string;
  past: State[];
  future: State[];
  insertBase: State | null;
  // A row just created with o/O/:goal/:habit; Esc on it while still blank removes it again.
  fresh: { kind: "goal" | "habit"; id: string } | null;
  // Last repeatable action (x, Space, +, -) and its count, for `.`.
  lastAct: { key: string; count: number } | null;
  // Row copied with yy, pasted with p.
  yank: { kind: "goal"; goal: Goal } | { kind: "habit"; habit: Habit } | null;
};

export type Effect =
  | { type: "export" }
  | { type: "export-json" }
  | { type: "import" }
  | { type: "wizard" }
  | { type: "jump"; section: Tab };

export type Action =
  | { type: "key"; key: string; id: string }
  | { type: "update"; fn: (q: Quarter) => Quarter }
  | { type: "focus"; row: number; cell: number; text: boolean }
  | { type: "blur" }
  | { type: "tab"; tab: Tab }
  | { type: "add"; kind: "goal" | "habit"; id: string }
  | { type: "goto"; key: QuarterKey }
  | { type: "replace"; data: State }
  | { type: "carry"; id: string };

export type Result = { state: VimState; effects: Effect[]; handled: boolean };

export const HISTORY_LIMIT = 100;

export function initVim(data: State, today: QuarterKey, tab: Tab = DEFAULT_TAB): VimState {
  const base: VimState = {
    data,
    key: today,
    tab,
    today,
    cursor: { row: 0, cell: 0 },
    mode: "normal",
    pending: "",
    command: "",
    help: false,
    message: "",
    past: [],
    future: [],
    insertBase: null,
    fresh: null,
    lastAct: null,
    yank: null,
  };
  return { ...base, cursor: clampToTab(quarterOf(base), tab, base.cursor) };
}

export const quarterOf = (s: VimState): Quarter => s.data.quarters[s.key] ?? emptyQuarter();

const withData = (s: VimState, data: State): VimState => {
  const next = { ...s, data };
  const q = quarterOf(next);
  // An edit in an earlier section can shift every row in the active section.
  const offset = tabRange(q, s.tab).lo - tabRange(quarterOf(s), s.tab).lo;
  const cursor = clampToTab(q, s.tab, { ...s.cursor, row: s.cursor.row + offset });
  return { ...next, cursor };
};

function setQuarter(s: VimState, fn: (q: Quarter) => Quarter): VimState {
  const q = fn(quarterOf(s));
  return withData(s, { ...s.data, quarters: { ...s.data.quarters, [s.key]: q } });
}

// Structural edits outside INSERT are recorded in the bounded undo history.
function commit(s: VimState, fn: (q: Quarter) => Quarter): VimState {
  const next = setQuarter(s, fn);
  if (s.mode === "insert") return next;
  return { ...next, past: [...s.past, s.data].slice(-HISTORY_LIMIT), future: [] };
}

const enterInsert = (s: VimState): VimState => ({
  ...s,
  mode: "insert",
  insertBase: s.data,
  pending: "",
});

function leaveInsert(s: VimState): VimState {
  const changed = s.insertBase !== null && s.insertBase !== s.data;
  return {
    ...s,
    mode: "normal",
    insertBase: null,
    fresh: null,
    past: changed ? [...s.past, s.insertBase!].slice(-HISTORY_LIMIT) : s.past,
    future: changed ? [] : s.future,
  };
}

// Esc in INSERT. A freshly created row that is still blank is dropped, undo history untouched.
function escapeInsert(s: VimState): VimState {
  const f = s.fresh;
  if (f && s.past.length) {
    const q = quarterOf(s);
    const text =
      f.kind === "goal"
        ? q.goals.find((g) => g.id === f.id)?.title
        : q.habits.find((h) => h.id === f.id)?.name;
    if (text !== undefined && !text.trim()) {
      const base: VimState = {
        ...s,
        mode: "normal",
        insertBase: null,
        fresh: null,
        past: s.past.slice(0, -1),
        message: `Empty ${f.kind} removed`,
      };
      return withData(base, s.past[s.past.length - 1]);
    }
  }
  return leaveInsert(s);
}

const result = (state: VimState, handled = true, effects: Effect[] = []): Result => ({
  state,
  effects,
  handled,
});

const msg = (s: VimState, message: string): Result => result({ ...s, pending: "", message });

export function reduce(s: VimState, action: Action): Result {
  switch (action.type) {
    case "key":
      return onKey(s, action.key, action.id);
    case "update": {
      const next = setQuarter(s, action.fn);
      return result(
        s.mode === "insert"
          ? next
          : { ...next, past: [...s.past, s.data].slice(-HISTORY_LIMIT), future: [] },
      );
    }
    case "focus": {
      // Focusing the field we are already editing (the app does this after `o`) changes nothing.
      if (
        s.mode === "insert" &&
        action.text &&
        s.cursor.row === action.row &&
        s.cursor.cell === action.cell
      ) {
        return result(s);
      }
      const base = s.mode === "insert" ? leaveInsert(s) : s;
      const moved = withData(
        {
          ...base,
          tab: tabForRow(quarterOf(base), action.row),
          cursor: { row: action.row, cell: action.cell },
        },
        base.data,
      );
      return result(action.text ? enterInsert(moved) : moved);
    }
    case "tab":
      return result(switchTab(s.mode === "insert" ? leaveInsert(s) : s, action.tab));
    case "add":
      return result(
        addRow(s.mode === "insert" ? leaveInsert(s) : s, action.kind, Infinity, action.id),
      );
    case "blur":
      return result(s.mode === "insert" ? leaveInsert(s) : s);
    case "goto":
      return result(withData({ ...s, key: action.key }, s.data));
    case "carry":
      return carry(s.mode === "insert" ? leaveInsert(s) : s, action.id);
    case "replace": {
      const base = s.mode === "insert" ? { ...s, mode: "normal" as const } : s;
      return result(withData({ ...base, past: [], future: [], insertBase: null }, action.data));
    }
  }
}

const ARROW_NAV = /^(ctrl|alt)-Arrow(Up|Down|Left|Right)$/;

function onKey(s: VimState, key: string, id: string): Result {
  const nav = ARROW_NAV.exec(key);
  if (nav) return s.mode === "insert" ? insertMove(s, nav[2]) : result(s, false);
  if (s.mode === "insert") {
    // Plain Up/Down leave single-line text fields like Ctrl/Alt+Up/Down; selects keep their own.
    if (key === "ArrowDown" || key === "ArrowUp") {
      const loc = locateIn(quarterOf(s), s.tab, s.cursor);
      const select = loc?.kind === "habit" && loc.cell === HABIT_CELL.target;
      if (loc && isTextCell(loc) && !select) return insertMove(s, key.slice(5));
    }
    if (key === "Escape" || key === "ctrl-[") return result(escapeInsert(s));
    return result(s, false);
  }
  if (s.mode === "command") return onCommandKey(s, key, id);
  return onNormalKey(s, key, id);
}

function onCommandKey(s: VimState, key: string, id: string): Result {
  const exit = { ...s, mode: "normal" as const, command: "" };
  if (key === "Escape" || key === "ctrl-[") return result(exit);
  if (key === "Backspace") {
    return result(s.command ? { ...s, command: s.command.slice(0, -1) } : exit);
  }
  if (key === "Enter") return runCommand(exit, s.command.trim().toLowerCase(), id);
  if (key.length === 1) return result({ ...s, command: s.command + key });
  return result(s);
}

function runCommand(s: VimState, cmd: string, id: string): Result {
  switch (cmd) {
    case "export":
    case "w":
    case "wq":
      return exportMd(s);
    case "q":
      return msg(s, "Nothing to quit — data is saved automatically");
    case "carry":
      return carry(s, id);
    case "export json":
      return result({ ...s, message: "Exported qdoc-backup.json" }, true, [
        { type: "export-json" },
      ]);
    case "import":
      return result(s, true, [{ type: "import" }]);
    case "wizard":
      return result(s, true, [{ type: "wizard" }]);
    case "help":
    case "h":
      return result({ ...s, help: true });
    case "goal":
      return result(addRow(s, "goal", Infinity, id));
    case "habit":
      return result(addRow(s, "habit", Infinity, id));
    case "":
      return result(s);
    default:
      return msg(s, `Not a command: ${cmd}`);
  }
}

const LEFT = new Set(["h", "ArrowLeft"]);
const RIGHT = new Set(["l", "ArrowRight"]);

function onNormalKey(s: VimState, key: string, id: string): Result {
  if (key === "Escape" || key === "ctrl-[") {
    return result({ ...s, pending: "", help: false, message: "" });
  }
  if (s.help) return result(key === "?" ? { ...s, help: false } : s);

  const count = /^\d*/.exec(s.pending)![0];
  const prefix = s.pending.slice(count.length);
  const k = count ? Number(count) : 1;
  const clean: VimState = { ...s, pending: "", message: "" };

  if (prefix) return onPrefixed(clean, prefix, key, count ? k : undefined);

  // A bare 1-4 jumps to a section; once a count is pending, digits extend it.
  if (!count && /^[1-4]$/.test(key)) return jumpTo(clean, TABS[Number(key) - 1]);
  if (/^[0-9]$/.test(key) && (key !== "0" || count)) {
    return result({ ...clean, pending: (count + key).slice(0, 4) });
  }
  if (["g", "d", "c", "]", "[", "Z", "y"].includes(key)) {
    return result({ ...clean, pending: count + key });
  }

  const { lo, hi } = tabRange(quarterOf(s), s.tab);
  const loc = locateIn(quarterOf(s), s.tab, s.cursor);
  const moveRow = (to: number) => result(moveTo(clean, { row: to, cell: s.cursor.cell }));
  const moveCell = (to: number) => result(moveTo(clean, { row: s.cursor.row, cell: to }));

  if (key === "j" || key === "ArrowDown") return moveRow(s.cursor.row + k);
  if (key === "k" || key === "ArrowUp") return moveRow(s.cursor.row - k);
  if (RIGHT.has(key)) return moveCell(s.cursor.cell + k);
  if (LEFT.has(key)) return moveCell(s.cursor.cell - k);
  if (key === "0") return moveCell(0);
  if (key === "$") return loc ? moveCell(cellCount(loc.kind) - 1) : result(clean);
  if (key === "G") return moveRow(count ? lo + k - 1 : hi);
  if (key === "T") return result(withData({ ...clean, key: s.today }, s.data));
  if (key === ":") return result({ ...clean, mode: "command", command: "" });
  if (key === "?") return result({ ...clean, help: true });
  if (key === "u") return result(undo(clean, k));
  if (key === "ctrl-r") return result(redo(clean, k));
  if (key === "o" || key === "O") return result(addRelative(clean, key === "o", id));

  if (key === "i" || key === "a") return startInsert(clean);
  if (key === "Enter") return loc && isTextCell(loc) ? startInsert(clean) : act(clean, k);
  if (key === "x" || key === " ") return repeatable(act(clean, k), key, k);
  if (key === "+" || key === "=") return repeatable(result(adjust(clean, k)), key, k);
  if (key === "-") return repeatable(result(adjust(clean, -k)), key, k);
  if (key === ".") {
    const last = s.lastAct;
    if (!last) return msg(s, "Nothing to repeat");
    const again = onNormalKey(
      { ...clean, pending: count || (last.count > 1 ? String(last.count) : "") },
      last.key,
      id,
    );
    return again;
  }
  if (key === "w" || key === "b") return result(stepCell(clean, key === "w" ? k : -k));
  if (key === "p") return result(paste(clean, id));
  if (key.length === 1) return unknown(clean, key);
  return result(clean);
}

const repeatable = (r: Result, key: string, count: number): Result => ({
  ...r,
  state: { ...r.state, lastAct: { key, count } },
});

const unknown = (s: VimState, keys: string): Result =>
  result({ ...s, message: `Unknown key: ${keys} — ? for help` });

// w / b: next / previous cell, continuing onto the next / previous row of the tab.
function stepCell(s: VimState, n: number): VimState {
  const q = quarterOf(s);
  const rows = rowsOf(q);
  const { lo, hi } = tabRange(q, s.tab);
  if (hi < lo) return s;
  let { row, cell } = s.cursor;
  for (let i = 0; i < Math.abs(n); i++) {
    if (n > 0) {
      if (cell < cellCount(rows[row].kind) - 1) cell++;
      else if (row < hi) [row, cell] = [row + 1, 0];
    } else if (cell > 0) cell--;
    else if (row > lo) [row, cell] = [row - 1, cellCount(rows[row - 1].kind) - 1];
  }
  return moveTo(s, { row, cell });
}

function yank(s: VimState): Result {
  const q = quarterOf(s);
  const loc = locateIn(q, s.tab, s.cursor);
  if (loc?.kind === "goal")
    return result({
      ...s,
      yank: { kind: "goal", goal: q.goals[loc.index] },
      message: "Yanked goal — p to paste below",
    });
  if (loc?.kind === "habit")
    return result({
      ...s,
      yank: { kind: "habit", habit: q.habits[loc.index] },
      message: "Yanked habit — p to paste below",
    });
  return msg(s, "Only goals and habits can be yanked");
}

// p: paste the yanked goal/habit (new id, habit weeks cleared) below the cursor row, or at the end.
function paste(s: VimState, id: string): VimState {
  const y = s.yank;
  if (!y) return { ...s, message: "Nothing yanked — yy copies a goal or habit" };
  const tab: Tab = y.kind === "goal" ? "goals" : "habits";
  const q = quarterOf(s);
  const loc = locateIn(q, s.tab, s.cursor);
  const list = y.kind === "goal" ? q.goals : q.habits;
  const at = loc?.kind === y.kind ? loc.index + 1 : list.length;
  const next = commit({ ...s, tab }, (qq) =>
    y.kind === "goal"
      ? { ...qq, goals: [...qq.goals.slice(0, at), { ...y.goal, id }, ...qq.goals.slice(at)] }
      : {
          ...qq,
          habits: [
            ...qq.habits.slice(0, at),
            { ...y.habit, id, weeks: y.habit.weeks.map(() => 0) },
            ...qq.habits.slice(at),
          ],
        },
  );
  return {
    ...next,
    cursor: { row: rowIndex(quarterOf(next), y.kind, at), cell: firstEditableCell(y.kind) },
  };
}

function onPrefixed(s: VimState, prefix: string, key: string, n: number | undefined) {
  const k = n ?? 1;
  const { lo } = tabRange(quarterOf(s), s.tab);
  if (prefix === "g") {
    if (key === "g") return result(moveTo(s, { row: lo + (n ?? 1) - 1, cell: s.cursor.cell }));
    if (key === "t") return result(withData({ ...s, key: shiftQuarter(s.key, k) }, s.data));
    if (key === "T") return result(withData({ ...s, key: shiftQuarter(s.key, -k) }, s.data));
  }
  const tab = TABS.indexOf(s.tab);
  if (prefix === "]" && key === "]") return jumpTo(s, TABS[Math.min(tab + k, TABS.length - 1)]);
  if (prefix === "[" && key === "[") return jumpTo(s, TABS[Math.max(tab - k, 0)]);
  if (prefix === "c" && key === "c") return startInsert(s);
  if (prefix === "d" && key === "d") return result(deleteRow(s));
  if (prefix === "y" && key === "y") return yank(s);
  if (prefix === "Z" && key === "Z") return exportMd(s);
  return unknown(s, prefix + key);
}

function switchTab(s: VimState, tab: Tab): VimState {
  const { lo } = tabRange(quarterOf(s), tab);
  return { ...s, tab, cursor: { row: lo, cell: 0 } };
}

function jumpTo(s: VimState, section: Tab): Result {
  return result(switchTab(s, section), true, [{ type: "jump", section }]);
}

// Ctrl/Alt+Arrow in INSERT: save the field, move to the next editable one and stay in INSERT.
function insertMove(s: VimState, dir: string): Result {
  const q = quarterOf(s);
  const rows = rowsOf(q);
  const { lo, hi } = tabRange(q, s.tab);
  const step = dir === "Down" || dir === "Right" ? 1 : -1;
  let target: Cursor | null = null;
  if (dir === "Left" || dir === "Right") {
    const kind = rows[s.cursor.row].kind;
    for (let c = s.cursor.cell + step; c >= 0 && c < cellCount(kind); c += step) {
      if (isEditableCell(kind, c)) {
        target = { row: s.cursor.row, cell: c };
        break;
      }
    }
  } else {
    for (let r = s.cursor.row + step; r >= lo && r <= hi; r += step) {
      const c = [...Array(cellCount(rows[r].kind)).keys()].find((c) =>
        isEditableCell(rows[r].kind, c),
      );
      if (c !== undefined) {
        target = { row: r, cell: c };
        break;
      }
    }
  }
  // At the first/last row, Down/Up fall back to the next/previous field (name -> target).
  if (!target && (dir === "Down" || dir === "Up")) {
    return insertMove(s, dir === "Down" ? "Right" : "Left");
  }
  if (!target) return result(s, false);
  return result(enterInsert({ ...leaveInsert(s), cursor: target }));
}

const moveTo = (s: VimState, c: Cursor): VimState => ({
  ...s,
  cursor: clampToTab(quarterOf(s), s.tab, c),
});

function startInsert(s: VimState): Result {
  const loc = locateIn(quarterOf(s), s.tab, s.cursor);
  if (!loc) return msg(s, "Nothing to edit here");
  if (loc.kind === "goal" && loc.cell === GOAL_CELL.status) {
    return result(enterInsert({ ...s, cursor: { row: s.cursor.row, cell: GOAL_CELL.title } }));
  }
  if (!isTextCell(loc)) return msg(s, "Not a text field");
  return result(enterInsert(s));
}

// x / Space / Enter on a non-text cell.
function act(s: VimState, k: number): Result {
  const q = quarterOf(s);
  const loc = locateIn(q, s.tab, s.cursor);
  if (!loc) return msg(s, "Nothing to toggle here");
  if (loc.kind === "goal") {
    const g = q.goals[loc.index];
    return result(
      commit(s, (qq) => {
        let out = qq;
        for (let i = 0; i < k; i++) out = cycleGoalStatus(out, g.id);
        return out;
      }),
    );
  }
  if (loc.kind === "habit" && loc.cell >= HABIT_CELL.weeks) {
    const h = q.habits[loc.index];
    return result(
      commit(s, (qq) => {
        let out = qq;
        for (let i = 0; i < k; i++) out = cycleWeek(out, h.id, loc.cell - HABIT_CELL.weeks);
        return out;
      }),
    );
  }
  return msg(s, "Nothing to toggle here");
}

function adjust(s: VimState, delta: number): VimState {
  const q = quarterOf(s);
  const loc = locateIn(q, s.tab, s.cursor);
  if (loc?.kind === "habit" && loc.cell < HABIT_CELL.weeks) {
    const h = q.habits[loc.index];
    return commit(s, (qq) => updateHabit(qq, h.id, { target: h.target + delta }));
  }
  return { ...s, message: "Nothing to adjust here" };
}

function deleteRow(s: VimState): VimState {
  const q = quarterOf(s);
  const loc = locateIn(q, s.tab, s.cursor);
  if (loc?.kind === "goal") {
    const next = commit(s, (qq) => removeGoal(qq, q.goals[loc.index].id));
    return { ...next, message: "Deleted goal — u to undo" };
  }
  if (loc?.kind === "habit") {
    const next = commit(s, (qq) => removeHabit(qq, q.habits[loc.index].id));
    return { ...next, message: "Deleted habit — u to undo" };
  }
  return { ...s, message: "Only goals and habits can be deleted" };
}

// Inserts a goal or habit at `at` (clamped to the end), switches to its tab and edits its title.
const exportMd = (s: VimState): Result =>
  result({ ...s, message: `Exported qdoc-${s.key}.md` }, true, [{ type: "export" }]);

function carry(s: VimState, id: string): Result {
  const prevKey = shiftQuarter(s.key, -1);
  const prev = s.data.quarters[prevKey] ?? emptyQuarter();
  const label = formatQuarterKey(prevKey);
  if (!hasCarryOver(prev)) return result({ ...s, message: `Nothing to carry over from ${label}` });
  let n = 0;
  const copy = carryOver(prev, () => `${id}-${n++}`);
  const next = commit(s, (q) => ({
    ...q,
    goals: [...q.goals, ...copy.goals],
    habits: [...q.habits, ...copy.habits],
  }));
  const message = `Carried over ${copy.goals.length} goals, ${copy.habits.length} habits from ${label}`;
  return result({ ...next, message });
}

function addRow(s: VimState, kind: "goal" | "habit", at: number, id: string): VimState {
  const tabbed: VimState = { ...s, tab: kind === "goal" ? "goals" : "habits" };
  const q = quarterOf(s);
  const list = kind === "goal" ? q.goals : q.habits;
  const index = Math.min(at, list.length);
  const next = commit(tabbed, (qq) => {
    if (kind === "goal") {
      const goals = addGoal(qq, id).goals;
      return { ...qq, goals: move(goals, goals.length - 1, index) };
    }
    const habits = addHabit(qq, id).habits;
    return { ...qq, habits: move(habits, habits.length - 1, index) };
  });
  const row = rowIndex(quarterOf(next), kind, index);
  return enterInsert({
    ...next,
    fresh: { kind, id },
    cursor: { row, cell: firstEditableCell(kind) },
  });
}

function addRelative(s: VimState, below: boolean, id: string): VimState {
  const loc = locateIn(quarterOf(s), s.tab, s.cursor);
  const kind: RowKind | null = loc?.kind ?? null;
  if (loc && (kind === "goal" || kind === "habit")) {
    return addRow(s, kind, loc.index + (below ? 1 : 0), id);
  }
  if (s.tab === "goals") return addRow(s, "goal", Infinity, id);
  if (s.tab === "habits") return addRow(s, "habit", Infinity, id);
  return { ...s, message: "Jump to Goals (2) or Habits (3), then press o" };
}

function move<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  out.splice(to, 0, out.splice(from, 1)[0]);
  return out;
}

function undo(s: VimState, k: number): VimState {
  let cur = s;
  for (let i = 0; i < k && cur.past.length; i++) {
    cur = withData(
      { ...cur, past: cur.past.slice(0, -1), future: [...cur.future, cur.data] },
      cur.past[cur.past.length - 1],
    );
  }
  return cur === s ? { ...s, message: "Already at oldest change" } : cur;
}

function redo(s: VimState, k: number): VimState {
  let cur = s;
  for (let i = 0; i < k && cur.future.length; i++) {
    cur = withData(
      { ...cur, future: cur.future.slice(0, -1), past: [...cur.past, cur.data] },
      cur.future[cur.future.length - 1],
    );
  }
  return cur === s ? { ...s, message: "Already at newest change" } : cur;
}
