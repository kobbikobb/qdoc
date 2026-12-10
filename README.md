# qdoc

A quarterly goal and habit tracker that feels like editing a document. Data lives in your browser (localStorage); download it as Markdown any time.

Stack: Vite + React + Tailwind, served as static assets on Cloudflare Workers (free tier).

```sh
npm install
npm run dev           # local dev
npm run check         # lint + format check + typecheck + unit tests with coverage
npm run test:e2e      # Playwright smoke test (needs: npx playwright install chromium)
npm run format        # auto-format
npm run deploy        # build + wrangler deploy
```

## Keyboard (vim-style)

The whole app works without a mouse. `NORMAL` mode is the default; `i`/`a`/`Enter`/`cc` edit the focused text field (`INSERT`), `Esc` or `Ctrl-[` saves and returns. Press `?` for the in-app reference.

Each quarter is one document. Press `2` then `o` to add a goal, or `3` then `o` to add a habit. Type its name and press `Esc` to finish. You can also click **+ Add goal** or **+ Add habit**.

| Keys                                                                                      | Action                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1` `2` `3` `4`, `]]` `[[`                                                                | jump to Theme, Goals, Habits, Review / next, previous section. The last active section is remembered                                                                                                                                                                |
| `j` `k` / `↓` `↑`                                                                         | next / previous row of the section                                                                                                                                                                                                                                  |
| `h` `l` / `←` `→`, `0`, `$`                                                               | move between cells (goal: status, title; habit: name, target, 13 weeks)                                                                                                                                                                                             |
| `gg` `G`                                                                                  | first / last row of the section                                                                                                                                                                                                                                     |
| `gt` `gT` `T`                                                                             | next / previous / today's quarter                                                                                                                                                                                                                                   |
| `o` `O`                                                                                   | new goal or habit below / above (in Goals or Habits; also works when the section is empty)                                                                                                                                                                          |
| `dd`, `yy` `p`, `u`, `Ctrl-r`                                                             | delete goal/habit ("Deleted goal — u to undo"), copy / paste a goal or habit below (habit weeks cleared), undo, redo                                                                                                                                                |
| `↓` `↑` (text fields), `Ctrl`/`Alt` + `↓` `↑` `→` `←`, or `J` `K` `L` `H` (in INSERT)     | save and jump to the next / previous row or field in the section, staying in INSERT. Use `Alt` where the OS reserves `Ctrl+Arrow` (macOS) or the browser claims `Ctrl+J/K/H`. At the edges the key is left to the browser. Editable fields: titles and habit target |
| `x` `Space`, `.`                                                                          | cycle goal status / habit week cell; `.` repeats the last `x`, `Space`, `+` or `-` (a new count overrides)                                                                                                                                                          |
| `+` `-`                                                                                   | habit weekly target ±1 (on name or target cell)                                                                                                                                                                                                                     |
| `:export` `:w` `:wq` `ZZ` `:q` `:export json` `:import` `:carry` `:help` `:goal` `:habit` | command line (`Esc` cancels). Exports are named `qdoc-<quarter>.md`; `:q` just says data is saved automatically. `:export json` / the Backup button download all data; `:import` restores a backup after confirmation                                               |

Unknown keys show "Unknown key: X — ? for help". Esc on a just-created, still-blank goal/habit removes it (blank rows are also skipped by the export). `w` / `b` move to the next / previous cell and continue across rows in the section. The status line hints at the useful keys until you have used the keyboard a while (flag `qdoc:seen-hints`); a first-run banner can be dismissed (`qdoc:banner-dismissed`). Counts work but must start with `5`-`9` (`7j`, `5+`, `51j`): a bare `1`-`4` jumps to a section, and once a count is pending digits extend it. Ctrl/Meta/Alt shortcuts (except `Ctrl-r`, `Ctrl-[`) and `Tab` are left to the browser. The key logic is a pure reducer in `src/vim/`.

## Setup wizard

Opening a blank current or future quarter shows a wizard: "what is your primary mission?" (Lose weight, Get stronger, Become a better developer, …) with a theme, goals and habits you can edit before applying. If the previous quarter has content, "Copy from Q…" is the first choice. `↑↓`/`jk`/`1`-`9` choose, `Enter` selects, `Esc` skips (or goes back). Start it any time with `:wizard` or the Wizard button (it replaces the quarter's theme, goals and habits). Templates live in `src/templates.ts`.

## Quarter awareness

The header shows "Week N of 13" for the current quarter ("Ended" / "Starts …" otherwise); the current week is highlighted in the habit grid and future weeks are dimmed. Each habit shows "met X of N weeks" (N = weeks so far, including the current one). On an empty quarter, a prompt offers to carry over open goals and all habits from the previous quarter (or type `:carry`). The Markdown export starts with a front-matter block (quarter, export date), adds a Met column, and shows future weeks as "—".

## Data safety

Data lives in `localStorage` (`qdoc:state`). If a write fails (quota, private mode) a red "Not saved" banner appears. Unreadable data is never overwritten: it is copied to `qdoc:state:corrupt-<timestamp>` and nothing is written until you edit. Changes made in another tab are picked up automatically. Use Backup / `:import` to move data between browsers.

## CI/CD

`.github/workflows/ci.yml` runs on every PR and push to `main`: lint/format/typecheck, unit tests (80% coverage threshold), Playwright e2e, and `npm audit` (high+). Pushes to `main` deploy only if all pass, then publish a GitHub Release (`v0.1.<run number>`, auto-generated notes). CodeQL and Dependabot are enabled; `main` is protected and requires these checks via PR.
Requires repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

TypeScript is pinned to 6.0.x until typescript-eslint supports 7.
