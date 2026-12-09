import type { ReactNode } from "react";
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

const STATUS: Record<GoalStatus, { label: string; cls: string; icon: ReactNode }> = {
  "not-started": {
    label: "Not started",
    cls: "text-gray-300 hover:text-gray-400",
    icon: <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  },
  "in-progress": {
    label: "In progress",
    cls: "text-amber-500 hover:text-amber-600",
    icon: (
      <>
        <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 2.75a7.25 7.25 0 0 0 0 14.5z" fill="currentColor" />
      </>
    ),
  },
  done: {
    label: "Done",
    cls: "text-emerald-600 hover:text-emerald-700",
    icon: (
      <>
        <circle cx="10" cy="10" r="8" fill="currentColor" />
        <path
          d="m6.4 10.2 2.4 2.4 4.8-5"
          fill="none"
          stroke="white"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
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
          const done = g.status === "done";
          return (
            <li
              key={g.id}
              className={`group flex items-center gap-2 rounded px-1 py-0.5 ${rowCls(focused?.index === i)}`}
            >
              <button
                aria-label={`Goal ${i + 1} status: ${status.label}. Activate to change`}
                data-pos={`${rowBase + i}:${GOAL_CELL.status}`}
                title={`${status.label} — click to change`}
                onClick={() => update((q) => cycleGoalStatus(q, g.id))}
                className={`shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${status.cls} ${at(GOAL_CELL.status) ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
              >
                <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
                  {status.icon}
                </svg>
              </button>
              <input
                aria-label={`Goal ${i + 1} title`}
                data-pos={`${rowBase + i}:${GOAL_CELL.title}`}
                placeholder="Goal"
                value={g.title}
                onChange={(e) => update((q) => updateGoal(q, g.id, { title: e.target.value }))}
                className={`${inlineInput} min-w-0 flex-[2] text-lg ${done ? "text-gray-400 line-through" : ""} ${cursorCls(at(GOAL_CELL.title))}`}
              />
              <input
                aria-label={`Goal ${i + 1} target`}
                data-pos={`${rowBase + i}:${GOAL_CELL.target}`}
                placeholder="Target"
                value={g.target}
                onChange={(e) => update((q) => updateGoal(q, g.id, { target: e.target.value }))}
                className={`${inlineInput} min-w-0 flex-1 text-base placeholder:text-gray-300 ${done ? "text-gray-400" : "text-gray-500"} ${cursorCls(at(GOAL_CELL.target))}`}
              />
              <button
                aria-label={`Delete goal ${i + 1}`}
                onClick={() => update((q) => removeGoal(q, g.id))}
                className={`${smallButton} shrink-0 text-gray-400 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100`}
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
