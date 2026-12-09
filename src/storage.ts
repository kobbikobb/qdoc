import { clamp, emptyQuarter, GOAL_STATUSES, isQuarterKey, MAX_TARGET, WEEKS } from "./quarter";
import { DEFAULT_TAB, TABS, type Tab } from "./vim/cursor";
import type { Goal, GoalStatus, Habit, Quarter } from "./quarter";

export const STORAGE_KEY = "qdoc:state";

export const TAB_KEY = "qdoc:tab";

export function loadTab(storage: Storage = localStorage): Tab {
  try {
    return TABS.find((t) => t === storage.getItem(TAB_KEY)) ?? DEFAULT_TAB;
  } catch {
    return DEFAULT_TAB;
  }
}

export function saveTab(tab: Tab, storage: Storage = localStorage): void {
  storage.setItem(TAB_KEY, tab);
}

export type State = { version: 3; quarters: Record<string, Quarter> };

export const emptyState = (): State => ({ version: 3, quarters: {} });

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function sanitizeGoal(v: unknown): Goal | null {
  if (!isObject(v) || typeof v.id !== "string") return null;
  const status = GOAL_STATUSES.find((s) => s === v.status) ?? "not-started";
  return { id: v.id, title: str(v.title), status };
}

// v1 goals had a 0-100 progress and a done flag instead of a status.
// v2 -> v3 needs no step: goals lose their target when sanitised.
function migrateGoalV1(v: unknown): unknown {
  if (!isObject(v)) return v;
  const progress = clamp(Number(v.progress), 0, 100);
  const status: GoalStatus =
    progress >= 100 || v.done === true ? "done" : progress > 0 ? "in-progress" : "not-started";
  return { id: v.id, title: v.title, status };
}

function migrateV1(quarter: unknown): unknown {
  if (!isObject(quarter)) return quarter;
  return { ...quarter, goals: list(quarter.goals).map(migrateGoalV1) };
}

function sanitizeHabit(v: unknown): Habit | null {
  if (!isObject(v) || typeof v.id !== "string") return null;
  const weeks = list(v.weeks);
  return {
    id: v.id,
    name: str(v.name),
    target: clamp(Number(v.target), 1, MAX_TARGET),
    weeks: Array.from({ length: WEEKS }, (_, i) => clamp(Number(weeks[i]), 0, MAX_TARGET)),
  };
}

function sanitizeQuarter(v: unknown): Quarter | null {
  if (!isObject(v)) return null;
  return {
    ...emptyQuarter(),
    theme: str(v.theme),
    wins: str(v.wins),
    lessons: str(v.lessons),
    goals: list(v.goals)
      .map(sanitizeGoal)
      .filter((g) => g !== null),
    habits: list(v.habits)
      .map(sanitizeHabit)
      .filter((h) => h !== null),
  };
}

export function loadState(storage: Storage = localStorage): State {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    const data: unknown = raw === null ? null : JSON.parse(raw);
    if (!isObject(data) || ![1, 2, 3].includes(data.version as number)) return emptyState();
    if (!isObject(data.quarters)) return emptyState();
    const state = emptyState();
    for (const [key, value] of Object.entries(data.quarters)) {
      const quarter = isQuarterKey(key)
        ? sanitizeQuarter(data.version === 1 ? migrateV1(value) : value)
        : null;
      if (quarter) state.quarters[key] = quarter;
    }
    return state;
  } catch {
    return emptyState();
  }
}

export function saveState(state: State, storage: Storage = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}
