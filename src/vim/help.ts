export type HelpGroup = { title: string; keys: [string, string][] };

export const QUICK_START: [string, string][] = [
  ["2 then o / 3 then o", "add a goal / habit and type its name"],
  ["Esc", "finish typing (back to NORMAL)"],
  ["j / k", "move between rows;  1–4 jump to sections"],
  ["x", "toggle a goal's status / tick a habit week"],
  ["u", "undo;  dd deletes the row"],
  [":export", "download Markdown;  :export json for a backup"],
];

export const HELP: HelpGroup[] = [
  {
    title: "Move",
    keys: [
      ["j / k  ↓ / ↑", "next / previous row in the section"],
      ["h / l  ← / →", "previous / next cell in the row"],
      ["0 / $", "first / last cell"],
      ["gg / G", "first / last row of the section"],
      ["1 2 3 4", "jump to Theme, Goals, Habits, Review"],
      ["]] / [[", "next / previous section"],
      ["gt / gT", "next / previous quarter"],
      ["T", "today's quarter"],
      ["w / b", "next / previous cell (continues onto the next / previous row)"],
      ["5j, 7l …", "counts must START with 5–9 (a bare 1–4 jumps); more digits extend: 13x"],
    ],
  },
  {
    title: "Edit",
    keys: [
      ["i  a  Enter  cc", "edit the text field (INSERT)"],
      ["Esc  Ctrl-[", "leave INSERT / cancel"],
      ["↓ ↑  Ctrl/Alt + ↓ ↑  or  J K", "INSERT: save, next / previous row in the section"],
      ["Ctrl/Alt + → ←  or  L H", "INSERT: next / previous field in the row"],
      ["o / O", "new goal / habit below / above (in Goals or Habits)"],
      ["dd", "delete goal or habit"],
      ["u / Ctrl-r", "undo / redo"],
      ["yy / p", "copy a goal or habit / paste it below (habit weeks cleared)"],
    ],
  },
  {
    title: "Act",
    keys: [
      ["x  Space", "cycle goal status / habit week"],
      ["+ / -", "habit weekly target ±1"],
      [".", "repeat the last x, Space, + or - (a count overrides)"],
    ],
  },
  {
    title: "Commands",
    keys: [
      [":export  :w  :wq  ZZ", "download Markdown"],
      [":q", "nothing to quit — data is saved automatically"],
      [":goal  :habit", "append a goal / habit"],
      [":carry", "copy open goals + habits from the previous quarter"],
      [":wizard", "start the setup wizard (mission templates)"],
      [":export json  :import", "backup all data / restore a backup"],
      [":help  ?", "show this help"],
    ],
  },
];
