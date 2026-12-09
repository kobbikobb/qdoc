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
  try {
    storage.setItem(TAB_KEY, tab);
  } catch {
    // The tab is a convenience; losing it is harmless.
  }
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

// Parses and sanitizes a stored or imported state; null when it is not a qdoc state.
export function parseState(raw: string): State | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObject(data) || ![1, 2, 3].includes(data.version as number)) return null;
    if (!isObject(data.quarters)) return null;
    const state = emptyState();
    for (const [key, value] of Object.entries(data.quarters)) {
      const quarter = isQuarterKey(key)
        ? sanitizeQuarter(data.version === 1 ? migrateV1(value) : value)
        : null;
      if (quarter) state.quarters[key] = quarter;
    }
    return state;
  } catch {
    return null;
  }
}

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function loadState(storage: Storage = localStorage): State {
  const raw = read(storage, STORAGE_KEY);
  return (raw === null ? null : parseState(raw)) ?? emptyState();
}

export type Loaded = { state: State; notice: string };

// Like loadState, but keeps a copy of unreadable data instead of letting it be overwritten.
export function loadInitialState(storage: Storage = localStorage, now = Date.now()): Loaded {
  const raw = read(storage, STORAGE_KEY);
  if (raw === null) return { state: emptyState(), notice: "" };
  const state = parseState(raw);
  if (state) return { state, notice: "" };
  const copy = `${STORAGE_KEY}:corrupt-${now}`;
  try {
    storage.setItem(copy, raw);
    return {
      state: emptyState(),
      notice: `Saved data could not be read. A copy was kept under "${copy}".`,
    };
  } catch {
    return {
      state: emptyState(),
      notice: "Saved data could not be read and no copy could be kept.",
    };
  }
}

// Returns false when the browser refuses the write (quota, private mode).
export function saveState(state: State, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const SEEN_HINTS_KEY = "qdoc:seen-hints";
export const BANNER_KEY = "qdoc:banner-dismissed";

export function loadFlag(key: string, storage: Storage = localStorage): boolean {
  try {
    return storage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function saveFlag(key: string, storage: Storage = localStorage): void {
  try {
    storage.setItem(key, "1");
  } catch {
    // Flags only tune hints; losing one is harmless.
  }
}
