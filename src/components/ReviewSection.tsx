import type { Quarter } from "../quarter";
import { cursorCls, inlineInput, Section, type Focus, type Update } from "./Section";

export function ReviewSection({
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
    <Section title="Review">
      <div className="grid gap-6 md:grid-cols-2">
        {(["wins", "lessons"] as const).map((field, i) => (
          <label key={field} className="flex flex-col gap-1">
            <span className="font-sans text-sm font-medium text-gray-500">
              {field === "wins" ? "Wins" : "Lessons"}
            </span>
            <textarea
              data-pos={`${rowBase + i}:0`}
              value={quarter[field]}
              rows={4}
              placeholder={field === "wins" ? "What went well?" : "What would you change?"}
              onChange={(e) => update((q) => ({ ...q, [field]: e.target.value }))}
              className={`${inlineInput} resize-y leading-relaxed ${cursorCls(focused?.index === i)}`}
            />
          </label>
        ))}
      </div>
    </Section>
  );
}
