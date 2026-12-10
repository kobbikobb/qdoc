import { MAX_TARGET, WEEKS, clamp, type Quarter } from "./quarter";

export type Template = {
  id: string;
  mission: string;
  theme: string;
  goals: string[];
  habits: [name: string, target: number][];
};

export const TEMPLATES: Template[] = [
  {
    id: "lose-weight",
    mission: "Lose weight",
    theme: "A lighter, healthier me",
    goals: [
      "Reach my target weight",
      "Build a simple weekly meal plan I can stick to",
      "Find a sustainable form of exercise I enjoy",
    ],
    habits: [
      ["Weigh in", 1],
      ["Walk 30 minutes", 5],
      ["Cook at home", 5],
      ["No sugary drinks", 6],
    ],
  },
  {
    id: "get-stronger",
    mission: "Get stronger",
    theme: "Strength first",
    goals: [
      "Hit a new personal best on my main lifts",
      "Follow a structured program for the full quarter",
      "Improve mobility and recovery",
    ],
    habits: [
      ["Strength training", 3],
      ["Protein with every meal", 6],
      ["Stretch / mobility", 4],
      ["Sleep 7+ hours", 5],
    ],
  },
  {
    id: "better-developer",
    mission: "Become a better developer",
    theme: "Deliberate practice",
    goals: [
      "Ship one meaningful side project",
      "Go deep on one new technology or concept",
      "Share what I learn (talk, post or write-up)",
    ],
    habits: [
      ["Code for 30 minutes", 5],
      ["Read code or docs", 3],
      ["Write notes on what I learned", 2],
      ["Review someone else's code", 2],
    ],
  },
  {
    id: "learn-something",
    mission: "Learn something new",
    theme: "Curious and consistent",
    goals: ["Reach a clear milestone in my subject", "Complete one real project with it"],
    habits: [
      ["Study session", 4],
      ["Practice by doing", 3],
      ["Review notes", 2],
    ],
  },
  {
    id: "sleep-energy",
    mission: "Sleep better and feel energized",
    theme: "Rest, recover, repeat",
    goals: ["Wake up rested most days", "Have a calm evening routine"],
    habits: [
      ["In bed by 23:00", 5],
      ["No screens last hour", 5],
      ["Morning daylight / walk", 5],
      ["Caffeine cutoff by 14:00", 6],
    ],
  },
  {
    id: "save-money",
    mission: "Get my finances in order",
    theme: "Money with a plan",
    goals: ["Build or grow an emergency fund", "Cut recurring spend I do not value"],
    habits: [
      ["Log spending", 5],
      ["Weekly money check-in", 1],
      ["No impulse purchases", 6],
    ],
  },
  {
    id: "mindful",
    mission: "Be calmer and more present",
    theme: "Slow down",
    goals: ["Build a lasting meditation practice", "Spend more focused time with people I love"],
    habits: [
      ["Meditate 10 minutes", 5],
      ["Journal", 4],
      ["Time outside", 4],
      ["Phone-free meal", 5],
    ],
  },
];

export type Draft = { theme: string; goals: string[]; habits: [string, number][] };

export const draftOf = (t: Template): Draft => ({
  theme: t.theme,
  goals: [...t.goals],
  habits: t.habits.map(([n, c]) => [n, c]),
});

// Replaces theme, goals and habits; wins and lessons are kept.
export function applyDraft(q: Quarter, d: Draft, id: () => string): Quarter {
  return {
    ...q,
    theme: d.theme.trim(),
    goals: d.goals
      .filter((g) => g.trim())
      .map((title) => ({ id: id(), title: title.trim(), status: "not-started" as const })),
    habits: d.habits
      .filter(([name]) => name.trim())
      .map(([name, target]) => ({
        id: id(),
        name: name.trim(),
        target: clamp(target, 1, MAX_TARGET),
        weeks: Array(WEEKS).fill(0),
      })),
  };
}
