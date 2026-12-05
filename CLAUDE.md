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

Static site, **no framework, no build, no dependency**. One serverless function for the AI.

```
demo/
├── index.html          Réseau: 4-step scenario, the antibody travels from site A to site B
├── manager.html        Manager view: KPIs, sites table, search ("Trouver"), antibody list + detail, reset button
├── maintenance.html    Maintenance view: kanban, "Expliquer la cause" calls the AI; closing a ticket creates an antibody shown in Manager
├── pitch.html          8 slides (arrow keys, script in assets/pitch.js). Slides 6 and 7 have "À COMPLÉTER" blocks
├── 404.html, favicon.svg
├── vercel.json         security headers (strict CSP: no inline script allowed), clean URLs
├── assets/
│   ├── styles.css      shared tokens and components (dark zinc, Geist)
│   ├── data.js         ALL synthetic data + pre-written AI fallback texts
│   ├── store.js        shared demo state between pages (localStorage, safe fallback)
│   ├── reseau.css/js   home page
│   ├── manager.css/js  manager view
│   └── maintenance.css/js  maintenance view
└── api/explain.js      Vercel function: POST {ticketId} → {text, model}
```

**CSP rule:** `vercel.json` forbids inline `<script>`. Put every script in `assets/*.js`. Inline `style` attributes are allowed.

Market figure for the pitch (confidence 60 %, sources disagree): predictive maintenance market USD 10–14 bn in 2025, growth > 20 %/year (360iResearch, Fortune Business Insights, Research and Markets); SMEs have the fastest growth (Mordor Intelligence). Give the range, never one exact number.

Design rules: background #09090b, zinc greys. **Color has a meaning:** red = alarm, blue = antibody, green = normal. No other accent. Fonts Geist and Geist Mono. Respect `prefers-reduced-motion`. Every button works. The "DONNÉES SYNTHÉTIQUES" badge stays on every page.

AI flow: the browser sends only a ticket id. The server builds the prompt from its own whitelist (no prompt injection), calls an OpenAI-compatible endpoint, with a timeout of 8 s. If the API fails or is not configured, the page shows the pre-written text **and says so** ("Réponse préenregistrée").

Checked on Saturday 20:00: `node --check` on every JS file, API handler tested with mocks (405, 400, 503, 200, 502), the 4 pages open without JS errors at 1280 px and 390 px, the fallback works. Not checked: a real call to Infomaniak, a real Vercel deploy.

### Run locally

```bat
cd demo
python -m http.server 8000
```

Open http://localhost:8000. `/api/explain` does not exist locally: the fallback text appears. To test the API locally: `npx vercel dev` (needs the Vercel CLI).

### Deploy (Vercel)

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

Pitch line about hosting: the demo runs on Vercel with synthetic data only. The real product runs on site or with a European host.

## 5. Docs

- `docs/cdc/CDC.md` — specification (requirements F1–F7, rules, demo script).
- `docs/recherche/pertes-industrielles.md` — sourced figures with confidence %.
- `docs/schemas/` — Mermaid diagrams.
- `docs/pitch/pitch.md` — pitch text and demo script.
- `docs/pitch/questions-jury.md` — likely jury questions with short honest answers.
- Mockups (Claude design canvas, owner only): https://claude.ai/artifact/FrQWy9dLr4YFi1NYWa48Jg

Key sourced figure for the pitch: unplanned downtime costs about **11 %** of revenue of the 500 largest companies (Siemens, *True Cost of Downtime 2024*, 181 interviews; Siemens sells maintenance software → confidence 85 %).

## 6. TODO (priority order)

- [ ] Deploy `demo/` on Vercel **tonight**, test the public URL. (owner: ?)
- [ ] Get an Infomaniak or Mistral key, set the 3 env vars, test "Expliquer la cause". (owner: ?)
- [ ] Fill pitch slides 6 (business model) and 7 (team). Do not invent prices or clients.
- [ ] Write and time the 1-min battle pitch + 2-min demo script. Rehearse aloud.
- [ ] Captain: register for battles Sunday 10:00–12:00.
- [ ] Side quest: use RTK while coding and show `rtk gain`; ask CybeDefend for a security check (Ship Clean).
- [x] ISA-101: grey screens, color reserved for alarms and abnormal states — confirmed (ISA blog, ABB, control.com).
- [x] 4,5 mm/s: a real ISO 10816-3 zone boundary (B/C for one machine group) — plausible for the demo; values stay synthetic.
- [x] Competitors: multi-plant sharing exists (see section 3). Positioning updated.
- [ ] Before each demo: click "Réinitialiser la démo" (Manager) so the story starts clean.
- [ ] Backup: record a short demo video with subtitles.
- [ ] Sunday 15:00: put the link on the team page.
