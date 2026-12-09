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

## CI/CD

`.github/workflows/ci.yml` runs on every PR and push to `main`: lint/format/typecheck, unit tests (80% coverage threshold), Playwright e2e, and `npm audit` (high+). Pushes to `main` deploy only if all pass, then publish a GitHub Release (`v0.1.<run number>`, auto-generated notes). CodeQL and Dependabot are enabled; `main` is protected and requires these checks via PR.
Requires repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

TypeScript is pinned to 6.0.x until typescript-eslint supports 7.
