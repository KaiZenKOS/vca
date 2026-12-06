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

Open http://127.0.0.1:8787. `dev:local` uses `wrangler.local.jsonc` (no Workers AI binding, no account needed): "Expliquer la cause" shows the rule text, labelled as such. `npm run dev` uses Workers AI and needs `npx wrangler login`.

## Deploy (free Workers plan)

1. Create a free Cloudflare account.
2. `npx wrangler login` (opens the browser).
3. `npx wrangler deploy` from this folder. The URL is `https://synesis.<your-subdomain>.workers.dev`.
4. Test the URL on another computer and on a phone (scan the QR code).

Optional AI provider instead of Workers AI (secrets, never in the code):
`npx wrangler secret put AI_API_URL`, `AI_API_KEY`, `AI_MODEL`.

## Limits (free plan, from developers.cloudflare.com, December 2026)

- Durable Objects: SQLite backend only, 100 000 requests per day, 13 000 GB-s per day.
- The engine does not poll: one alarm per detection, WebSocket hibernation, "ping" answered without waking the object.
- Max 40 screens per network.
