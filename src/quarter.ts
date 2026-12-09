export const WEEKS = 13;
export const MAX_TARGET = 7;

export type Goal = { id: string; title: string; progress: number; done: boolean };
export type Habit = { id: string; name: string; target: number; weeks: number[] };
export type Quarter = {
  theme: string;
  goals: Goal[];
  habits: Habit[];
  wins: string;
  lessons: string;
};
export type QuarterKey = string;

const KEY = /^(\d{4})-Q([1-4])$/;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(n) || min));

export function quarterKey(year: number, quarter: number): QuarterKey {
  return `${year}-Q${quarter}`;
}

export function currentQuarterKey(today: Date): QuarterKey {
  return quarterKey(today.getFullYear(), Math.floor(today.getMonth() / 3) + 1);
}

export function isQuarterKey(key: string): boolean {
  return KEY.test(key);
}

export function shiftQuarter(key: QuarterKey, delta: number): QuarterKey {
  const [, year, q] = KEY.exec(key)!;
  const index = Number(year) * 4 + (Number(q) - 1) + delta;
  return quarterKey(Math.floor(index / 4), (index % 4) + 1);
}

export function formatQuarterKey(key: QuarterKey): string {
  const [, year, q] = KEY.exec(key)!;
  return `Q${q} ${year}`;
}

export function emptyQuarter(): Quarter {
  return { theme: "", goals: [], habits: [], wins: "", lessons: "" };
}

export function addGoal(q: Quarter, id: string): Quarter {
  return { ...q, goals: [...q.goals, { id, title: "", progress: 0, done: false }] };
}

export function updateGoal(q: Quarter, id: string, patch: Partial<Omit<Goal, "id">>): Quarter {
  return {
    ...q,
    goals: q.goals.map((g) => {
      if (g.id !== id) return g;
      const next = { ...g, ...patch };
      if (patch.progress !== undefined) next.progress = clamp(patch.progress, 0, 100);
      if (patch.done === true && patch.progress === undefined) next.progress = 100;
      return next;
    }),
  };
}

export function removeGoal(q: Quarter, id: string): Quarter {
  return { ...q, goals: q.goals.filter((g) => g.id !== id) };
}

export function addHabit(q: Quarter, id: string): Quarter {
  return {
    ...q,
    habits: [...q.habits, { id, name: "", target: 3, weeks: Array(WEEKS).fill(0) }],
  };
}

export function updateHabit(
  q: Quarter,
  id: string,
  patch: Partial<Pick<Habit, "name" | "target">>,
): Quarter {
  return {
    ...q,
    habits: q.habits.map((h) => {
      if (h.id !== id) return h;
      const next = { ...h, ...patch };
      if (patch.target !== undefined) {
        next.target = clamp(patch.target, 1, MAX_TARGET);
        next.weeks = h.weeks.map((c) => Math.min(c, next.target));
      }
      return next;
    }),
  };
}

export function removeHabit(q: Quarter, id: string): Quarter {
  return { ...q, habits: q.habits.filter((h) => h.id !== id) };
}

export function isWeekMet(habit: Habit, week: number): boolean {
  return habit.weeks[week] >= habit.target;
}

// Cycles 0 -> 1 -> ... -> target -> 0.
export function cycleWeek(q: Quarter, id: string, week: number): Quarter {
  return {
    ...q,
    habits: q.habits.map((h) => {
      if (h.id !== id || week < 0 || week >= WEEKS) return h;
      const next = h.weeks[week] >= h.target ? 0 : h.weeks[week] + 1;
      return { ...h, weeks: h.weeks.map((c, i) => (i === week ? next : c)) };
    }),
  };
}

export function goalSummary(q: Quarter): { done: number; total: number } {
  return { done: q.goals.filter((g) => g.done).length, total: q.goals.length };
}

export { clamp };
