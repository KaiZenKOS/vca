// SYNESIS engine: one Cloudflare Worker and three kinds of Durable Objects (agents with their own storage).
// - Orchestrator: one per demo network. Shared state, human actions, live WebSocket clients.
// - SiteAgent ("Veille A/B/C"): one per site and network. It keeps its own rule list and plans when its
//   rules fire on its own measures. It sends only the alert to the orchestrator, never the measures.
// - DiagnosticAgent: created on demand, one per ticket and run. It asks the AI for an explanation.
// All data is synthetic. The same rule code runs in the browser (demo/assets/engine.js).
import { DurableObject } from "cloudflare:workers";
import data from "../../demo/assets/data.js";
import engine from "../../demo/assets/engine.js";
import store from "../../demo/assets/store.js";

const NET = /^[a-z0-9]{4,12}$/;
const SITES = data.sites.map(function (s) { return s.id; });
const ASSETS = Object.keys(data.signals);
const ACTIONS = ["inject", "take", "reject", "close", "share", "reset"];
const MAX_CLIENTS = 40;
const AI_MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";
const AI_LABEL = "mistral-small-3.1 · Workers AI";

// The prompt context comes from this whitelist only. The client sends a ticket id, never text.
const TICKETS = {
  "MT-0229": "Site C, laveur de gaz à la soude, électrode pH AT-0701 (consigne pH 10,5), lue par un automate Siemens S7-1500 en OPC UA. Le transmetteur mesure une impédance du verre de 19 MΩ (normale : 20 à 500 MΩ) et la mesure glisse de pH 10,5 vers 7. Une membrane fissurée lit environ pH 7. La régulation dose donc la soude au maximum. Cause probable : verre fissuré par la soude chaude. Action proposée : remplacer l'électrode par un verre pour milieu alcalin chaud, puis comparer avec un pH labo.",
  "MT-0230": "Site C, compresseur à vis C-12 à vitesse variable (90 kW), lu en Modbus TCP. Le débit d'air FT-1202 passe de 11,2 à 13,2 m³/min (+16 %) à production égale. La puissance JT-1201 passe de 74 à 87 kW : la puissance spécifique reste stable à 6,6 kW par m³/min, donc le compresseur n'est pas usé. Cause probable : fuites sur le réseau d'air comprimé. Action proposée : ronde ultrason, réparer les fuites, contrôler le débit de nuit.",
  "MT-0231": "Site A, pompe centrifuge P-104, transmetteur de vibration VT-1041A sur le palier côté accouplement, automate Siemens S7-1500 en OPC UA. La vibration monte depuis 48 h et atteint 4,9 mm/s : zone C de l'ISO 10816-7 (limites A/B 2,5, B/C 4,0, C/D 6,6 mm/s), alarme à 4,5 mm/s. La température du palier TT-1042 est encore à 71 °C : l'usure d'un roulement se voit en vibration avant la chaleur. Cause probable : roulement usé côté accouplement. Action proposée : remplacer le roulement au prochain arrêt, avant la zone D.",
  "MT-0232": "Site B, pompe centrifuge P-220, transmetteur VT-2201A, automate Schneider M580 en Modbus TCP. Vibration 3,0 mm/s, 1,0 mm/s au-dessus de sa base, encore en zone B de l'ISO 10816-7 et sous l'alarme de 4,5 mm/s. C'est le profil de l'anticorps AB-017 créé sur la pompe P-104 du site A : roulement côté accouplement usé. Action proposée : planifier le remplacement du roulement.",
  "MT-0233": "Site C, presse à injecter IM-03, bouchons en polypropylène. La caméra de contrôle rejette 3,2 % des pièces (base 1,5 %), compteur ProdDefectiveCount lu en OPC UA ; le rebut est déclaré dans l'ERP (SAP CO11N) et un avis qualité Q3 est ouvert au-delà de 3 %. Redoux humide en hiver : les granulés du silo extérieur sont à 2,2 °C, sous le point de rosée de l'air du hall (5,3 °C) depuis environ 7 h. Cause probable : condensation sur les granulés froids. Action proposée : réchauffer les granulés en trémie et trier le lot bloqué."
};
const SYSTEM_PROMPT =
  "Tu es l'agent Diagnostic de SYNESIS. Les données sont synthétiques. " +
  "Explique en français simple, en 3 phrases courtes maximum : la cause probable, la preuve (appuie-toi sur les corrélations calculées et la base de connaissance), l'action conseillée. " +
  "N'invente aucun chiffre qui n'est pas dans le contexte.";

// Correlations computed by the agent on the 48 h window at the alert point (same code as the pages).
function correlationContext(ticketId) {
  const asset = ASSETS.find(function (a) { return data.tickets[a].id === ticketId; });
  const signal = asset && data.signals[asset];
  if (!signal || !signal.related) return "";
  const plan = engine.firstAlert(signal, false) || engine.firstAlert(signal, true);
  if (!plan) return "";
  const pairs = engine.correlate(signal, plan.step);
  const list = pairs.map(function (p) { return p.label + " " + p.tag + " : r = " + engine.fr(p.r, 2); }).join(" ; ");
  const text = engine.deduce(signal, pairs, plan.step);
  const kb = engine.knowledgeText(signal, engine.knowledge(signal, plan.step, plan.rule === "anticorps", false));
  return " Corrélations calculées par l'agent sur 48 h (20 mesures), avec " + signal.label + " " + signal.tag + " : " + list + "." + (text ? " Lecture de la règle : " + text : "") + (kb ? " " + kb : "");
}

function short(id) { return id.toString().slice(0, 8); }
function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function emptyState() { return { drifts: {}, tickets: {}, shared: {}, agents: {} }; }
function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, headers || {}) });
}

function timeout(promise, ms) {
  let timer;
  return Promise.race([promise, new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error("timeout")); }, ms); })])
    .finally(function () { clearTimeout(timer); });
}

// The explanation. First an OpenAI-compatible provider if its secrets exist (Infomaniak, Mistral),
// then Workers AI. Returns null when no AI answers: the page then shows the rule text, labelled as such.
async function writeExplanation(env, ticketId) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: "Contexte du ticket " + ticketId + " : " + TICKETS[ticketId] + correlationContext(ticketId) }
  ];
  if (env.AI_API_URL && env.AI_API_KEY && env.AI_MODEL) {
    try {
      const res = await timeout(fetch(env.AI_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.AI_API_KEY },
        body: JSON.stringify({ model: env.AI_MODEL, temperature: 0.2, max_tokens: 220, messages: messages })
      }), 8000);
      if (res.ok) {
        const out = await res.json();
        const text = out && out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content;
        if (typeof text === "string" && text.trim()) return { text: text.trim().slice(0, 1200), model: env.AI_MODEL };
      }
    } catch (e) { /* try the next provider */ }
  }
  if (env.AI) {
    try {
      const out = await timeout(env.AI.run(AI_MODEL, { messages: messages, max_tokens: 220, temperature: 0.2 }), 9000);
      const text = out && (typeof out.response === "string" ? out.response
        : out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content);
      if (typeof text === "string" && text.trim()) return { text: text.trim().slice(0, 1200), model: AI_LABEL };
    } catch (e) { /* no AI: the page keeps the rule text */ }
  }
  return null;
}

// Security headers on every page. connect-src allows the WebSocket of this host only.
function secure(response, url) {
  const res = new Response(response.body, response);
  const ws = (url.protocol === "https:" ? "wss://" : "ws://") + url.host;
  res.headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' " + ws + "; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (url.protocol === "https:") res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return res;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/engine/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return json({ error: "websocket_expected" }, 426);
      const net = url.searchParams.get("net") || "";
      if (!NET.test(net)) return json({ error: "bad_net" }, 400);
      const headers = new Headers(request.headers);
      headers.set("x-synesis-net", net);
      headers.set("x-synesis-colo", (request.cf && request.cf.colo) || "local");
      return env.ORCH.getByName(net).fetch(new Request(request, { headers: headers }));
    }
    if (url.pathname === "/engine/health") return json({ ok: true, colo: (request.cf && request.cf.colo) || "local" });
    if (url.pathname === "/api/explain") return explain(request, env);
    return secure(await env.ASSETS.fetch(request), url);
  }
};

async function explain(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  const ticketId = body && body.ticketId;
  if (typeof ticketId !== "string" || !own(TICKETS, ticketId)) return json({ error: "unknown_ticket" }, 400);
  // In a live network, the diagnostic agent of this ticket answers (its text is often ready already).
  if (typeof body.net === "string" && NET.test(body.net)) {
    try {
      const answer = await env.ORCH.getByName(body.net).explain(ticketId);
      if (answer) return json(answer);
    } catch (e) { /* fall back to a direct call */ }
  }
  const answer = await writeExplanation(env, ticketId);
  return answer ? json(answer) : json({ error: "ai_unavailable" }, 503);
}

export class Orchestrator extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // The page sends "ping" to measure the delay. The runtime answers without waking this object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get("state")) || emptyState();
      this.net = (await ctx.storage.get("net")) || null;
      this.run = (await ctx.storage.get("run")) || 1;
    });
  }

  site(id) { return this.env.SITE.getByName(this.net + ":" + id); }

  instances() {
    const sites = {};
    SITES.forEach((s) => { sites[s] = short(this.env.SITE.idFromName(this.net + ":" + s)); });
    return { orchestrator: short(this.ctx.id), sites: sites };
  }

  frame(type, extra) {
    return JSON.stringify(Object.assign({ type: type, now: Date.now(), state: this.state }, extra || {}));
  }

  broadcast() {
    const message = this.frame("state");
    this.ctx.getWebSockets().forEach(function (ws) { try { ws.send(message); } catch (e) { /* closed */ } });
  }

  async save(next) {
    await this.ctx.storage.put("state", next);
    this.state = next;
  }

  // Load this network into the shared rule code. No await until the snapshot: other objects
  // in the same isolate cannot change it in between.
  begin() {
    store.configure({ external: true, send: null, offset: 0 });
    store.restore(clone(this.state));
  }

  async fetch(request) {
    const net = request.headers.get("x-synesis-net");
    if (!this.net && net) { this.net = net; await this.ctx.storage.put("net", net); }
    if (this.ctx.getWebSockets().length >= MAX_CLIENTS) return new Response("Too many screens on this network", { status: 429 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].send(this.frame("hello", { colo: request.headers.get("x-synesis-colo") || "", instances: this.instances() }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 2000) return;
    let msg = null;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || msg.type !== "action" || ACTIONS.indexOf(msg.action) === -1 || !Array.isArray(msg.args)) return;
    await this.act(msg.action, msg.args);
  }

  async webSocketClose(ws, code) { try { ws.close(code, "bye"); } catch (e) { /* already closed */ } }

  async webSocketError() { /* the page reconnects by itself */ }

  // A human action from any screen. The same store code as in the browser applies it.
  async act(action, args) {
    const asset = args[0];
    if (["inject", "take", "reject", "close"].indexOf(action) !== -1 && ASSETS.indexOf(asset) === -1) return;
    if (action === "share" && typeof asset !== "string") return;
    const before = this.state;
    this.begin();
    let result = null;
    if (action === "inject") store.inject(asset, args[1] === true);
    else if (action === "take") store.take(asset);
    else if (action === "reject") store.reject(asset);
    else if (action === "close") result = store.close(asset, String(args[1] == null ? "" : args[1]).slice(0, 16));
    else if (action === "share") store.share(asset);
    else if (action === "reset") store.reset();
    const next = store.snapshot();
    const shared = action === "share" && !before.shared[asset] && next.shared[asset]
      ? (store.antibodies().find(function (a) { return a.id === asset; }) || { sharedTo: [] }).sharedTo : [];
    const started = ASSETS.filter(function (a) { return !before.drifts[a] && next.drifts[a]; });
    next.agents = action === "reset" ? {} : (before.agents || {});
    if (action === "reset") { this.run += 1; await this.ctx.storage.put("run", this.run); }
    await this.save(next);
    this.broadcast();

    // Then the agents work. Rules travel, measures stay in each site agent.
    if (action === "reset") { await Promise.all(SITES.map((s) => this.site(s).reset())); return; }
    if (result && result.ok && result.antibody) await this.site(data.signals[asset].site).learn(this.net, data.signals[asset].site, result.antibody);
    for (const s of shared) await this.site(s).learn(this.net, s, asset);
    for (const a of started) await this.site(data.signals[a].site).watch(this.net, data.signals[a].site, a, next.drifts[a]);
  }

  // Called by a site agent when one of its rules fires. Opens the ticket and creates a diagnostic agent.
  async report(asset, rule, value, at, siteInstance) {
    if (ASSETS.indexOf(asset) === -1) return false;
    this.begin();
    if (!store.open(asset, rule, value, at)) return false;
    const next = store.snapshot();
    const ticketId = data.tickets[asset].id;
    const id = this.env.DIAG.idFromName(this.net + ":" + this.run + ":" + ticketId);
    next.agents = Object.assign({}, this.state.agents);
    next.agents["watch:" + data.signals[asset].site] = { instance: siteInstance };
    next.agents["diag:" + asset] = { id: id.toString(), instance: short(id), at: Date.now() };
    await this.save(next);
    this.broadcast();

    let done = {};
    try { done = await this.env.DIAG.get(id).run({ ticketId: ticketId, asset: asset }); } catch (e) { done = {}; }
    const agents = Object.assign({}, this.state.agents);
    agents["diag:" + asset] = Object.assign({}, agents["diag:" + asset], { doneAt: Date.now(), model: done.model || null });
    await this.save(Object.assign({}, this.state, { agents: agents }));
    this.broadcast();
    return true;
  }

  async explain(ticketId) {
    const asset = ASSETS.find(function (a) { return data.tickets[a].id === ticketId; });
    const meta = asset && this.state.agents && this.state.agents["diag:" + asset];
    if (!meta || !meta.id) return null;
    const answer = await this.env.DIAG.get(this.env.DIAG.idFromString(meta.id)).explanation({ ticketId: ticketId, asset: asset });
    return answer && answer.text ? { text: answer.text, model: answer.model, instance: meta.instance } : null;
  }
}

export class SiteAgent extends DurableObject {
  async read() {
    const got = await this.ctx.storage.get(["net", "site", "rules", "watches"]);
    return { net: got.get("net"), site: got.get("site"), rules: got.get("rules") || [], watches: got.get("watches") || {} };
  }

  // Plan each watched asset: when does the first rule fire on this site's own measures?
  async plan(net, site, rules, watches) {
    Object.keys(watches).forEach(function (a) {
      const w = watches[a];
      const signal = data.signals[a];
      const p = engine.firstAlert(signal, !!signal.learn && rules.indexOf(signal.learn) !== -1);
      if (!p) { w.at = null; return; }
      w.at = w.start === true ? Date.now() : w.start + (p.step - 1) * store.STEP;
      w.rule = p.rule;
      w.value = p.value;
    });
    await this.ctx.storage.put({ net: net, site: site, rules: rules, watches: watches });
    const times = Object.keys(watches).map(function (a) { return watches[a].at; }).filter(Boolean);
    if (times.length) await this.ctx.storage.setAlarm(Math.min.apply(null, times));
    else await this.ctx.storage.deleteAlarm();
  }

  async watch(net, site, asset, start) {
    const s = await this.read();
    s.watches[asset] = { start: start };
    await this.plan(net, site, s.rules, s.watches);
    return s.watches[asset].at;
  }

  // A new rule arrives (an antibody). The plans change: the site can now see a drift earlier.
  async learn(net, site, antibodyId) {
    const s = await this.read();
    if (s.rules.indexOf(antibodyId) === -1) s.rules.push(antibodyId);
    await this.plan(net, site, s.rules, s.watches);
    return s.rules.length;
  }

  async alarm() {
    const s = await this.read();
    const now = Date.now();
    const due = Object.keys(s.watches).filter(function (a) { return s.watches[a].at && s.watches[a].at <= now + 25; });
    const fired = due.map(function (a) { const w = s.watches[a]; delete s.watches[a]; return [a, w]; });
    await this.plan(s.net, s.site, s.rules, s.watches);
    const orchestrator = this.env.ORCH.getByName(s.net);
    for (const pair of fired) await orchestrator.report(pair[0], pair[1].rule, pair[1].value, pair[1].at, short(this.ctx.id));
  }

  async reset() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}

export class DiagnosticAgent extends DurableObject {
  async run(job) {
    const tpl = data.tickets[job.asset];
    const started = Date.now();
    await this.ctx.storage.put("job", job);
    const ai = await writeExplanation(this.env, job.ticketId);
    const result = { ticketId: job.ticketId, cause: tpl.cause, confidence: tpl.confidence, text: ai ? ai.text : null, model: ai ? ai.model : null, ms: Date.now() - started };
    await this.ctx.storage.put("result", result);
    return result;
  }

  async explanation(job) {
    const result = await this.ctx.storage.get("result");
    if (result && result.text) return result;
    return this.run(job);
  }
}
