import {
  addHabit,
  cycleWeek,
  isWeekMet,
  MAX_TARGET,
  removeHabit,
  updateHabit,
  type Quarter,
} from "../quarter";
import { HABIT_CELL } from "../vim/cursor";
import {
  cursorCls,
  inlineInput,
  rowCls,
  Section,
  smallButton,
  type Focus,
  type Update,
} from "./Section";

export function HabitsSection({
  quarter,
  update,
  focused,
  rowBase,
}: {
  quarter: Quarter;
  update: Update;
  focused: Focus;
  rowBase: number;
}) {
  return (
    <Section title="Habits">
      <ul className="flex flex-col gap-3">
        {quarter.habits.map((h, i) => {
          const at = (cell: number) => focused?.index === i && focused.cell === cell;
          return (
            <li
              key={h.id}
              className={`flex flex-col gap-2 rounded px-1 py-1 lg:flex-row lg:items-center lg:gap-4 ${rowCls(focused?.index === i)}`}
            >
              <div className="flex items-center gap-3 lg:w-96 lg:shrink-0">
                <input
                  aria-label={`Habit ${i + 1} name`}
                  data-pos={`${rowBase + i}:${HABIT_CELL.name}`}
                  placeholder="Habit"
                  value={h.name}
                  onChange={(e) => update((q) => updateHabit(q, h.id, { name: e.target.value }))}
                  className={`${inlineInput} min-w-0 flex-1 text-lg ${cursorCls(at(HABIT_CELL.name))}`}
                />
                <label className="flex items-center gap-1 font-sans text-sm text-gray-500">
                  <select
                    aria-label={`Habit ${i + 1} weekly target`}
                    data-pos={`${rowBase + i}:${HABIT_CELL.target}`}
                    value={h.target}
                    onChange={(e) =>
                      update((q) => updateHabit(q, h.id, { target: +e.target.value }))
                    }
                    className={`rounded border border-gray-200 px-1 py-0.5 ${cursorCls(at(HABIT_CELL.target))}`}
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
              <div className="min-w-0 overflow-x-auto pb-1 lg:flex-1">
                <div className="grid min-w-[26rem] grid-cols-13 gap-1 font-sans">
                  {h.weeks.map((count, w) => (
                    <button
                      key={w}
                      aria-label={`Habit ${i + 1} week ${w + 1}: ${count} of ${h.target}`}
                      data-pos={`${rowBase + i}:${HABIT_CELL.weeks + w}`}
                      title={`Week ${w + 1}`}
                      onClick={() => update((q) => cycleWeek(q, h.id, w))}
                      className={`h-8 rounded text-xs outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${
                        isWeekMet(h, w)
                          ? "bg-emerald-600 text-white"
                          : count > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                      } ${at(HABIT_CELL.weeks + w) ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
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
