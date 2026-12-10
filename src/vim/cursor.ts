import { WEEKS, type Quarter } from "../quarter";

export type RowKind = "theme" | "goal" | "habit" | "wins" | "lessons";
export type Row = { kind: RowKind; index: number };
export type Cursor = { row: number; cell: number };
export type Location = Row & { cell: number };

export const GOAL_CELL = { status: 0, title: 1 } as const;
export const HABIT_CELL = { name: 0, target: 1, weeks: 2 } as const;

export const TABS = ["theme", "goals", "habits", "review"] as const;
export type Tab = (typeof TABS)[number];
export const TAB_LABEL: Record<Tab, string> = {
  theme: "Theme",
  goals: "Goals",
  habits: "Habits",
  review: "Review",
};
export const DEFAULT_TAB: Tab = "goals";

// Document order: theme, goals, habits, wins, lessons.
export function rowsOf(q: Quarter): Row[] {
  return [
    { kind: "theme", index: 0 },
    ...q.goals.map((_, index) => ({ kind: "goal" as const, index })),
    ...q.habits.map((_, index) => ({ kind: "habit" as const, index })),
    { kind: "wins", index: 0 },
    { kind: "lessons", index: 0 },
  ];
}

export function cellCount(kind: RowKind): number {
  if (kind === "goal") return 2;
  if (kind === "habit") return HABIT_CELL.weeks + WEEKS;
  return 1;
}

export function clampCursor(q: Quarter, c: Cursor): Cursor {
  const rows = rowsOf(q);
  const row = Math.min(Math.max(c.row, 0), rows.length - 1);
  const cell = Math.min(Math.max(c.cell, 0), cellCount(rows[row].kind) - 1);
  return { row, cell };
}

export function locate(q: Quarter, c: Cursor): Location {
  const p = clampCursor(q, c);
  return { ...rowsOf(q)[p.row], cell: p.cell };
}

export function rowIndex(q: Quarter, kind: RowKind, index: number): number {
  return rowsOf(q).findIndex((r) => r.kind === kind && r.index === index);
}

// Rows of a tab as an inclusive range of document-order indices; empty when hi < lo.
export function tabRange(q: Quarter, tab: Tab): { lo: number; hi: number } {
  const goals = q.goals.length;
  const habits = q.habits.length;
  switch (tab) {
    case "theme":
      return { lo: 0, hi: 0 };
    case "goals":
      return { lo: 1, hi: goals };
    case "habits":
      return { lo: 1 + goals, hi: goals + habits };
    case "review":
      return { lo: 1 + goals + habits, hi: 2 + goals + habits };
  }
}

export function tabForRow(q: Quarter, row: number): Tab {
  if (row <= 0) return "theme";
  if (row <= q.goals.length) return "goals";
  if (row <= q.goals.length + q.habits.length) return "habits";
  return "review";
}

// Keeps the cursor inside the tab; an empty tab parks it at the insertion point.
export function clampToTab(q: Quarter, tab: Tab, c: Cursor): Cursor {
  const { lo, hi } = tabRange(q, tab);
  if (hi < lo) return { row: lo, cell: 0 };
  const row = Math.min(Math.max(c.row, lo), hi);
  const cell = Math.min(Math.max(c.cell, 0), cellCount(rowsOf(q)[row].kind) - 1);
  return { row, cell };
}

// Location of the cursor, or null when the tab has no rows.
export function locateIn(q: Quarter, tab: Tab, c: Cursor): Location | null {
  const { lo, hi } = tabRange(q, tab);
  return hi < lo ? null : locate(q, clampToTab(q, tab, c));
}

// Titles and names, habit target select.
export function isEditableCell(kind: RowKind, cell: number): boolean {
  if (kind === "goal") return cell === GOAL_CELL.title;
  if (kind === "habit") return cell <= HABIT_CELL.target;
  return cell === 0;
}

export function firstEditableCell(kind: RowKind): number {
  return kind === "goal" ? GOAL_CELL.title : 0;
}

export function isTextCell(loc: Location): boolean {
  return isEditableCell(loc.kind, loc.cell);
}

export function describe(q: Quarter, tab: Tab, c: Cursor): string {
  const loc = locateIn(q, tab, c);
  const label = TAB_LABEL[tab];
  if (!loc) return `${label} · empty`;
  const { lo, hi } = tabRange(q, tab);
  const row = `${label} · row ${clampToTab(q, tab, c).row - lo + 1}/${hi - lo + 1}`;
  return loc.kind === "goal" || loc.kind === "habit"
    ? `${row} · cell ${loc.cell + 1}/${cellCount(loc.kind)}`
    : row;
}
