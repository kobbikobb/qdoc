import type { Quarter } from "../quarter";
import { inlineInput, Section, type Update } from "./Section";

export function ReviewSection({ quarter, update }: { quarter: Quarter; update: Update }) {
  return (
    <Section title="Review">
      {(["wins", "lessons"] as const).map((field) => (
        <label key={field} className="flex flex-col gap-1">
          <span className="font-sans text-sm font-medium text-gray-500">
            {field === "wins" ? "Wins" : "Lessons"}
          </span>
          <textarea
            value={quarter[field]}
            rows={3}
            placeholder={field === "wins" ? "What went well?" : "What would you change?"}
            onChange={(e) => update((q) => ({ ...q, [field]: e.target.value }))}
            className={`${inlineInput} resize-y leading-relaxed`}
          />
        </label>
      ))}
    </Section>
  );
}
