# qdoc

A quarterly goal and habit tracker that feels like editing a document. Data lives in your browser (localStorage); download it as Markdown any time.

Stack: Vite + React + Tailwind, served as static assets on Cloudflare Workers (free tier).

```sh
npm install
npm run dev        # local dev
npm test           # unit tests
npm run typecheck
npm run deploy     # build + wrangler deploy
```

## CI/CD

`.github/workflows/deploy.yml` runs typecheck, tests and build on every PR, and deploys on push to `main`.
Requires repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
