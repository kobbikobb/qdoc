import { WEEKS, type Quarter } from "../quarter";

export type RowKind = "theme" | "goal" | "habit" | "wins" | "lessons";
export type Row = { kind: RowKind; index: number };
export type Cursor = { row: number; cell: number };
export type Location = Row & { cell: number };

export const GOAL_CELL = { status: 0, title: 1, target: 2 } as const;
export const HABIT_CELL = { name: 0, target: 1, weeks: 2 } as const;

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
  if (kind === "goal") return 3;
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

// First row of each non-empty section: theme, goals, habits, review.
export function sectionStarts(q: Quarter): number[] {
  const starts = [0];
  let row = 1;
  if (q.goals.length) starts.push(row);
  row += q.goals.length;
  if (q.habits.length) starts.push(row);
  row += q.habits.length;
  starts.push(row);
  return starts;
}

// Titles and names, goal target field, habit target select.
export function isEditableCell(kind: RowKind, cell: number): boolean {
  if (kind === "goal") return cell >= GOAL_CELL.title;
  if (kind === "habit") return cell <= HABIT_CELL.target;
  return cell === 0;
}

export function firstEditableCell(kind: RowKind): number {
  return kind === "goal" ? GOAL_CELL.title : 0;
}

export function isTextCell(loc: Location): boolean {
  return isEditableCell(loc.kind, loc.cell);
}

export function describe(q: Quarter, c: Cursor): string {
  const loc = locate(q, c);
  const cell = `cell ${loc.cell + 1}/${cellCount(loc.kind)}`;
  switch (loc.kind) {
    case "theme":
      return "Theme";
    case "goal":
      return `Goal ${loc.index + 1}/${q.goals.length} · ${cell}`;
    case "habit":
      return `Habit ${loc.index + 1}/${q.habits.length} · ${cell}`;
    case "wins":
      return "Wins";
    case "lessons":
      return "Lessons";
  }
}
