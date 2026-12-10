import type { ReactNode } from "react";
import {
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
  rowCls,
  Section,
  smallButton,
  type Focus,
  WrapInput,
  type Update,
} from "./Section";

const STATUS: Record<GoalStatus, { label: string; cls: string; icon: ReactNode }> = {
  "not-started": {
    label: "Not started",
    cls: "text-gray-500 hover:text-gray-700",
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
  onAdd,
}: {
  quarter: Quarter;
  update: Update;
  focused: Focus;
  rowBase: number;
  onAdd: () => void;
}) {
  const { done, inProgress, total } = goalSummary(quarter);
  return (
    <Section
      section="goals"
      aside={
        <span className="font-sans text-sm text-gray-500" aria-label="Goals done">
          {done}/{total} done · {inProgress} in progress
        </span>
      }
    >
      {quarter.goals.length === 0 && (
        <p className="font-sans text-gray-600">
          No goals yet — press <kbd className="font-mono">2</kbd> then{" "}
          <kbd className="font-mono">o</kbd> to add your first. Aim for 3–5.
        </p>
      )}
      <ul className="flex flex-col gap-1">
        {quarter.goals.map((g, i) => {
          const at = (cell: number) => focused?.index === i && focused.cell === cell;
          const status = STATUS[g.status];
          const done = g.status === "done";
          return (
            <li
              key={g.id}
              className={`group flex items-start gap-2 rounded px-1 py-0.5 ${rowCls(focused?.index === i)}`}
            >
              <button
                aria-label={`Goal ${i + 1} status: ${status.label}. Activate to change`}
                data-pos={`${rowBase + i}:${GOAL_CELL.status}`}
                title={`${status.label} — click to change`}
                onClick={() => update((q) => cycleGoalStatus(q, g.id))}
                className={`mt-0.5 shrink-0 rounded-full outline-none coarse:mt-0 coarse:min-h-11 coarse:min-w-11 coarse:p-2 focus-visible:ring-2 focus-visible:ring-gray-400 ${status.cls} ${at(GOAL_CELL.status) ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
              >
                <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
                  {status.icon}
                </svg>
              </button>
              <WrapInput
                aria-label={`Goal ${i + 1} title`}
                data-pos={`${rowBase + i}:${GOAL_CELL.title}`}
                placeholder="Outcome, e.g. 10 paying customers by Mar 31"
                value={g.title}
                onChange={(e) => update((q) => updateGoal(q, g.id, { title: e.target.value }))}
                className={`min-w-0 flex-1 text-lg ${done ? "text-gray-500 line-through" : ""} ${cursorCls(at(GOAL_CELL.title))}`}
              />
              <button
                aria-label={`Delete goal ${i + 1}`}
                onClick={() => update((q) => removeGoal(q, g.id))}
                className={`${smallButton} shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100`}
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      {quarter.goals.length > 5 && (
        <p className="font-sans text-sm text-amber-800">Fewer goals get finished.</p>
      )}
      <button onClick={onAdd} className={`${smallButton} self-start`}>
        + Add goal
      </button>
    </Section>
  );
}
