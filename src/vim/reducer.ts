import {
  addGoal,
  addHabit,
  cycleGoalStatus,
  cycleWeek,
  emptyQuarter,
  removeGoal,
  removeHabit,
  shiftQuarter,
  updateHabit,
  type Quarter,
  type QuarterKey,
} from "../quarter";
import type { State } from "../storage";
import {
  cellCount,
  clampCursor,
  HABIT_CELL,
  firstEditableCell,
  GOAL_CELL,
  isEditableCell,
  isTextCell,
  locate,
  rowIndex,
  rowsOf,
  sectionStarts,
  type Cursor,
  type RowKind,
} from "./cursor";

export type Mode = "normal" | "insert" | "command";

export type VimState = {
  data: State;
  key: QuarterKey;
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
};

export type Effect = { type: "export" };

export type Action =
  | { type: "key"; key: string; id: string }
  | { type: "update"; fn: (q: Quarter) => Quarter }
  | { type: "focus"; row: number; cell: number; text: boolean }
  | { type: "blur" }
  | { type: "goto"; key: QuarterKey };

export type Result = { state: VimState; effects: Effect[]; handled: boolean };

export const HISTORY_LIMIT = 100;

export function initVim(data: State, today: QuarterKey): VimState {
  return {
    data,
    key: today,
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
  };
}

export const quarterOf = (s: VimState): Quarter => s.data.quarters[s.key] ?? emptyQuarter();

const withData = (s: VimState, data: State): VimState => {
  const next = { ...s, data };
  return { ...next, cursor: clampCursor(quarterOf(next), s.cursor) };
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
    past: changed ? [...s.past, s.insertBase!].slice(-HISTORY_LIMIT) : s.past,
    future: changed ? [] : s.future,
  };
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
      const base = s.mode === "insert" ? leaveInsert(s) : s;
      const moved = withData(
        { ...base, cursor: { row: action.row, cell: action.cell } },
        base.data,
      );
      return result(action.text ? enterInsert(moved) : moved);
    }
    case "blur":
      return result(s.mode === "insert" ? leaveInsert(s) : s);
    case "goto":
      return result(withData({ ...s, key: action.key }, s.data));
  }
}

const ARROW_NAV = /^(ctrl|alt)-Arrow(Up|Down|Left|Right)$/;

function onKey(s: VimState, key: string, id: string): Result {
  const nav = ARROW_NAV.exec(key);
  if (nav) return s.mode === "insert" ? insertMove(s, nav[2]) : result(s, false);
  if (s.mode === "insert") {
    if (key === "Escape" || key === "ctrl-[") return result(leaveInsert(s));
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
      return result({ ...s, message: "Exported qdoc.md" }, true, [{ type: "export" }]);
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

  if (/^[0-9]$/.test(key) && (key !== "0" || count)) {
    return result({ ...clean, pending: (count + key).slice(0, 4) });
  }
  if (["g", "d", "c", "]", "["].includes(key)) {
    return result({ ...clean, pending: count + key });
  }

  const rows = rowsOf(quarterOf(s));
  const loc = locate(quarterOf(s), s.cursor);
  const moveRow = (to: number) => result(moveTo(clean, { row: to, cell: s.cursor.cell }));
  const moveCell = (to: number) => result(moveTo(clean, { row: s.cursor.row, cell: to }));

  if (key === "j" || key === "ArrowDown") return moveRow(s.cursor.row + k);
  if (key === "k" || key === "ArrowUp") return moveRow(s.cursor.row - k);
  if (RIGHT.has(key)) return moveCell(s.cursor.cell + k);
  if (LEFT.has(key)) return moveCell(s.cursor.cell - k);
  if (key === "0") return moveCell(0);
  if (key === "$") return moveCell(cellCount(loc.kind) - 1);
  if (key === "G") return moveRow(count ? k - 1 : rows.length - 1);
  if (key === "T") return result(withData({ ...clean, key: s.today }, s.data));
  if (key === ":") return result({ ...clean, mode: "command", command: "" });
  if (key === "?") return result({ ...clean, help: true });
  if (key === "u") return result(undo(clean, k));
  if (key === "ctrl-r") return result(redo(clean, k));
  if (key === "o" || key === "O") return result(addRelative(clean, key === "o", id));

  if (key === "i" || key === "a") return startInsert(clean);
  if (key === "Enter") return isTextCell(loc) ? startInsert(clean) : act(clean, k);
  if (key === "x" || key === " ") return act(clean, k);
  if (key === "+" || key === "=") return result(adjust(clean, k));
  if (key === "-") return result(adjust(clean, -k));
  return result(clean);
}

function onPrefixed(s: VimState, prefix: string, key: string, n: number | undefined) {
  const k = n ?? 1;
  const rows = rowsOf(quarterOf(s));
  const starts = sectionStarts(quarterOf(s));
  const row = s.cursor.row;
  if (prefix === "g") {
    if (key === "g") return result(moveTo(s, { row: n ? n - 1 : 0, cell: s.cursor.cell }));
    if (key === "t") return result(withData({ ...s, key: shiftQuarter(s.key, k) }, s.data));
    if (key === "T") return result(withData({ ...s, key: shiftQuarter(s.key, -k) }, s.data));
  }
  if (prefix === "]" && key === "]") {
    const to = starts.find((r) => r > row) ?? rows.length - 1;
    return result(moveTo(s, { row: to, cell: s.cursor.cell }));
  }
  if (prefix === "[" && key === "[") {
    const to = [...starts].reverse().find((r) => r < row) ?? 0;
    return result(moveTo(s, { row: to, cell: s.cursor.cell }));
  }
  if (prefix === "c" && key === "c") return startInsert(s);
  if (prefix === "d" && key === "d") return result(deleteRow(s));
  return result(s);
}

// Ctrl/Alt+Arrow in INSERT: save the field, move to the next editable one and stay in INSERT.
function insertMove(s: VimState, dir: string): Result {
  const q = quarterOf(s);
  const rows = rowsOf(q);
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
    for (let r = s.cursor.row + step; r >= 0 && r < rows.length; r += step) {
      const c = [...Array(cellCount(rows[r].kind)).keys()].find((c) =>
        isEditableCell(rows[r].kind, c),
      );
      if (c !== undefined) {
        target = { row: r, cell: c };
        break;
      }
    }
  }
  if (!target) return result(s, false);
  return result(enterInsert({ ...leaveInsert(s), cursor: target }));
}

const moveTo = (s: VimState, c: Cursor): VimState => ({
  ...s,
  cursor: clampCursor(quarterOf(s), c),
});

function startInsert(s: VimState): Result {
  const loc = locate(quarterOf(s), s.cursor);
  if (loc.kind === "goal" && loc.cell === GOAL_CELL.status) {
    return result(enterInsert({ ...s, cursor: { row: s.cursor.row, cell: GOAL_CELL.title } }));
  }
  if (!isTextCell(loc)) return msg(s, "Not a text field");
  return result(enterInsert(s));
}

// x / Space / Enter on a non-text cell.
function act(s: VimState, k: number): Result {
  const q = quarterOf(s);
  const loc = locate(q, s.cursor);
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
  const loc = locate(q, s.cursor);
  if (loc.kind === "habit" && loc.cell < HABIT_CELL.weeks) {
    const h = q.habits[loc.index];
    return commit(s, (qq) => updateHabit(qq, h.id, { target: h.target + delta }));
  }
  return { ...s, message: "Nothing to adjust here" };
}

function deleteRow(s: VimState): VimState {
  const q = quarterOf(s);
  const loc = locate(q, s.cursor);
  if (loc.kind === "goal") return commit(s, (qq) => removeGoal(qq, q.goals[loc.index].id));
  if (loc.kind === "habit") return commit(s, (qq) => removeHabit(qq, q.habits[loc.index].id));
  return { ...s, message: "Only goals and habits can be deleted" };
}

// Inserts a goal or habit at `at` (clamped to the end) and edits its title.
function addRow(s: VimState, kind: "goal" | "habit", at: number, id: string): VimState {
  const q = quarterOf(s);
  const list = kind === "goal" ? q.goals : q.habits;
  const index = Math.min(at, list.length);
  const next = commit(s, (qq) => {
    if (kind === "goal") {
      const goals = addGoal(qq, id).goals;
      return { ...qq, goals: move(goals, goals.length - 1, index) };
    }
    const habits = addHabit(qq, id).habits;
    return { ...qq, habits: move(habits, habits.length - 1, index) };
  });
  const row = rowIndex(quarterOf(next), kind, index);
  return enterInsert({ ...next, cursor: { row, cell: firstEditableCell(kind) } });
}

function addRelative(s: VimState, below: boolean, id: string): VimState {
  const loc = locate(quarterOf(s), s.cursor);
  const kind: RowKind = loc.kind;
  if (kind === "goal" || kind === "habit") return addRow(s, kind, loc.index + (below ? 1 : 0), id);
  if (kind === "theme") return addRow(s, "goal", 0, id);
  return addRow(s, "habit", Infinity, id);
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
