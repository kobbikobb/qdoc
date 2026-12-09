import { formatQuarterKey, goalSummary, WEEKS } from "./quarter";
import type { Quarter, QuarterKey } from "./quarter";

const cell = (s: string) => s.replace(/[\\|]/g, "\\$&").replace(/\s+/g, " ").trim();
const line = (s: string) => s.replace(/\s+/g, " ").trim();
const MARK = { "not-started": " ", "in-progress": "~", done: "x" } as const;

export function quarterToMarkdown(key: QuarterKey, q: Quarter): string {
  const out: string[] = [`# ${formatQuarterKey(key)}`, ""];
  out.push("## Theme", "", q.theme.trim() || "_Not set_", "");

  out.push("## Goals", "");
  if (q.goals.length === 0) out.push("_No goals_");
  if (q.goals.length) {
    const { done, inProgress, total } = goalSummary(q);
    out.push(`Goals: ${done}/${total} done, ${inProgress} in progress`, "");
  }
  for (const g of q.goals) {
    const target = line(g.target);
    out.push(
      `- [${MARK[g.status]}] ${line(g.title) || "Untitled"}${target ? ` — target: ${target}` : ""}`,
    );
  }
  out.push("");

  out.push("## Habits", "");
  if (q.habits.length === 0) out.push("_No habits_");
  else {
    const weeks = Array.from({ length: WEEKS }, (_, i) => `W${i + 1}`);
    out.push(`| Habit | Target/wk | ${weeks.join(" | ")} |`);
    out.push(`| --- | --- | ${weeks.map(() => "---").join(" | ")} |`);
    for (const h of q.habits) {
      out.push(`| ${cell(h.name) || "Untitled"} | ${h.target} | ${h.weeks.join(" | ")} |`);
    }
  }
  out.push("");

  out.push("## Review", "", "### Wins", "", q.wins.trim() || "_None yet_", "");
  out.push("### Lessons", "", q.lessons.trim() || "_None yet_", "");
  return out.join("\n");
}
