import type { Quarter } from "../quarter";
import { cursorCls, inlineInput, Section, type Focus, type Update } from "./Section";

export function ReviewSection({
  quarter,
  update,
  focused,
  rowBase,
  week,
}: {
  quarter: Quarter;
  update: Update;
  focused: Focus;
  rowBase: number;
  week: number | null;
}) {
  return (
    <Section section="review">
      {week !== null && week >= 6 && week <= 8 && (
        <p className="font-sans text-sm text-amber-800">
          Midpoint check: which goals are on track, and which need a change?
        </p>
      )}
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
              placeholder={
                field === "wins"
                  ? "Which goal moved most, and why?"
                  : "What did you drop or avoid, and why?"
              }
              onChange={(e) => update((q) => ({ ...q, [field]: e.target.value }))}
              className={`${inlineInput} resize-y leading-relaxed ${cursorCls(focused?.index === i)}`}
            />
          </label>
        ))}
      </div>
    </Section>
  );
}
