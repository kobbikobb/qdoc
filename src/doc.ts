export type Block =
  | { kind: "heading"; index: number; level: number; text: string }
  | { kind: "goal"; index: number; text: string; done: boolean }
  | { kind: "text"; index: number; text: string }
  | { kind: "blank"; index: number };

const HEADING = /^(#{1,6})\s+(.*)$/;
const GOAL = /^\s*[-*]\s+\[([ xX])\]\s?(.*)$/;

export function parseDoc(doc: string): Block[] {
  return doc.split("\n").map((line, index): Block => {
    const goal = GOAL.exec(line);
    if (goal) return { kind: "goal", index, text: goal[2], done: goal[1] !== " " };
    const heading = HEADING.exec(line);
    if (heading) return { kind: "heading", index, level: heading[1].length, text: heading[2] };
    if (line.trim() === "") return { kind: "blank", index };
    return { kind: "text", index, text: line };
  });
}

export function toggleGoal(doc: string, index: number): string {
  const lines = doc.split("\n");
  const line = lines[index];
  if (line === undefined || !GOAL.test(line)) return doc;
  lines[index] = line.replace(/\[([ xX])\]/, (_, mark: string) => (mark === " " ? "[x]" : "[ ]"));
  return lines.join("\n");
}

export function addGoal(doc: string, text: string): string {
  const goal = text.replace(/\s+/g, " ").trim();
  if (!goal) return doc;
  const base = doc === "" || doc.endsWith("\n") ? doc : doc + "\n";
  return `${base}- [ ] ${goal}\n`;
}

export function countGoals(doc: string): { done: number; total: number } {
  const goals = parseDoc(doc).filter((b) => b.kind === "goal");
  return { done: goals.filter((g) => g.done).length, total: goals.length };
}
