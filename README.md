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

| Keys                                                           | Action                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `j` `k` / `↓` `↑`                                              | next / previous row (theme, goals, habits, wins, lessons)                                                                                                                                                                                                      |
| `h` `l` / `←` `→`, `0`, `$`                                    | move between cells (goal: title, target, status; habit: name, target, 13 weeks)                                                                                                                                                                                |
| `gg` `G`, `3G`, `]]` `[[`                                      | first / last / nth row, next / previous section                                                                                                                                                                                                                |
| `gt` `gT` `T`                                                  | next / previous / today's quarter                                                                                                                                                                                                                              |
| `o` `O`                                                        | new goal or habit below / above (on Theme: first goal; on Wins/Lessons: new habit)                                                                                                                                                                             |
| `dd`, `u`, `Ctrl-r`                                            | delete goal/habit, undo, redo                                                                                                                                                                                                                                  |
| `Ctrl`/`Alt` + `↓` `↑` `→` `←`, or `J` `K` `L` `H` (in INSERT) | save and jump to the next / previous row or field, staying in INSERT. Use `Alt` where the OS reserves `Ctrl+Arrow` (macOS) or the browser claims `Ctrl+J/K/H`. At the edges the key is left to the browser. Editable fields: titles, goal target, habit target |
| `x` `Space`                                                    | cycle goal status (not started → in progress → done) / cycle habit week cell                                                                                                                                                                                   |
| `+` `-`                                                        | habit weekly target ±1 (on name or target cell)                                                                                                                                                                                                                |
| `:export` `:w` `:help` `:goal` `:habit`                        | command line (`Esc` cancels)                                                                                                                                                                                                                                   |

Counts work (`3j`, `2l`, `5+`). Ctrl/Meta/Alt shortcuts (except `Ctrl-r`, `Ctrl-[`) and `Tab` are left to the browser. The key logic is a pure reducer in `src/vim/`.

## CI/CD

`.github/workflows/ci.yml` runs on every PR and push to `main`: lint/format/typecheck, unit tests (80% coverage threshold), Playwright e2e, and `npm audit` (high+). Pushes to `main` deploy only if all pass, then publish a GitHub Release (`v0.1.<run number>`, auto-generated notes). CodeQL and Dependabot are enabled; `main` is protected and requires these checks via PR.
Requires repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

TypeScript is pinned to 6.0.x until typescript-eslint supports 7.
