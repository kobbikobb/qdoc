import {
  cycleWeek,
  isWeekMet,
  MAX_TARGET,
  removeHabit,
  weeksMet,
  updateHabit,
  type Progress,
  type Quarter,
} from "../quarter";
import { HABIT_CELL } from "../vim/cursor";
import {
  cursorCls,
  rowCls,
  Section,
  smallButton,
  type Focus,
  WrapInput,
  type Update,
} from "./Section";

// Week numbers are also in every cell's aria-label, so the headers are decorative.
function WeekHeader({ className = "", progress }: { className?: string; progress: Progress }) {
  return (
    <>
      {Array.from({ length: 13 }, (_, w) => (
        <span
          key={w}
          aria-hidden="true"
          className={`rounded text-center font-sans text-xs text-gray-600 ${w + 1 === progress.week ? "bg-gray-200 font-bold text-gray-900" : ""} ${w >= progress.elapsed ? "opacity-60" : ""} ${className}`}
        >
          W{w + 1}
        </span>
      ))}
    </>
  );
}

export function HabitsSection({
  quarter,
  update,
  focused,
  rowBase,
  progress,
  onAdd,
}: {
  quarter: Quarter;
  update: Update;
  focused: Focus;
  rowBase: number;
  progress: Progress;
  onAdd: () => void;
}) {
  return (
    <Section section="habits">
      <div className="hidden items-center gap-4 lg:flex" aria-hidden="true">
        <div className="w-96 shrink-0" />
        <div className="grid flex-1 grid-cols-13 gap-1 pb-0.5 font-sans">
          <WeekHeader progress={progress} />
        </div>
      </div>
      {quarter.habits.length === 0 && (
        <p className="font-sans text-gray-600">
          No habits yet — press <kbd className="font-mono">3</kbd> then{" "}
          <kbd className="font-mono">o</kbd> to add one. Start with 1–3.
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {quarter.habits.map((h, i) => {
          const at = (cell: number) => focused?.index === i && focused.cell === cell;
          return (
            <li
              key={h.id}
              className={`flex flex-col gap-2 rounded px-1 py-1 lg:flex-row lg:items-center lg:gap-4 ${rowCls(focused?.index === i)}`}
            >
              <div className="flex items-start gap-3 lg:w-96 lg:shrink-0">
                <div className="flex min-w-0 flex-1 flex-col">
                  <WrapInput
                    aria-label={`Habit ${i + 1} name`}
                    data-pos={`${rowBase + i}:${HABIT_CELL.name}`}
                    placeholder="Habit"
                    value={h.name}
                    onChange={(e) => update((q) => updateHabit(q, h.id, { name: e.target.value }))}
                    className={`min-w-0 text-lg ${cursorCls(at(HABIT_CELL.name))}`}
                  />
                  {progress.elapsed > 0 && (
                    <span className="px-1 font-sans text-xs text-gray-600">
                      met {weeksMet(h, progress.elapsed)} of {progress.elapsed} weeks
                    </span>
                  )}
                </div>
                <label className="flex items-center gap-1 font-sans text-sm text-gray-600">
                  <select
                    aria-label={`Habit ${i + 1} weekly target`}
                    data-pos={`${rowBase + i}:${HABIT_CELL.target}`}
                    value={h.target}
                    onChange={(e) =>
                      update((q) => updateHabit(q, h.id, { target: +e.target.value }))
                    }
                    className={`rounded border border-gray-300 px-1 py-0.5 coarse:min-h-11 ${cursorCls(at(HABIT_CELL.target))}`}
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
                <div className="grid min-w-[26rem] grid-cols-13 gap-1 font-sans coarse:min-w-[40rem]">
                  <WeekHeader className="lg:hidden" progress={progress} />
                  {h.weeks.map((count, w) => (
                    <button
                      key={w}
                      aria-label={`Habit ${i + 1} week ${w + 1}: ${count} of ${h.target}`}
                      data-pos={`${rowBase + i}:${HABIT_CELL.weeks + w}`}
                      title={`Week ${w + 1}`}
                      onClick={() => update((q) => cycleWeek(q, h.id, w))}
                      className={`h-8 rounded text-xs coarse:h-11 ${w >= progress.elapsed ? "opacity-60" : ""} ${w + 1 === progress.week ? "font-bold underline" : ""} outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${
                        isWeekMet(h, w)
                          ? "bg-emerald-700 text-white"
                          : count > 0
                            ? "border-2 border-amber-500 bg-amber-50 text-amber-900"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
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
      <button onClick={onAdd} className={`${smallButton} self-start`}>
        + Add habit
      </button>
    </Section>
  );
}
