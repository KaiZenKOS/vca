# CLAUDE.md — SYNESIS (VCA 2026)

Read this file first. It gives the full context of the project to any Claude instance or team member.
Last update: Saturday 5 December 2026, 20:30.

## 1. Rules for every agent

- **Language:** write in simplified French or English (ASD-STE100 style): short sentences, active voice, one word for one meaning. This applies to replies, docs, code comments and commit messages.
- **Commits:** subject format `feat(scope): ...`, `fix(scope): ...`, `docs: ...`. Use only the `trifoil` identity configured in the repository. Do not change `user.name` / `user.email`. No `Co-Authored-By` lines, no "Generated with" lines.
- **Push:** a human pushes. Agents do not push.
- **Quality:** use the skill **KHAOS Anti Slop** (`https://github.com/KaiZenKOS/khaos_anti_slop`). Two passes: before you build, then on the result. No fake features, no invented numbers presented as real, label demo data as SYNTHETIC.
- **Facts:** every number in the pitch has a source. Give a confidence % when a fact is not verified. Below 50 %: mark it "to verify". Never invent.
- **Security (bonus Ship Clean):** no secret in the code or in the client. API keys only in environment variables.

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
├── 404.html, favicon.svg
├── vercel.json         security headers (strict CSP: no inline script allowed), clean URLs
├── assets/
│   ├── styles.css      shared tokens and components (black, light beam, glass cards, Geist)
│   ├── data.js         ALL synthetic data (signals, related measures, tags, PLC sources, ticket and antibody templates) + AI fallback texts
│   ├── engine.js       the detection rules (pure functions): vibration alarm, antibody trend, air leak, pH glass, reject rate, dew-point margin
│   ├── store.js        shared demo state (localStorage, safe fallback), tickets, antibodies, losses
│   ├── ui.js           shared helpers: sensor chart, pills, AI explanation call
│   ├── link.js         link to the server engine (WebSocket), engine badge, QR code popover
│   ├── qr.js           QR code encoder (own code, byte mode, level M, versions 1–10)
│   ├── agents.js/css   agent dock (orchestrator, watch agents, agents created on demand)
│   ├── reseau.css/js   home page
│   ├── manager.css/js  manager view
│   └── maintenance.css/js  maintenance view
└── api/explain.js      Vercel function (backup host only): POST {ticketId} → {text, model}
engine/                 Cloudflare Worker: serves demo/ and runs the engine (see engine/README.md)
├── src/index.js        Orchestrator, SiteAgent, DiagnosticAgent (Durable Objects), /api/explain with Workers AI
├── wrangler.jsonc      production config (Workers AI binding, needs a Cloudflare login)
└── wrangler.local.jsonc  local test without account (npm run dev:local)
```

**Server engine (Cloudflare):** one `Orchestrator` Durable Object per demo network (`?net=` id, random per visitor), one `SiteAgent` per site (its own rule list; it plans when a rule fires with `engine.firstAlert` and sets an alarm; it sends only the alert), one `DiagnosticAgent` created per ticket (Workers AI explanation). Same rule code as the browser. Screens get the state by WebSocket; human actions go to the server (`store.configure({ external, send, offset })`). No engine → badge "Moteur local", the browser runs the rules (same behavior as before). Raw Durable Objects, not the Agents SDK: the `agents` package (0.35) has many peer dependencies, too risky for the deadline. Checked Sunday 01:50 with `wrangler dev` (local config): two screens on one network (Réseau 1440 px + Maintenance 390 px), full scenario, reset, QR decoded with jsQR; static host fallback checked too. Not checked: a real deploy, Workers AI, a real phone.

**Mockups:** `docs/maquettes/synesis.pen` (Pen.dev). Page "V3 Retouches" is the current design. PNG exports: `docs/maquettes/v3/`.

**Live drift:** a drift is not shown at once. One new measure arrives every 500 ms (accelerated time, 1 s ≈ 5 h, shown on screen) and the rules run on each one (`store.update()`, called by every page). Timings: site A alarm after 7,5 s (4,9 mm/s), site B preventive ticket 8 s after the share (3,0 mm/s, under the alarm), air leak 8 s, cracked pH glass 5,5 s, "Gel du silo" 5,5 s (rejects 3,2 %; with antibody AB-021: 3 s, rejects still 1,5 %). `store.inject(asset, true)` skips the live part (tests).

**Credible simulated hardware** (sources and confidence: `docs/recherche/materiel-simule.md`). Values are synthetic; formats and orders of magnitude are real.
- Each signal has an ISA-5.1 tag, a PLC and protocol (Siemens S7-1500 / OPC UA, Schneider M580 / Modbus TCP 502), an address (OPC UA NodeId or Modbus register), its ISA-95 levels and related measures on the same window (`store.related`). The Maintenance view shows them in the "Sources" card.
- P-104 / P-220: ISO 10816-7 cat. I zones (A/B 2,5 · B/C 4,0 · C/D 6,6 mm/s), alarm 4,5; bearing temperature rises late (71 °C at the alarm). AB-017 = +1,0 mm/s above the pump's own base (criterion II, 25 % of B/C).
- C-12: air flow +15 % at equal production, specific power stable (6,6 kW per m³/min) → leak, not compressor wear.
- PH-07: scrubber at pH 10,5; glass impedance < 20 MΩ and reading sliding towards pH 7 → cracked glass; the controller then overdoses caustic.
- IM-03 ("Gel du silo", site C): cold pellets under the hall dew point → camera rejects 1,5 → 6 % (PackML `ProdDefectiveCount` over OPC UA, SAP CO11N / Q3 in the ERP). Kind `quality`, rules `rebuts` (base) and `rosee` (AB-021).
- Losses are in euros per plant hour (`lossPerHour`: leak 2, pH 9, rejects 8, pumps 0) and run for at most 48 plant hours. The old "12 € / min" for a leak was physically wrong.

**Mobile app (`mobile/`):** React Native (Expo SDK 58), frontend only, same synthetic data. It is an extra: the public web URL stays the official demo. `mobile/src/core/` is a copy of `demo/assets/` (`npm run sync`). Not tested on a real phone. See `mobile/README.md`.

**CSP rule:** `vercel.json` forbids inline `<script>`. Put every script in `assets/*.js`. Inline `style` attributes are allowed.

Market figure for the pitch (confidence 60 %, sources disagree): predictive maintenance market USD 10–14 bn in 2025, growth > 20 %/year (360iResearch, Fortune Business Insights, Research and Markets); SMEs have the fastest growth (Mordor Intelligence). Give the range, never one exact number.

Design rules: background #060507, one light beam, glass cards. **Color has a meaning:** red = alarm, violet = antibody, neutral = normal. One font: Geist, weights 400 and 500. Spacing on a 4 px grid. Respect `prefers-reduced-motion`. Motion has no library: CSS plus `ui.js` helpers (`rise`/`enter` for entrances, `count` for numbers), the wave is a canvas in `reseau.js`. Only an open alarm blinks. Every button works. The text "Données synthétiques" stays on every page.

AI flow: the browser sends only a ticket id (and its network id). On Cloudflare, the diagnostic agent of the ticket answers: OpenAI-compatible provider if its secrets exist, else Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`), label "Agent Diagnostic · IA <model> · instance <id>". The server builds the prompt from its own whitelist (no prompt injection), calls an OpenAI-compatible endpoint, with a timeout of 8 s. If the API fails or is not configured, the page shows the text written for the detection rule, labelled "Agent Diagnostic · explication de la règle". With the API: "Agent Diagnostic · IA <model>". Never label the written text as AI.

Agent dock (`assets/agents.js`, `assets/agents.css`, on Réseau, Maintenance, Manager): orchestrator, 3 watch agents, and agents created on demand (Diagnostic per ticket, Anticorps, Diffusion), plus the technician as a human. Built only from `store.history()`: every agent and log line matches a real step. Own icons in `agents.js`. The creation class is `spawned` (not `born`: `styles.css` uses `.born` for a card glow). Checked Sunday 01:25 in headless Edge: full scenario at 1440 px and 390 px, no JS error, no horizontal overflow, no motion with `prefers-reduced-motion`.

Checked on Saturday 20:00: `node --check` on every JS file, API handler tested with mocks (405, 400, 503, 200, 502), the 4 pages open without JS errors at 1280 px and 390 px, the fallback works. Not checked: a real call to Infomaniak, a real Vercel deploy.

### Run locally

```bat
cd demo
python -m http.server 8000
```

Open http://localhost:8000. `/api/explain` does not exist locally: the fallback text appears. To test the API locally: `npx vercel dev` (needs the Vercel CLI).

### Deploy (Cloudflare, main) — see `engine/README.md`

1. Free Cloudflare account. 2. `cd engine`, `npm install`, `npx wrangler login` (a human). 3. `npx wrangler deploy`. 4. Test the URL on another computer and on a phone (QR code).

### Deploy (Vercel, backup without engine)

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
- `docs/recherche/materiel-simule.md` — simulated hardware: ISO 10816-7, compressed air, pH glass, winter scenario, PLC/OPC UA/ISA-95 formats, loss basis.
- `docs/schemas/` — Mermaid diagrams.
- `docs/pitch/pitch.md` — pitch text and demo script.
- `docs/pitch/questions-jury.md` — likely jury questions with short honest answers.
- Mockups (Claude design canvas, owner only): https://claude.ai/artifact/FrQWy9dLr4YFi1NYWa48Jg

Key sourced figure for the pitch: unplanned downtime costs about **11 %** of revenue of the 500 largest companies (Siemens, *True Cost of Downtime 2024*, 181 interviews; Siemens sells maintenance software → confidence 85 %).

## 6. TODO (priority order)

- [ ] Deploy `engine/` on Cloudflare (`npx wrangler deploy`), test the public URL and the QR code on a phone. Vercel = backup. (owner: ?)
- [ ] Get an Infomaniak or Mistral key, set the 3 env vars, test "Expliquer la cause". (owner: ?)
- [ ] Fill pitch slides 6 (business model) and 7 (team). Do not invent prices or clients.
- [ ] Write and time the 1-min battle pitch + 2-min demo script. Rehearse aloud.
- [ ] Captain: register for battles Sunday 10:00–12:00.
- [ ] Side quest: use RTK while coding and show `rtk gain`; ask CybeDefend for a security check (Ship Clean).
- [x] ISA-101: grey screens, color reserved for alarms and abnormal states — confirmed (ISA blog, ABB, control.com).
- [x] 4,5 mm/s: pumps follow ISO 10816-7 (not 10816-3). Alarm 4,5 is in zone C (B/C 4,0), under 1,25 × B/C — see `docs/recherche/materiel-simule.md`.
- [ ] Verify the electricity price (0,15 €/kWh) and the caustic price (0,40 €/kg) used for the losses (confidence 45–50 %).
- [x] Competitors: multi-plant sharing exists (see section 3). Positioning updated.
- [ ] Before each demo: click "Réinitialiser la démo" (Manager) so the story starts clean.
- [ ] Backup: record a short demo video with subtitles.
- [ ] Sunday 15:00: put the link on the team page.
