export type HelpGroup = { title: string; keys: [string, string][] };

export const HELP: HelpGroup[] = [
  {
    title: "Move",
    keys: [
      ["j / k  ↓ / ↑", "next / previous row"],
      ["h / l  ← / →", "previous / next cell in the row"],
      ["0 / $", "first / last cell"],
      ["gg / G", "first / last row (3G = row 3)"],
      ["]] / [[", "next / previous section"],
      ["gt / gT", "next / previous quarter"],
      ["T", "today's quarter"],
      ["3j, 2l …", "counts work with most commands"],
    ],
  },
  {
    title: "Edit",
    keys: [
      ["i  a  Enter  cc", "edit the text field (INSERT)"],
      ["Esc  Ctrl-[", "leave INSERT / cancel"],
      ["Ctrl/Alt + ↓ ↑  or  J K", "INSERT: save, jump to next / previous row"],
      ["Ctrl/Alt + → ←  or  L H", "INSERT: next / previous field in the row"],
      ["o / O", "new goal or habit below / above"],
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
      [":help  ?", "show this help"],
    ],
  },
];
