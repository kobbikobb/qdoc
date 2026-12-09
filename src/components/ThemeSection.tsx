import type { Quarter } from "../quarter";
import { inlineInput, Section, type Update } from "./Section";

export function ThemeSection({ quarter, update }: { quarter: Quarter; update: Update }) {
  return (
    <Section title="Theme">
      <input
        aria-label="Theme"
        placeholder="What is this quarter about?"
        value={quarter.theme}
        onChange={(e) => update((q) => ({ ...q, theme: e.target.value }))}
        className={`${inlineInput} text-xl italic`}
      />
    </Section>
  );
}
