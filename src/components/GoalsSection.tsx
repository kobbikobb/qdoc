import { addGoal, goalSummary, removeGoal, updateGoal, type Quarter } from "../quarter";
import { inlineInput, Section, smallButton, type Update } from "./Section";

export function GoalsSection({ quarter, update }: { quarter: Quarter; update: Update }) {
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
      <ul className="flex flex-col gap-2">
        {quarter.goals.map((g, i) => (
          <li key={g.id} className="flex items-center gap-3">
            <input
              type="checkbox"
              aria-label={`Goal ${i + 1} done`}
              checked={g.done}
              onChange={(e) => update((q) => updateGoal(q, g.id, { done: e.target.checked }))}
              className="size-4 shrink-0 accent-gray-900"
            />
            <input
              aria-label={`Goal ${i + 1} title`}
              placeholder="Goal"
              value={g.title}
              onChange={(e) => update((q) => updateGoal(q, g.id, { title: e.target.value }))}
              className={`${inlineInput} flex-1 text-lg ${g.done ? "text-gray-400 line-through" : ""}`}
            />
            <input
              type="range"
              min={0}
              max={100}
              aria-label={`Goal ${i + 1} progress`}
              value={g.progress}
              onChange={(e) => update((q) => updateGoal(q, g.id, { progress: +e.target.value }))}
              className="w-24 accent-gray-900"
            />
            <span className="w-10 text-right font-sans text-sm text-gray-500 tabular-nums">
              {g.progress}%
            </span>
            <button
              aria-label={`Delete goal ${i + 1}`}
              onClick={() => update((q) => removeGoal(q, g.id))}
              className={smallButton}
            >
              ✕
            </button>
          </li>
        ))}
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
