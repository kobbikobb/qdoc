import { clamp, emptyQuarter, isQuarterKey, MAX_TARGET, WEEKS } from "./quarter";
import type { Goal, Habit, Quarter } from "./quarter";

export const STORAGE_KEY = "qdoc:state";

export type State = { version: 1; quarters: Record<string, Quarter> };

export const emptyState = (): State => ({ version: 1, quarters: {} });

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function sanitizeGoal(v: unknown): Goal | null {
  if (!isObject(v) || typeof v.id !== "string") return null;
  return {
    id: v.id,
    title: str(v.title),
    progress: clamp(Number(v.progress), 0, 100),
    done: v.done === true,
  };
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
    if (!isObject(data) || data.version !== 1 || !isObject(data.quarters)) return emptyState();
    const state = emptyState();
    for (const [key, value] of Object.entries(data.quarters)) {
      const quarter = isQuarterKey(key) ? sanitizeQuarter(value) : null;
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
