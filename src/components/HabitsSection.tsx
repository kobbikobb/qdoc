import {
  addHabit,
  cycleWeek,
  isWeekMet,
  MAX_TARGET,
  removeHabit,
  updateHabit,
  type Quarter,
} from "../quarter";
import { inlineInput, Section, smallButton, type Update } from "./Section";

export function HabitsSection({ quarter, update }: { quarter: Quarter; update: Update }) {
  return (
    <Section title="Habits">
      <ul className="flex flex-col gap-5">
        {quarter.habits.map((h, i) => (
          <li key={h.id} className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <input
                aria-label={`Habit ${i + 1} name`}
                placeholder="Habit"
                value={h.name}
                onChange={(e) => update((q) => updateHabit(q, h.id, { name: e.target.value }))}
                className={`${inlineInput} flex-1 text-lg`}
              />
              <label className="flex items-center gap-1 font-sans text-sm text-gray-500">
                <select
                  aria-label={`Habit ${i + 1} weekly target`}
                  value={h.target}
                  onChange={(e) => update((q) => updateHabit(q, h.id, { target: +e.target.value }))}
                  className="rounded border border-gray-200 px-1 py-0.5"
                >
                  {Array.from({ length: MAX_TARGET }, (_, n) => (
                    <option key={n + 1} value={n + 1}>
                      {n + 1}
                    </option>
                  ))}
                </select>
                ×/week
              </label>
              <button
                aria-label={`Delete habit ${i + 1}`}
                onClick={() => update((q) => removeHabit(q, h.id))}
                className={smallButton}
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-13 gap-1 font-sans">
              {h.weeks.map((count, w) => (
                <button
                  key={w}
                  aria-label={`Habit ${i + 1} week ${w + 1}: ${count} of ${h.target}`}
                  title={`Week ${w + 1}`}
                  onClick={() => update((q) => cycleWeek(q, h.id, w))}
                  className={`aspect-square rounded text-xs outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${
                    isWeekMet(h, w)
                      ? "bg-gray-900 text-white"
                      : count > 0
                        ? "bg-gray-300 text-gray-900"
                        : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button
        onClick={() => update((q) => addHabit(q, crypto.randomUUID()))}
        className={`${smallButton} self-start`}
      >
        + Add habit
      </button>
    </Section>
  );
}
