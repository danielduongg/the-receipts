# the receipts

AI receipt scanning that reads every line item — not just the total. React + Vite frontend, with a tiny serverless proxy that keeps your Anthropic API key on the server (never in the browser).

## How it works

```
browser (React app)
   │  POST /api/claude   { model, max_tokens, system, messages }
   ▼
serverless function  (api/claude.js on Vercel · netlify/functions/claude.js on Netlify)
   │  adds x-api-key + anthropic-version
   ▼
https://api.anthropic.com/v1/messages
```

The receipt **vision** call, Penny chat, the weekly report, trends read, and quest generation all flow through this one proxy. Because the image request now runs server-side against the real API, **photo scanning works in production** (it couldn't in the prototype preview — that was a sandbox limit, not your code).

Persistence uses `localStorage` (see the `window.storage` shim in `src/main.jsx`), so a user's receipts live on their own device. Swap that shim for a real database + auth when you want cross-device sync.

## Prerequisites

- Node.js 18+ (for the global `fetch` used by the proxies)
- An Anthropic API key — get one at https://console.anthropic.com → Settings → API Keys

## Run it locally

```bash
npm install

# terminal 1 — the local API proxy (holds your key)
ANTHROPIC_API_KEY=sk-ant-... node api/dev-server.js

# terminal 2 — the app (Vite proxies /api → localhost:8787)
npm run dev
```

Open the printed URL (usually http://localhost:5173).

## Deploy to Vercel (recommended)

1. Push this folder to a GitHub repo.
2. On https://vercel.com → **Add New → Project** → import the repo. Vercel auto-detects Vite; `api/claude.js` becomes a serverless function automatically.
3. Project → **Settings → Environment Variables** → add `ANTHROPIC_API_KEY` = your key.
4. **Deploy.** Done — the frontend and `/api/claude` are served from the same domain (no CORS).

```bash
# or from the CLI
npm i -g vercel
vercel            # first run links the project
vercel env add ANTHROPIC_API_KEY
vercel --prod
```

## Deploy to Netlify

1. Push to GitHub → on Netlify **Add new site → Import**. `netlify.toml` sets the build (`npm run build` → `dist`) and maps `/api/claude` to the function.
2. **Site settings → Environment variables** → add `ANTHROPIC_API_KEY`.
3. Deploy.

## The model

`src/App.jsx` sets the model once at the top:

```js
const MODEL = "claude-sonnet-4-6"; // current vision-capable model
```

The prototype used `claude-sonnet-4-20250514`, which is **deprecated and retires 2026-06-15** — that's why this build moves to `claude-sonnet-4-6`. All current Claude models support image input, so receipt scanning works. Check https://docs.claude.com/en/docs/about-claude/models/overview for the latest IDs and pricing, and update this one line if you want a different model.

## Before you go public — protect the proxy

Your proxy spends your API key for **anyone who can reach the URL**. Add at least basic protection before sharing it widely:

- Rate limiting (per IP / per session) on the function.
- A lightweight auth check (signed session, Turnstile/CAPTCHA on the scan action, or a login).
- A monthly spend limit / billing alert in the Anthropic Console.

For a small private test cohort you can ship as-is, but don't post the URL publicly without one of the above.

## Project layout

```
api/claude.js            Vercel serverless proxy
api/dev-server.js        local-only proxy for `npm run dev`
netlify/functions/claude.js   Netlify proxy variant
src/App.jsx              the app (callClaude → /api/claude)
src/main.jsx             React mount + localStorage storage shim
index.html  vite.config.js  vercel.json  netlify.toml
.env.example             the one secret you need
```
