import type { Quarter } from "../quarter";
import { cursorCls, inlineInput, Section, type Update } from "./Section";

export function ThemeSection({
  quarter,
  update,
  focused,
}: {
  quarter: Quarter;
  update: Update;
  focused: boolean;
}) {
  return (
    <Section section="theme">
      <input
        aria-label="Theme"
        data-pos="0:0"
        placeholder="What is this quarter about?"
        value={quarter.theme}
        onChange={(e) => update((q) => ({ ...q, theme: e.target.value }))}
        className={`${inlineInput} text-xl italic ${cursorCls(focused)}`}
      />
    </Section>
  );
}
