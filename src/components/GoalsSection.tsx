import {
  addGoal,
  cycleGoalStatus,
  goalSummary,
  removeGoal,
  updateGoal,
  type GoalStatus,
  type Quarter,
} from "../quarter";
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

const STATUS: Record<GoalStatus, { label: string; icon: string; cls: string }> = {
  "not-started": {
    label: "Not started",
    icon: "○",
    cls: "bg-gray-100 text-gray-500 hover:bg-gray-200",
  },
  "in-progress": {
    label: "In progress",
    icon: "◐",
    cls: "bg-amber-100 text-amber-900 hover:bg-amber-200",
  },
  done: { label: "Done", icon: "●", cls: "bg-gray-900 text-white hover:bg-gray-700" },
};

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
  const { done, inProgress, total } = goalSummary(quarter);
  return (
    <Section
      title="Goals"
      aside={
        <span className="font-sans text-sm text-gray-500" aria-label="Goals done">
          {done}/{total} done · {inProgress} in progress
        </span>
      }
    >
      <ul className="flex flex-col gap-1">
        {quarter.goals.map((g, i) => {
          const at = (cell: number) => focused?.index === i && focused.cell === cell;
          const status = STATUS[g.status];
          return (
            <li
              key={g.id}
              className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded px-1 py-0.5 ${rowCls(focused?.index === i)}`}
            >
              <input
                aria-label={`Goal ${i + 1} title`}
                data-pos={`${rowBase + i}:${GOAL_CELL.title}`}
                placeholder="Goal"
                value={g.title}
                onChange={(e) => update((q) => updateGoal(q, g.id, { title: e.target.value }))}
                className={`${inlineInput} min-w-0 flex-1 basis-48 text-lg ${g.status === "done" ? "text-gray-400 line-through" : ""} ${cursorCls(at(GOAL_CELL.title))}`}
              />
              <input
                aria-label={`Goal ${i + 1} target`}
                data-pos={`${rowBase + i}:${GOAL_CELL.target}`}
                placeholder="Target"
                value={g.target}
                onChange={(e) => update((q) => updateGoal(q, g.id, { target: e.target.value }))}
                className={`${inlineInput} min-w-0 flex-1 basis-40 sm:max-w-xs lg:max-w-sm ${cursorCls(at(GOAL_CELL.target))}`}
              />
              <button
                aria-label={`Goal ${i + 1} status: ${status.label}`}
                data-pos={`${rowBase + i}:${GOAL_CELL.status}`}
                title="Click to change status"
                onClick={() => update((q) => cycleGoalStatus(q, g.id))}
                className={`w-32 shrink-0 rounded px-2 py-1 font-sans text-sm outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${status.cls} ${at(GOAL_CELL.status) ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
              >
                {status.icon} {status.label}
              </button>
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
