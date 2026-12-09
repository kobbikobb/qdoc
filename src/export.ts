import { formatQuarterKey, goalSummary, quarterProgress, WEEKS, weeksMet } from "./quarter";
import type { Quarter, QuarterKey } from "./quarter";

const cell = (s: string) => s.replace(/[\\|]/g, "\\$&").replace(/\s+/g, " ").trim();
const line = (s: string) => s.replace(/\s+/g, " ").trim();
const MARK = { "not-started": " ", "in-progress": "~", done: "x" } as const;

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Blank rows (created with o and never filled in) are not exported.
const withoutBlank = (q: Quarter): Quarter => ({
  ...q,
  goals: q.goals.filter((g) => g.title.trim()),
  habits: q.habits.filter((h) => h.name.trim()),
});

export function quarterToMarkdown(key: QuarterKey, raw: Quarter, today = new Date()): string {
  const q = withoutBlank(raw);
  const { elapsed } = quarterProgress(key, today);
  const out: string[] = [
    "---",
    `quarter: ${formatQuarterKey(key)}`,
    `exported: ${isoDate(today)}`,
    "---",
    "",
    `# ${formatQuarterKey(key)}`,
    "",
  ];
  out.push("## Theme", "", q.theme.trim() || "_Not set_", "");

  out.push("## Goals", "");
  if (q.goals.length === 0) out.push("_No goals_");
  if (q.goals.length) {
    const { done, inProgress, total } = goalSummary(q);
    out.push(`Goals: ${done}/${total} done, ${inProgress} in progress`, "");
  }
  for (const g of q.goals) {
    out.push(`- [${MARK[g.status]}] ${line(g.title)}`);
  }
  out.push("");

  out.push("## Habits", "");
  if (q.habits.length === 0) out.push("_No habits_");
  else {
    const weeks = Array.from({ length: WEEKS }, (_, i) => `W${i + 1}`);
    out.push(`| Habit | Target/wk | Met | ${weeks.join(" | ")} |`);
    out.push(`| --- | --- | --- | ${weeks.map(() => "---").join(" | ")} |`);
    for (const h of q.habits) {
      const cells = h.weeks.map((c, w) => (w < elapsed ? c : "—"));
      const met = elapsed ? `${weeksMet(h, elapsed)}/${elapsed}` : "—";
      out.push(`| ${cell(h.name)} | ${h.target} | ${met} | ${cells.join(" | ")} |`);
    }
  }
  out.push("");

  out.push("## Review", "", "### Wins", "", q.wins.trim() || "_None yet_", "");
  out.push("### Lessons", "", q.lessons.trim() || "_None yet_", "");
  return out.join("\n");
}
