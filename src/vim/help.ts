export type HelpGroup = { title: string; keys: [string, string][] };

export const HELP: HelpGroup[] = [
  {
    title: "Move",
    keys: [
      ["j / k  ↓ / ↑", "next / previous row"],
      ["h / l  ← / →", "previous / next cell in the row"],
      ["0 / $", "first / last cell"],
      ["gg / G", "first / last row of the tab"],
      ["1 2 3 4", "switch tab: Theme, Goals, Habits, Review"],
      ["]] / [[", "next / previous tab"],
      ["gt / gT", "next / previous quarter"],
      ["T", "today's quarter"],
      ["5j, 7l …", "counts (start with 5-9; 1-4 switch tabs, then digits extend)"],
    ],
  },
  {
    title: "Edit",
    keys: [
      ["i  a  Enter  cc", "edit the text field (INSERT)"],
      ["Esc  Ctrl-[", "leave INSERT / cancel"],
      ["Ctrl/Alt + ↓ ↑  or  J K", "INSERT: save, next / previous row in the tab"],
      ["Ctrl/Alt + → ←  or  L H", "INSERT: next / previous field in the row"],
      ["o / O", "new goal / habit below / above (Goals, Habits tabs)"],
      ["dd", "delete goal or habit"],
      ["u / Ctrl-r", "undo / redo"],
    ],
  },
  {
    title: "Act",
    keys: [
      ["x  Space", "cycle goal status / habit week"],
      ["+ / -", "habit weekly target ±1"],
    ],
  },
  {
    title: "Commands",
    keys: [
      [":export  :w", "download Markdown"],
      [":goal  :habit", "append a goal / habit"],
      [":carry", "copy open goals + habits from the previous quarter"],
      [":export json  :import", "backup all data / restore a backup"],
      [":help  ?", "show this help"],
    ],
  },
];
