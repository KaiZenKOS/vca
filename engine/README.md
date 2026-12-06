# SYNESIS engine (Cloudflare Workers + Durable Objects)

One Worker serves the demo pages (`../demo`) and runs the engine. One public URL.

## What runs on the server

| Object | One per | Role |
|---|---|---|
| `Orchestrator` | demo network | Shared state, human actions, live WebSocket screens. Creates the diagnostic agents. |
| `SiteAgent` (Veille A/B/C) | site and network | Keeps its own rule list. Plans when a rule fires on its own measures (an alarm, no polling). Sends only the alert, never the measures. |
| `DiagnosticAgent` | ticket and run | Created on demand. Asks the AI for an explanation (Workers AI, or an OpenAI-compatible provider). |

- The rules are the same code as in the browser: `demo/assets/engine.js` and `store.js`.
- All data is synthetic.
- A "network" is a random id (`?net=xxxxxx`). Each visitor gets one. The QR code (engine badge) opens the Maintenance view of the same network on a phone.
- No engine (static host, Vercel backup, no network): the pages show "Moteur local" and run the rules in the browser.

## Run locally

```powershell
cd engine
npm install
npm run dev:local
```

Open http://127.0.0.1:8787. Create `.dev.vars` first (see « Comptes et connexion »), else the login stays off. `dev:local` uses `wrangler.local.jsonc` (no Workers AI binding, no account needed): "Expliquer la cause" shows the rule text, labelled as such. `npm run dev` uses Workers AI and needs `npx wrangler login`.

## Deploy (free Workers plan)

1. Create a free Cloudflare account.
2. `npx wrangler login` (opens the browser).
3. `npx wrangler deploy` from this folder. The URL is `https://synesis.<your-subdomain>.workers.dev`.
4. Test the URL on another computer and on a phone (scan the QR code).

Optional AI provider instead of Workers AI (secrets, never in the code):
`npx wrangler secret put AI_API_URL`, `AI_API_KEY`, `AI_MODEL`.

## Comptes et connexion

Every request goes first through `fetch()` in `src/index.js` (`assets.run_worker_first`). It is the login middleware (`src/auth.js`, WebCrypto only).

- **Public:** `/`, `/landing`, `/login`, `/join`, `/pitch`, `/404`, `/favicon.svg`, `/robots.txt`, `/engine/health`, `/assets/*`, `/auth/*`. `/` shows the app with a session, else the landing page (same URL).
- **Everything else needs a session:** a page sends you to `/login?next=…`; `/engine/ws` and `/api/explain` answer 401.
- **Session:** our own signed cookie (HMAC-SHA256, key `SESSION_SECRET`), `HttpOnly`, `SameSite=Lax`, `__Host-synesis` + `Secure` on https.
- **Ways in** (page `/login`):
  1. **E-mail code (Clerk)**, no password. The page loads clerk-js from the Clerk Frontend API host and sends the Clerk session token once to `POST /auth/clerk`. The Worker checks it (RS256, JWKS of the instance cached 10 min, `iss`, `exp`/`nbf` ±5 s, `azp` = our origin, `sts` not pending), then sets our cookie (12 h). Each Clerk user gets a demo network derived from the Clerk user id: the same on every device. No Clerk secret key is needed.
  2. **« Tester sans compte »** (`POST /auth/guest`): a guest session of 2 h with a new private demo network. The guest lands on the Réseau page with the guided tour (`/?tour=1`).
  3. **« Accès équipe »**: e-mail + password of the `ACCOUNTS` secret (12 h).
- **QR code:** with the engine online, the QR code of the engine popover holds a join link (`/join?t=…`, 15 min). A phone opens the Maintenance view of the same network as « Technicien invité » (8 h), without password.
- **Rate limits** (Workers Rate Limiting, per IP): `LOGIN_LIMIT` 10 team logins per minute; `GUEST_LIMIT` 30 guest sessions or Clerk sign-ins per minute.
- **CSP:** only `/login` allows the Clerk hosts (Frontend API host, `challenges.cloudflare.com`, `*.protect.clerk.com`, `img.clerk.com`, `blob:` workers). Every other page keeps `script-src 'self'`.
- **Fail closed:** without a valid `SESSION_SECRET`, nothing opens (`/auth/*` answers 503, the login page says so). Without valid `ACCOUNTS`, only the team login is off. Without `CLERK_PUBLISHABLE_KEY`, the page hides the e-mail code block.

Variables:

| Name | What | Secret? |
|---|---|---|
| `SESSION_SECRET` | 32 characters or more: `node scripts/account.mjs --secret` | yes |
| `ACCOUNTS` | JSON array of team accounts, one entry per `node scripts/account.mjs --email … --name "…" --company "…" --role manager\|technicien` (prints the PBKDF2 hash; without `--password` it makes a strong password and shows it once) | yes |
| `CLERK_PUBLISHABLE_KEY` | `pk_test_…` or `pk_live_…` from the Clerk dashboard (API keys). Public by design | no, but set it like a secret so it stays out of the repo |
| `CLERK_JWKS_URL` | **Tests only.** A local JWKS file. Ignored unless the Worker runs on `127.0.0.1`/`localhost` and the URL is local too | no |

Local: copy `.dev.vars.example` to `.dev.vars` (never committed) and fill it, then `npm run dev:local`.

Production (from this folder, after `npx wrangler login`):

```powershell
node scripts/account.mjs --secret | npx wrangler secret put SESSION_SECRET
npx wrangler secret put ACCOUNTS               # paste the JSON array on one line
npx wrangler secret put CLERK_PUBLISHABLE_KEY  # paste pk_test_… (or pk_live_…)
npx wrangler deploy
```

Clerk dashboard: allow e-mail code sign-in (no password), and sign-up if testers must create an account. A development instance (`pk_test_`) shows a « Development mode » mark and has low e-mail limits; use a production instance for a real event.

## Limits (free plan, from developers.cloudflare.com, December 2026)

- Durable Objects: SQLite backend only, 100 000 requests per day, 13 000 GB-s per day.
- The engine does not poll: one alarm per detection, WebSocket hibernation, "ping" answered without waking the object.
- Max 40 screens per network.
