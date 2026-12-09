import { addGoal, goalSummary, removeGoal, updateGoal, type Quarter } from "../quarter";
import { GOAL_CELL } from "../vim/cursor";
import {
  cursorCls,
  inlineInput,
  rowCls,
  Section,
  smallButton,
  type Focus,
  type Update,
} from "./Section";

export function GoalsSection({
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
  const { done, total } = goalSummary(quarter);
  return (
    <Section
      title="Goals"
      aside={
        <span className="font-sans text-sm text-gray-500" aria-label="Goals done">
          {done}/{total} done
        </span>
      }
    >
      <ul className="flex flex-col gap-1">
        {quarter.goals.map((g, i) => {
          const at = (cell: number) => focused?.index === i && focused.cell === cell;
          return (
            <li
              key={g.id}
              className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded px-1 py-0.5 ${rowCls(focused?.index === i)}`}
            >
              <input
                aria-label={`Goal ${i + 1} title`}
                data-pos={`${rowBase + i}:${GOAL_CELL.title}`}
                placeholder="Goal"
                value={g.title}
                onChange={(e) => update((q) => updateGoal(q, g.id, { title: e.target.value }))}
                className={`${inlineInput} min-w-0 flex-1 basis-48 text-lg ${g.done ? "text-gray-400 line-through" : ""} ${cursorCls(at(GOAL_CELL.title))}`}
              />
              <input
                type="range"
                min={0}
                max={100}
                aria-label={`Goal ${i + 1} progress`}
                value={g.progress}
                onChange={(e) => update((q) => updateGoal(q, g.id, { progress: +e.target.value }))}
                className="w-40 accent-gray-900 sm:w-56 lg:w-80"
              />
              <span className="flex items-center gap-0.5 font-sans text-sm text-gray-500">
                <input
                  type="number"
                  min={0}
                  max={100}
                  aria-label={`Goal ${i + 1} percent`}
                  data-pos={`${rowBase + i}:${GOAL_CELL.progress}`}
                  value={g.progress}
                  onChange={(e) =>
                    update((q) => updateGoal(q, g.id, { progress: +e.target.value }))
                  }
                  className={`${inlineInput} w-14 text-right tabular-nums ${cursorCls(at(GOAL_CELL.progress))}`}
                />
                %
              </span>
              <input
                type="checkbox"
                aria-label={`Goal ${i + 1} done`}
                data-pos={`${rowBase + i}:${GOAL_CELL.done}`}
                checked={g.done}
                onChange={(e) => update((q) => updateGoal(q, g.id, { done: e.target.checked }))}
                className={`size-5 shrink-0 accent-gray-900 ${cursorCls(at(GOAL_CELL.done))}`}
              />
              <button
                aria-label={`Delete goal ${i + 1}`}
                onClick={() => update((q) => removeGoal(q, g.id))}
                className={smallButton}
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => update((q) => addGoal(q, crypto.randomUUID()))}
        className={`${smallButton} self-start`}
      >
        + Add goal
      </button>
    </Section>
  );
}
