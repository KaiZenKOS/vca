# CLAUDE.md — SYNESIS (VCA 2026)

Read this file first. It gives the full context of the project to any Claude instance or team member.
Last update: Sunday 6 December 2026, 11:49.

## 1. Rules for every agent

- **Language:** write in simplified French or English (ASD-STE100 style): short sentences, active voice, one word for one meaning. This applies to replies, docs, code comments and commit messages.
- **Commits:** subject format `feat(scope): ...`, `fix(scope): ...`, `docs: ...`. Use only the `trifoil` identity configured in the repository. Do not change `user.name` / `user.email`. No `Co-Authored-By` lines, no "Generated with" lines.
- **Push:** a human pushes. Agents do not push.
- **Quality:** use the skill **KHAOS Anti Slop** (`https://github.com/KaiZenKOS/khaos_anti_slop`). Two passes: before you build, then on the result. No fake features, no invented numbers presented as real. Demo data is SYNTHETIC: say it in the code, the docs, the pitch slide « La démo » and aloud. The app screens no longer show the label (team decision, Sunday 6 Dec, 03:30).
- **Facts:** every number in the pitch has a source. Give a confidence % when a fact is not verified. Below 50 %: mark it "to verify". Never invent.
- **Security (bonus Ship Clean):** no secret in the code or in the client. API keys only in environment variables. Code audit of Sunday 11:40 (Ship Clean tool): fixed at 12:00 the promise findings (`.then` without rejection handler, promise in a test, promise in `try`), `void x.offsetWidth` (now `getBoundingClientRect()`), the empty function, the QR padding loop and the hook-like name `useScenario` (now `applyScenario`); at 12:10 in the same files `Object.assign` → spread (13), `.apply` → spread (16), `indexOf() === 0` → `startsWith` (4); `mobile/src/core/` left git (19,9 % duplicated code); at 12:16 the nested ternaries → small named functions (`link`, `maintenance`, `notify`, `reseau`, `tour`, `ui`), the QR column loop (its counter no longer changes in the body; both QR loops give the same QR as the old code on 6 texts, 200 characters included), a useless assignment (`reseau`), an assignment inside a call (`store`), `insertBefore` → `before()` (`notify`); at 12:20 in `landing.js` 10 nested ternaries, 9 functions moved out of loops or inner functions, 2 misleading one-line statements. The other files: commit 3cec380 (12:18, other session). Left on purpose: the cognitive-complexity findings and the style findings (`globalThis`, optional chain): too risky before the battle.

## 2. The event

| Item | Value | Source |
|---|---|---|
| Event | Vibe Coding Arena II, EuraTechnologies, Lille, 5–6 Dec 2026 | `vca2-lancement-jour-j.pdf` |
| Our arena | Arena 4 · Intelligence collective · **Company Brain** · partner RTK | same |
| Challenge | "Synchronise l'intelligence d'une organisation : que chacun trouve, comprenne et agisse plus vite." | same |
| Idea tracks used | agents that run a workflow end to end; frugal and sovereign AI in companies | same |
| Battles (Sunday 13:00–15:00) | 3 jurors. Team A 1 min problem + solution, team B 1 min, team A 2 min demo, team B 2 min demo, vote | same |
| Battle registration | Sunday 10:00–12:00, by the team captain, on vca.euratechnologies.com/battles | same |
| Final (Sunday 15:30) | 10 teams, 5 min presentation + demo, 5 min jury questions | same |
| Grid (25 pts) | Idea and relevance /5, MVP quality /5, demo quality /5, pitch /5, design and UX /5. **Bonus: Ship Clean** | same + jury screenshot |
| Submission | Sunday 15:00, link on the team page. Every team submits, even if eliminated | same |
| Prizes | 3 000 € / 1 500 € / 500 € (3rd = public vote) | same |
| **Elimination rule** | **No PC on stage.** Presentation and demo run on a **public URL** opened on the organisers' computer. No working link = team eliminated. No sound: add subtitles if there is a video | same |
| Side quest | Use partner tools (RTK, CybeDefend, Diag n'Grow, Inria). The jury sees it in the demo. It counts for the "repêchage" | same |
| Ship Clean | Workshop Diag n'Grow × CybeDefend: "code fast with AI without shipping security holes" | same |
| RTK | Rust Token Killer, CLI proxy that cuts the shell output read by an AI agent (fewer tokens). Workshop: "harness engineering and token consumption" | github.com/rtk-ai/rtk |

## 3. The product

**SYNESIS — the immune system of industry.** Motto: « Une usine apprend. Toutes sont immunisées. »

- SYNESIS reads machine data. It detects a drift and creates a maintenance ticket.
- The technician fixes the problem and closes the ticket. SYNESIS turns the validated fix into an **antibody** (a rule: signal → cause → action → measured result).
- The antibody goes to the other sites. They detect the same drift **before** the failure.
- Raw data stays on each site. Only the lessons travel. The AI never writes to a PLC: a human validates and acts (Industry 5.0).
- **Anonymization (team decision, Sunday 04:30): Presidio, planned, NOT in the demo.** In the real product, the free text of an antibody (cause, action, technician note) goes through Presidio on the site, before the Diffusion agent shares it. Presidio: open source (MIT), first created at Microsoft, now a community project ("Data Privacy Stack", github.com/data-privacy-stack/presidio). English by default: French needs a spaCy model and adapted recognizers. No guarantee to find everything: a human reviews before the share. The demo has no Presidio (Python service; the demo data are synthetic, with no personal data). Never say the demo runs Presidio. An offline prototype exists in `anonymisation/` (Sunday 05:20, Python, not connected to the demo): Presidio 2.2.366 + spaCy model `fr_core_news_md`, SYNESIS recognizers (sites, ISA-5.1 tags, matricules, internal e-mails), a proper-noun filter on the French model, no network call during the analysis; 4 invented antibodies, 18 tests (16 pass, 2 expected failures = known limits). See `docs/recherche/anonymisation-presidio.md` §6 and `anonymisation/README.md`.
- **Zero Fail Goal:** a problem happens only once in the whole network.

Demo setting: **fictional petrochemical sites**, **synthetic data**.
Three detections: compressed-air leak, abnormal pump vibration, sensor damaged by chemicals (physically impossible value jumps).
Two views: **Manager** (sites, losses, antibodies) and **Maintenance** (tickets, cause, action).

Differentiation — **updated Saturday 20:10 after research. Do NOT say "nobody does this".**
- Industrial AI copilots exist (Siemens, Cognite, Sight Machine, Rockwell…): one brain per company.
- Multi-plant predictive maintenance also exists. Example: iFactory markets "when Plant A's motor fails in a vibration pattern, every other plant learns to watch for that signature" (ifactoryapp.com). Federated learning between plants is an active research and vendor topic.
- Our angle (confidence 60 %): those systems share a **model** (opaque weights or a central dataset). SYNESIS shares **readable rules validated by a human**, with the measured result and the list of sites that received them. A jury can read an antibody; nobody can read model weights.
- Possible extension to state as vision, not as fact: antibodies shared **between companies** through European data spaces (Manufacturing-X, Catena-X). Not checked if a product does this.

## 4. The code (`demo/`)

Static site, **no framework, no build, no dependency**. It runs alone in a browser, or with the server engine in `engine/` (Cloudflare).

```
demo/
├── index.html          Réseau: nominal → alert → antibody → site B protected (the step comes from the shared state)
├── manager.html        Manager view: losses (€), sites, antibodies received/sent, search ("Trouver"), share, reset
├── maintenance.html    Maintenance view: ticket queue + detail, "Expliquer la cause", take / close with a measure / reject
├── pitch.html          8 slides (arrow keys, script in assets/pitch.js). Slides 6 and 7 have "À COMPLÉTER" blocks
├── landing.html        public landing page ("/" without a session): animated story, « Tester la démo », « Se connecter »
├── login.html          sign-in: e-mail code (Clerk), « Tester sans compte » (guest), team account
├── 404.html, favicon.svg
├── vercel.json         security headers (strict CSP: no inline script allowed), clean URLs
├── assets/
│   ├── styles.css      shared tokens and components (black, light beam, glass cards, Geist)
│   ├── data.js         ALL synthetic data (signals, related measures, tags, PLC sources and short names, ticket and antibody templates) + AI fallback texts
│   ├── engine.js       the detection rules (pure functions): vibration alarm, antibody trend, air leak, pH glass, reject rate, dew-point margin; correlations (Pearson r) and their reading
│   ├── store.js        shared demo state (localStorage, safe fallback), tickets, antibodies, losses
│   ├── ui.js           shared helpers: sensor chart, state pills (round icon + text), data path, Sources, correlation and knowledge base cards, AI explanation call
│   ├── link.js         link to the server engine (WebSocket, outbox with acks), engine badge, QR join popover, account menu
│   ├── scenarios.js    verified random variants (pump ×3, air, pH, silo), seeded; same code in the engine
│   ├── tour.js/css     guided tour (own code)
│   ├── notify.js/css   bell, live toasts, history panel, browser alerts
│   ├── login.js/css    login page (loads Clerk JS from the instance host)
│   ├── landing.js/css  landing page animations (canvas, no library)
│   ├── qr.js           QR code encoder (own code, byte mode, level M, versions 1–10)
│   ├── agents.js/css   agent dock (orchestrator, watch agents, agents created on demand)
│   ├── reseau.css/js   home page
│   ├── manager.css/js  manager view
│   └── maintenance.css/js  maintenance view
└── api/explain.js      Vercel function (backup host only): POST {ticketId} → {text, model}
engine/                 Cloudflare Worker: serves demo/ and runs the engine (see engine/README.md)
├── src/index.js        Orchestrator, SiteAgent, DiagnosticAgent (Durable Objects), /api/explain with Workers AI, session gate
├── src/auth.js         sessions (HMAC cookie), team accounts (PBKDF2), guest, Clerk token check (JWKS), rate limits
├── scripts/account.mjs make an ACCOUNTS entry or a SESSION_SECRET
├── test/scenarios.test.mjs  checks every number of every variant (node engine/test/scenarios.test.mjs)
├── wrangler.jsonc      production config (Workers AI binding, needs a Cloudflare login)
└── wrangler.local.jsonc  local test without account (npm run dev:local)
anonymisation/          Offline Presidio prototype (Python, NOT in the demo): anonymise.py, config.json, tests, invented examples (see anonymisation/README.md)
```

**Server engine (Cloudflare):** one `Orchestrator` Durable Object per demo network (`?net=` id, random per visitor), one `SiteAgent` per site (its own rule list; it plans when a rule fires with `engine.firstAlert` and sets an alarm; it sends only the alert), one `DiagnosticAgent` created per ticket (Workers AI explanation). Same rule code as the browser. Screens get the state by WebSocket; human actions go to the server (`store.configure({ external, send, offset })`). The engine badge is a round globe icon (top right): a beating dot = online; tooltip and popover give "Moteur edge · city · ms". No engine → "Moteur local", the browser runs the rules (same behavior as before). Raw Durable Objects, not the Agents SDK: the `agents` package (0.35) has many peer dependencies, too risky for the deadline. Checked Sunday 01:50 with `wrangler dev` (local config): two screens on one network (Réseau 1440 px + Maintenance 390 px), full scenario, reset, QR decoded with jsQR; static host fallback checked too. Not checked: a real deploy, Workers AI, a real phone.

**Mockups:** `docs/maquettes/synesis.pen` (Pen.dev). Page "V3 Retouches" is the current design. PNG exports: `docs/maquettes/v3/`.

**Live drift:** a drift is not shown at once. One new measure arrives every 500 ms (accelerated time, 1 s ≈ 5 h: say it aloud, the screen no longer shows it) and the rules run on each one (`store.update()`, called by every page). Timings: site A alarm after 7,5 s (4,9 mm/s), site B preventive ticket 8 s after the share (3,0 mm/s, under the alarm), air leak 8 s, cracked pH glass 5,5 s, "Gel du silo" 5,5 s (rejects 3,2 %; with antibody AB-021: 3 s, rejects still 1,5 %). `store.inject(asset, true)` skips the live part (tests).

**Credible simulated hardware** (sources and confidence: `docs/recherche/materiel-simule.md`). Values are synthetic; formats and orders of magnitude are real.
- Each signal has an ISA-5.1 tag, a PLC and protocol (Siemens S7-1500 / OPC UA, Schneider M580 / Modbus TCP 502), an address (OPC UA NodeId or Modbus register), its ISA-95 levels and related measures on the same window (`store.related`). The Maintenance view shows them in the "Sources" card.
- P-104 / P-220: ISO 10816-7 cat. I zones (A/B 2,5 · B/C 4,0 · C/D 6,6 mm/s), alarm 4,5; bearing temperature rises late (71 °C at the alarm). AB-017 = +1,0 mm/s above the pump's own base (criterion II, 25 % of B/C).
- C-12: air flow +15 % at equal production, specific power stable (6,6 kW per m³/min) → leak, not compressor wear.
- PH-07: scrubber at pH 10,5; glass impedance < 20 MΩ and reading sliding towards pH 7 → cracked glass; the controller then overdoses caustic.
- IM-03 ("Gel du silo", site C): cold pellets under the hall dew point → camera rejects 1,5 → 6 % (PackML `ProdDefectiveCount` over OPC UA, SAP CO11N / Q3 in the ERP). Kind `quality`, rules `rebuts` (base) and `rosee` (AB-021).
- **Simple summaries on the Réseau page, the detail in the other pages** (team decision, Sunday 07:30, "important"). Site cards show site, machine, value, state and curve only. The alert view shows the alarm, the cause line, the buttons and the machine card (reading, chart, confidence). Do not put the PLC, temperature, bearing, data path, correlation or knowledge base back on the Réseau page. One exception (team decision, Sunday 08:50): the « Appris » row of the antibody rule card stays (network learning, bearing 6309 end of life). The arc and the privacy line were fixed for its height (`reseau.css` `.exchange` padding-top 80 px, `.arc` height `calc(100% - 218px)`; checked at 1440×900 only).
- PLCs and temperatures are on screen in the ticket (Maintenance): the data path "Capteurs → Automate → Agent" (`ui.chain`) and the Sources card. The dock says which tags a site agent reads on which PLC.
- Correlations: the diagnostic agent computes Pearson r between the signal and each related measure on the 20-measure window (`engine.correlate`, `store.correlations`). `engine.deduce` writes what it means from these numbers (rule text, not AI). Card "Corrélations · Agent Diagnostic" in the ticket (Maintenance); on the Réseau page only the dock log gives r. The server adds the r values to the AI prompt (`correlationContext` in `engine/src/index.js` and `demo/api/explain.js`), so the AI explanation cites them. Values at the alert: P-104 0,94; P-220 0,95; C-12 power 1,00 / production 0,22; PH-07 impedance 0,88; IM-03 margin −0,82 / pellets −0,74. See `docs/recherche/materiel-simule.md` §7.
- Knowledge base (no AI, written before any detection), pumps only. `data.parts["6309"]` (SKF 6309-2Z/C3, C = 55,3 kN); each pump has `component` (coupling-side bearing, 2 950 tr/min, load 3,3 kN, PLC run counter in hours) and `watch` = `data.experience["AB-017"]` (network experience: end of life 2,874 billion revolutions, watch from 2,44 billion = 85 %, a design choice; temperature rise +1 °C; `plants: 1`). `engine.js`: `bearingLife` (ISO 281: L10 = (C/P)³ million revolutions = 4,71 billion ≈ 26 600 h), `bearingWatch` (rule AB-017 = vibration +1,0 mm/s over its base AND bearing past 2,44 billion revolutions AND bearing +1 °C over its base), `forecast` (least-squares slope of the last 8 measures, extrapolated to 4,5 / 6,6 / 8,3 mm/s), `knowledge`, `knowledgeText` (sentences for the AI prompt and the fallback; the server adds them to the prompt). Card « Base de connaissance · sans IA » (`ui.knowledge`) in the Maintenance aside (ticket): path pump → bearing, life bar with the network marks, Fiche / Compteur / Réseau / Prévision rows, verdict « Palier possiblement en fin de vie précoce par rapport à la fiche technique » (red on site A, violet with the temperature rise on site B). Values: P-104 at its alert 61 % of L10; P-220 at its preventive ticket 58 %, 2,72 billion revolutions, bearing +3,5 °C. After the repair: « Roulement neuf · compteur à 0 ». Sources and limits: `docs/recherche/materiel-simule.md` §8.
- Losses are in euros per plant hour (`lossPerHour`: leak 2, pH 9, rejects 8, pumps 0) and run for at most 48 plant hours. The old "12 € / min" for a leak was physically wrong.

**Mobile app (`mobile/`):** React Native (Expo SDK 58), frontend only, same synthetic data. It is an extra: the public web URL stays the official demo. `mobile/src/core/` is a copy of `demo/assets/` made by `mobile/sync.js` (at `npm install`, before `npm start`, or `npm run sync`). It is not in git since Sunday 12:01: the code audit counted it as 19,9 % duplicated code. Not tested on a real phone. It does not show the correlation card and the knowledge base card yet, and it has no agent dock. See `mobile/README.md`.

**CSP rule:** `vercel.json` forbids inline `<script>`. Put every script in `assets/*.js`. Inline `style` attributes are allowed.

Market figure for the pitch (confidence 60 %, sources disagree): predictive maintenance market USD 10–14 bn in 2025, growth > 20 %/year (360iResearch, Fortune Business Insights, Research and Markets); SMEs have the fastest growth (Mordor Intelligence). Give the range, never one exact number.

Design rules: background #060507, one light beam, glass cards. **Color has a meaning:** red = alarm, violet = antibody, neutral = normal. One font: Geist, weights 400 and 500. Spacing on a 4 px grid. Respect `prefers-reduced-motion`. Motion has no library: CSS plus `ui.js` helpers (`rise`/`enter` for entrances, `count` for numbers), the wave is a canvas in `reseau.js`. Only an open alarm blinks. Every button works. No "Données synthétiques" label and no demo words on the app screens (team decision, Sunday 03:30): the presenter says it, the pitch slide shows it. State labels are a round icon + colored text (`ui.pill`), not a boxed badge.

AI flow: the browser sends only a ticket id (and its network id). On Cloudflare, the diagnostic agent of the ticket answers: OpenAI-compatible provider if its secrets exist, else Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`), label "Agent Diagnostic · IA <model> · instance <id>". The server builds the prompt from its own whitelist (no prompt injection), calls an OpenAI-compatible endpoint, with a timeout of 8 s. If the API fails or is not configured, the page shows the text written for the detection rule, labelled "Agent Diagnostic · explication de la règle". With the API: "Agent Diagnostic · IA <model>". Never label the written text as AI.

Agent dock (`assets/agents.js`, `assets/agents.css`, on Réseau, Maintenance, Manager), redesigned Sunday 04:30 (cleaner, better motion). A centered glass capsule at the bottom of the screen. On the bus: the orchestrator as the hub (larger orb), 3 watch agents (Veille A/B/C), the agents created on demand (Diagnostic per ticket, Anticorps, Diffusion) and the technician as a human. Each agent shows one short state (« alarme », « analyse… », « cause · 85 % », « règle validée »…); the full text and the instance id are in the tooltip. The agent of the last log line glows (`speaking`). Motion without library (WAAPI + CSS): a new agent glides out of the hub (`spawned`; `pop` when the bus overflows or for the human), packets run along the bus at constant speed, the log on the right is a one-line ticker (the old line leaves, the new one enters with a blur), the width changes smoothly (FLIP). The round button folds the dock into a 52 px circle (clip-path morph) and opens it again; the choice stays in localStorage. Intro animation once per browser session. ≤ 900 px: the dock becomes a card at the end of the page, log on top. Built only from `store.history()`: every agent and log line matches a real step. Own icons in `agents.js`. The creation class is `spawned` (not `born`: `styles.css` uses `.born` for a card glow). Checked Sunday 04:45 in headless Edge: the dock film (glide, ticker, fold/open, 9 agents at 1440 px), full scenario on the local engine and on the static host, no JS error; with `prefers-reduced-motion`: no running animation (intro, drift, alert, fold/open).

Home page (`index.html`, `reseau.css/js`): the layout of 04:30 (state pill, aligned cards, foot with a line) was removed at 05:05. The team wants the cleaner page of before. Left column: title, motto, two buttons, network losses. Right: the 3 site cards (the middle one higher). The wave canvas is right under the cards (team choice, Sunday 07:20: the wave of the 04:30 layout in the page of before). It is in the `.sites` grid (row 2, `z-index: -1`, negative margins), not absolute at the bottom of the hero, and the hero has no `min-height`. Under the hero: « Autres incidents » (`#extra` in `index.html`). Do not add the pill and the foot again without asking. Site cards and the alert view are short summaries (see the "Simple summaries" rule above; `ui.hardware` and the `.insights` block were removed Sunday 07:30). Checked Sunday 07:30 in headless Edge:
- no horizontal overflow from 1920 to 390 px;
- the dots never touch a card (smallest gap 24 px over 10 s);
- with reduced motion, the wave is drawn once and does not move;
- before scrolling, « Autres incidents » is above the dock when the window is at least 800 px high (1280×800, 1440×900, 1536×864, 1920×960, 1920×1080). At 1366×768 and 1280×720 the dock still covers it: scroll a little. At 1100 px and less, the page is one column (wave under the cards) and scrolls;
- the Réseau page (nominal and alert) has no data path, correlation, knowledge base or Sources block; the ticket MT-0231 in Maintenance has all of them;
- full scenario OK on the local engine (alert, take and close on the phone view, antibody, share, P-220 preventive ticket, QR, reset). One earlier run (07:20) lost the close done on the phone view: the Réseau screen went back to the alert. Cause found Sunday 08:40: the socket was not open at the click, `send()` dropped the action, then the next engine state overwrote it. Fix (`link.js` + `engine/src/index.js`): each action has an id and waits in an outbox (sessionStorage) until the engine acknowledges it; the page re-applies pending actions over each engine state; ping without pong in 4 s or no ack in 5 s → reconnect; the engine keeps the last 100 ids (no double apply). The badge says « N action(s) en attente ». Checked 08:40 in headless Edge: full scenario OK; a drop at the close click → the close leaves 2 s later and the server ends at `done`.

Guided tour (`assets/tour.js`, `assets/tour.css`, team decision Sunday 09:45: own code, not React Joyride, because the site has no React and no dependency). It starts with `?tour=1` on Réseau, Maintenance or Manager (guests after « Tester la démo ») or `SynesisTour.start()`. 11 steps: welcome (button « Repartir de zéro » if a story is already running) → « Rejouer un incident » → site A card → « Ouvrir le ticket » → « Prendre en charge » → close form → share → « Voir le réseau » → rule card → site B → end (link to Manager). Each step waits for the real state (`store`), never a fake step; « Suivant » is on every step (Sunday 10:56): it presses the lit control (or the submit button of the close form), so it does the real action, and it stays greyed while the engine works (alarm, site B ticket); a reset elsewhere brings it back to step 1; the step stays in localStorage across pages. A violet light around the target (it never blocks clicks), a glass card next to it; ≤ 640 px the card is a sheet above the bottom navigation. « Passer la visite » or Escape ends it. Reduced motion: no animation. No demo words in its texts. Checked Sunday 09:55 in the in-app browser: full tour at 1440×900 on the local engine, the Maintenance step at 375×812. Checked 10:56 (518 px wide, local engine): new welcome text, « Suivant » greyed while waiting for the alarm, full tour to the last step with « Suivant » (ticket closed, AB-017 shared, P-220 ticket), no console error.

`.source-list` styles are in `styles.css` (Sources and knowledge base cards in the ticket).

Checked on Saturday 20:00: `node --check` on every JS file, API handler tested with mocks (405, 400, 503, 200, 502), the 4 pages open without JS errors at 1280 px and 390 px, the fallback works. Not checked: a real call to Infomaniak, a real Vercel deploy.

### Run locally

```bat
cd demo
python -m http.server 8000
```

Open http://localhost:8000. `/api/explain` does not exist locally: the fallback text appears. To test the API locally: `npx vercel dev` (needs the Vercel CLI).

### Deploy (Cloudflare, main) — see `engine/README.md`

1. Free Cloudflare account. 2. `cd engine`, `npm install`, `npx wrangler login` (a human). 3. Secrets (a human): `npx wrangler secret put SESSION_SECRET`, `ACCOUNTS`, `CLERK_PUBLISHABLE_KEY` (see engine/README.md « Comptes et connexion »). Without `SESSION_SECRET` every login is off. 4. `npx wrangler deploy`. 5. Test the URL on another computer and on a phone (QR code). Locally the same 3 values are in `engine/.dev.vars` (git ignores it; it has 2 team test accounts, their passwords are in its comments).

### Deploy (Vercel, backup without engine)

**Deployed Sunday 11:07: https://synesis-mu.vercel.app** (Vercel project `kaizen-s-projects/synesis`, deployed with the Vercel CLI from `demo/`, not linked to Git; redeploy: `vercel deploy --prod` in `demo/`). Checked 11:08–11:11: landing, « Tester la démo » → full tour with « Suivant » (local engine), Clerk box on `/login`, security headers on `/` and `/login`. Fix 11:08: `"trailingSlash": false` in `vercel.json` (`/login/` served the login page without CSP; now 308 to `/login`). No AI key set: `/api/explain` answers 503 and the page shows the rule text. Harmless console errors: WebSocket to `/engine/ws` (no Worker), `/auth/me` 404 on the landing, Clerk bot-protection probes on other ports blocked by the CSP. Not checked: the Clerk e-mail code on this domain, a phone. **Redeployed Sunday 11:47** (state of commit `5fa6f6b`: phone layout of the landing, Clerk key from `/api/config`, AI veracity check, no engine icon on a static host). Checked 11:48 on the public URL: the served `landing.css` and `landing.js` have the phone fix; at 390×844 the network stays between the text and the legend (text bottom 555 px, drawing 603–821, legend 836); `/api/config` gives a `pk_test_` key (Vercel variable `CLERK_PUBLISHABLE_KEY`); Clerk box with its e-mail field on `/login`; Réseau page as a guest, no JS error; security headers still on `/` and `/landing`.

Other way (Git import):

1. vercel.com → Add New Project → import `trifoil/vca`.
2. **Root Directory: `demo`**. Framework preset: Other. No build command.
3. Environment variables: `AI_API_URL`, `AI_API_KEY`, `AI_MODEL`.
4. Deploy. Test the URL on another computer and on a phone.
5. Backup: deploy the same folder on Netlify (static only, fallback texts will show).

AI provider: Infomaniak AI Tools (Swiss hosting, OpenAI-compatible API, 1M free credits).
- `AI_API_URL` = `https://api.infomaniak.com/1/ai/{product_id}/openai/chat/completions` (verified in developer.infomaniak.com docs; replace `{product_id}` with your LLM API product id).
- `AI_MODEL` = a model name listed by Infomaniak (for example a Mistral Small model; check the exact name in the Infomaniak manager).
- `AI_API_KEY` = an API token with the AI scope.
- Alternative: Mistral API (EU), also OpenAI-compatible.

Pitch line about hosting: the demo runs on Cloudflare (Vercel as backup) with synthetic data only. The real product runs on site or with a European host.

## 5. Docs

- `docs/cdc/CDC.md` — specification (requirements F1–F7, rules, demo script).
- `docs/recherche/pertes-industrielles.md` — sourced figures with confidence %.
- `docs/recherche/materiel-simule.md` — simulated hardware: ISO 10816-7, compressed air, pH glass, winter scenario, PLC/OPC UA/ISA-95 formats, loss basis, correlations (§7), knowledge base of the 6309 bearing (§8: ISO 281, datasheet, network experience, forecast, limits).
- `docs/recherche/anonymisation-presidio.md` — anonymization of antibody text with Presidio: facts and sources, planned use, limits, status (not in the demo).
- `anonymisation/README.md` — the offline Presidio prototype: install, run, test results, known limits.
- `docs/schemas/` — Mermaid diagrams (functional view).
- `docs/architecture.md` — technical architecture: pages and scripts, Worker and Durable Objects, WebSocket protocol, sessions, Worker vs static host, local dev and checks.
- `docs/securite.md` — security: what is protected and how, known limits, how it was checked, review results, checklist before deploy.
- `docs/confiance.md` — trust in the AI and the data: token economy (≈ 273 tokens per prompt, 220 max out, cache), prompt injection, data integrity, veracity check of AI numbers (`facts.js`), DICP, OWASP LLM Top 10, and a separate part « Limites de l’IA ». Test: `node engine/test/integrity.test.mjs`.
- `docs/rtk.md` — RTK side quest: install on the team PC (Rust 1.91 MSVC beside the default), commands, measured `rtk gain`, how to show it to the jury.
- `docs/pitch/pitch.md` — pitch text and demo script.
- `docs/pitch/questions-jury.md` — likely jury questions with short honest answers.
- Mockups (Claude design canvas, owner only): https://claude.ai/artifact/FrQWy9dLr4YFi1NYWa48Jg

Key sourced figure for the pitch: unplanned downtime costs about **11 %** of revenue of the 500 largest companies (Siemens, *True Cost of Downtime 2024*, 181 interviews; Siemens sells maintenance software → confidence 85 %).

### Accounts, landing, notifications, avoided losses, random scenarios (integrated Sunday 10:15)

- **Accounts** (Worker middleware, `run_worker_first`): every app page and the WebSocket need a session; else `/login?next=`. Public: `/` without a session (landing), `/landing`, `/login`, `/pitch`, `/404`, `/assets/*`. Three ways in: Clerk e-mail code (dev instance `clean-mudfish-1392`, e-mail code only, no password; the server checks the Clerk token with the JWKS, no Clerk secret key), « Tester sans compte » (guest, 2 h, private random network, then `/?tour=1`), team accounts (PBKDF2 hashes in the `ACCOUNTS` secret). The QR code gives a join link valid 15 min. A guest, a Clerk user and a QR phone open only the network of their session (the Worker answers 403 for another `?net=`); a team account chooses its network. A QR phone (technicien) cannot send `reset` or `scenario`. `/api/explain` answers are cached per ticket and variant, 30 calls/min/IP. Security review and fixes: `docs/securite.md` (Sunday 10:41). CSP is relaxed on `/login` only (Clerk hosts). Clerk test user: `synesis+clerk_test@example.com`, code 424242 (Clerk test mode, no e-mail sent). Checked 10:10: sign-up, sign-out, sign-in again. A dev instance shows « Development mode » and has low e-mail limits.
- **Static host (Vercel, Netlify, no Worker), Sunday 10:25:** `assets/gate.js` is a browser gate only. App pages load it first in `<head>` with `data-protect`: the page stays hidden until the visitor has a pass in localStorage (`synesis-pass`: Clerk 12 h, guest 2 h), else « / » goes to `landing.html` and another page to `login.html?next=`. The login page reads the Clerk publishable key from `GET /api/config` (Vercel function `demo/api/config.js`, environment variable `CLERK_PUBLISHABLE_KEY` set in Vercel; no key in the code since Sunday 11:40), else from `assets/config.js` (empty in the repo) and gives the pass after the e-mail code; « Tester sans compte » gives a guest pass and opens `index.html?tour=1`; team accounts are hidden (they need the server). The account menu (link.js) shows the pass and « Se déconnecter » ends it (and the Clerk session). Limit: no server check, anyone can read the files with the developer tools; the data is synthetic. With the Worker the server checks the session (`data-auth="on"`) and gate.js does nothing. `vercel.json`: strict CSP on every page except `/login`, which allows the Clerk hosts (same list as the Worker). Checked 10:25 with `python -m http.server`: « / » → landing, deep page → login → Clerk code → back to the page, landing guest → tour, sign-out; the Worker path still passes the full two-screen test. Not checked on a real Vercel deploy (the `/((?!login).*)` header rule is untested there).
- **Landing** (`landing.html`): problem (11 %, Siemens 2024), how it works (4 steps), agents, data sovereignty, standards. The only number is the 11 % with its source. « Les animations sont des schémas ». Phone layout fixed Sunday 11:25 (a phone screenshot of the Vercel site showed the hero network over the caption, the legend and the pause button): at ≤ 900 px `.hero-text` keeps a bottom margin `clamp(240px, 72vw, 320px)` and `heroNetwork()` sizes the drawing to the free band between the text and the legend. Checked 11:25 at 360×700, 375×667, 390×844 and 412×780 (canvas pixel scan: the drawing stays in the band, no side scroll). Other pages at 390 px: no overflow; the Manager table header is hidden on purpose (screen readers only); the agent row scrolls sideways and follows the speaking agent. Not checked: a real phone.
- **Notifications** (`notify.js`): bell with unread count, toasts in the other tabs (alarm, diagnosis, take, close, share, protected), history panel, optional browser alerts. Built from `store.history()` only.
- **Avoided losses** (Manager): physical quantities first (breakdowns, stop hours, parts, kWh, soda), switch « Calculer en euros » with 5 editable costs (500 €/h stop is a low hypothesis; 0,15 €/kWh and 0,40 €/kg still « à vérifier »). 7 synthetic events, 17 800 € at default costs; P-220 counts after its preventive ticket is closed (22 000 €). No « synthétique » word on screen (team rule); the doc is `docs/recherche/materiel-simule.md` § 6.1.
- **Random scenarios** (`scenarios.js`): 3 pump variants (P-112/P-236, P-131/P-208, P-108/P-251) + air C-21, pH-12, press IM-05. Every number is computed and checked (10 707 checks). The battle story stays the default; « Recommencer » / « Réinitialiser » bring it back. The tour starts a random variant. Variant 2 (4-pole motor under ISO 10816-7): confidence 70 %, à vérifier. Doc: `materiel-simule.md` § 9.
- Checked Sunday 10:15 on the local engine: full two-screen scenario with a guest session (alert, take, close, share, site B preventive ticket, QR, reset), no JS error; guest from the landing to the tour; Clerk sign-in. Not checked: a real deploy, a real phone, Workers AI.

## 6. TODO (priority order)

- [ ] Deploy `engine/` on Cloudflare (`npx wrangler deploy`), test the public URL and the QR code on a phone. Vercel = backup. (owner: ?)
- [ ] Get an Infomaniak or Mistral key, set the 3 env vars, test "Expliquer la cause". (owner: ?)
- [ ] Fill pitch slides 6 (business model) and 7 (team). Do not invent prices or clients.
- [ ] Write and time the 1-min battle pitch + 2-min demo script. Rehearse aloud.
- [ ] Captain: register for battles Sunday 10:00–12:00.
- [ ] Side quest: use RTK while coding and show `rtk gain` (installed Sunday 10:50, 16 commands, 1 700 tokens saved = 17,7 % at 10:56, see `docs/rtk.md`; global hook `rtk init -g` installed 11:20 with the owner's OK, active in new Claude Code sessions; run `rtk gain` again before the battle). Ask CybeDefend for a security check (Ship Clean; our own review: `docs/securite.md`).
- [x] ISA-101: grey screens, color reserved for alarms and abnormal states — confirmed (ISA blog, ABB, control.com).
- [x] 4,5 mm/s: pumps follow ISO 10816-7 (not 10816-3). Alarm 4,5 is in zone C (B/C 4,0), under 1,25 × B/C — see `docs/recherche/materiel-simule.md`.
- [ ] Verify the electricity price (0,15 €/kWh) and the caustic price (0,40 €/kg) used for the losses (confidence 45–50 %).
- [x] Competitors: multi-plant sharing exists (see section 3). Positioning updated.
- [ ] Before each demo: click "Réinitialiser" (Manager) so the story starts clean.
- [ ] Backup: record a short demo video with subtitles.
- [ ] Sunday 15:00: put the link on the team page.
