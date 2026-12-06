// Agent dock: the agents that run the workflow, and what each one does now.
// Built only from the shared demo state (store.history()): every agent and every log line
// matches a real step of the demo. The orchestrator creates agents when a step needs them.
// The technician is a human: agents propose, a human validates and acts.
(function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  const page = document.querySelector(".wrap");
  if (!data || !store || !ui || !page) return;
  const el = ui.el;

  // Own icons, 24 x 24, one stroke. c(x, y, r) draws a circle.
  function c(x, y, r) {
    return "M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0";
  }
  const ICONS = {
    // Orchestrator: one hub linked to three agents
    hub: c(12, 12, 3) + c(12, 3.5, 1.8) + c(4.5, 17, 1.8) + c(19.5, 17, 1.8) + "M12 9V5.3M9.5 13.7 6 16M14.5 13.7 18 16",
    // Watch: a sensor signal
    watch: "M2.5 12.5h4l2-5.5 3.5 11 2.5-8 1.8 4.5H21.5",
    // Diagnostic: a lens over a rising curve
    diag: c(10.5, 10.5, 6.5) + "M15.2 15.2 21 21M7 12.5l2-2.2 2 1.4 2.6-3.4",
    // Technician (human)
    human: c(12, 7.5, 3.5) + "M4.5 20.5c.9-4 3.8-6.2 7.5-6.2s6.6 2.2 7.5 6.2",
    // Antibody: the Y shape and its two binding ends
    ab: "M11 21v-6.6L6.6 10M13 21v-6.6l4.4-4.4" + c(5.4, 8.8, 1.7) + c(18.6, 8.8, 1.7),
    // Diffusion: one source, waves to both sides
    spread: c(12, 12, 1.6) + "M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"
  };

  const RULES = { seuil: "alarme 4,5 mm/s, zone C", anticorps: "AB-017 : roulement 6309 surveillé, palier qui chauffe", fuite: "fuite d’air", capteur: "verre pH fissuré", rebuts: "rebuts > 3 %", rosee: "AB-021, avant les rebuts" };
  const BASE_RULES = 4; // vibration alarm, air leak, pH glass, reject rate (engine.js)
  // Pauses between the steps of one event, so each agent can be seen at work (ms)
  const T = { create: 400, corr: 600, kb: 1800, cause: 3400, route: 4000, rule: 1600, sent: 1200, learn: 1800 };

  function site(asset) { return data.signals[asset].site; }
  function ticketId(asset) { return data.tickets[asset].id; }
  function lower(text) { return text.charAt(0).toLowerCase() + text.slice(1); }

  // The tags a site agent reads for an asset (main signal and related measures).
  function tags(asset) {
    const s = data.signals[asset];
    const list = [s.tag].concat((s.related || []).map(function (r) { return r.tag.replace(/^Calcul : /, ""); }));
    return list.filter(function (t, i) { return list.indexOf(t) === i && t.indexOf(" ") === -1; }).join(", ");
  }

  // The correlations the diagnostic agent computed when the rule fired (same code as the cards).
  function correlationText(asset, rule) {
    const E = window.SynesisEngine;
    const s = data.signals[asset];
    const plan = E.firstAlert(s, rule === "anticorps" || rule === "rosee");
    if (!plan || !s.related) return "";
    return "corrèle " + s.tag + " avec " + E.correlate(s, plan.step).map(function (p) { return lower(p.label) + " (r = " + E.fr(p.r, 2) + ")"; }).join(", ");
  }

  // What the knowledge base says at the alert (no AI): part, share of its datasheet life.
  function knowledgeText(asset, rule) {
    const E = window.SynesisEngine;
    const s = data.signals[asset];
    if (!s.component) return "";
    const knows = rule === "anticorps";
    const plan = E.firstAlert(s, knows);
    if (!plan) return "";
    const kb = E.knowledge(s, plan.step, knows, false);
    return "roulement " + s.component.part.label.split(" ").pop() + " à " + E.revsText(kb.life.revs) + ", " + Math.round(kb.life.used * 100) + " % de sa durée L10" +
      (kb.experience ? ", au-delà du seuil réseau" : "") + " : fin de vie précoce";
  }

  // A site that loads a network experience: which of its machines it now watches.
  function watching(site, antibodyId) {
    const E = window.SynesisEngine;
    const list = Object.keys(data.signals).filter(function (a) {
      const s = data.signals[a];
      return s.site === site && s.watch && s.watch.antibody === antibodyId && s.component;
    }).map(function (a) {
      const s = data.signals[a];
      const life = E.bearingLife(s.component, 0);
      return s.label.split(" ").pop() + " (" + s.component.part.label.split(" ").pop() + " à " + E.revsText(life.revs) + (life.revs >= s.watch.watchRevs ? ", déjà au-delà du seuil" : "") + ")";
    });
    return list.length ? " · surveille " + list.join(", ") : "";
  }

  // The PLCs a site agent reads.
  function plcs(site) {
    const list = Object.keys(data.signals).filter(function (a) { return data.signals[a].site === site; })
      .map(function (a) { return data.signals[a].source.short.split(" · ")[0]; });
    return list.filter(function (p, i) { return list.indexOf(p) === i; }).join(", ");
  }

  function online() { return !!(window.SynesisLink && window.SynesisLink.status.mode === "online"); }

  // Log lines from the timestamped facts. A line with a time in the future waits.
  // "who" is the agent that says the line (its name lights up). "spawn" marks the line that
  // creates the agent "to": that agent leaves the orchestrator, so no message dot is needed.
  function lines() {
    const out = [];
    const meta = store.agents();
    const live = online();
    function add(at, key, from, to, text, tone, extra) {
      out.push({ at: at, key: key, from: from, to: to, text: text, tone: tone || "", who: from || to, spawn: false, ...extra });
    }
    // When the cause line shows: after the server agent, never while it still works, or after a fixed pause.
    function causeAt(m, born, at) {
      if (m && m.doneAt) return Math.max(m.doneAt, born + T.cause - T.create);
      if (live && m) return Infinity;
      return at + T.cause;
    }
    store.history().forEach(function (h) {
      const a = h.asset;
      if (h.type === "drift") {
        add(h.at, "drift:" + a, null, "watch-" + site(a), "Veille " + site(a) + " · lit " + tags(a) + " sur l’automate " + data.signals[a].source.short, "muted");
      } else if (h.type === "open") {
        const id = ticketId(a);
        const tpl = data.tickets[a];
        add(h.at, "open:" + a, "watch-" + site(a), "hub", "Veille " + site(a) + " · règle « " + RULES[h.rule] + " » déclenchée" + (typeof h.value === "number" ? " à " + store.formatMeasure(a, h.value) : ""), { alarm: "alarm", prev: "ab" }[window.SynesisEngine.severity[h.rule]] || "");
        // With the server engine: real creation time, and the cause appears when the agent has finished.
        const m = meta["diag:" + a];
        const born = m && m.at ? Math.max(m.at, h.at + 200) : h.at + T.create;
        // The agent first correlates the measures (line shown about 1.2 s), then gives the cause.
        const found = causeAt(m, born, h.at);
        // The server instance id stays in the tooltip of the agent: the log stays short.
        add(born, "diag:" + a, "hub", "diag-" + a, "Orchestrateur · crée l’agent Diagnostic " + id, "", { spawn: true });
        const corr = correlationText(a, h.rule);
        if (corr) add(born + T.corr, "corr:" + a, null, "diag-" + a, "Diagnostic " + id + " · " + corr);
        const kb = knowledgeText(a, h.rule);
        if (kb) add(born + T.kb, "kb:" + a, null, "diag-" + a, "Diagnostic " + id + " · base de connaissance : " + kb);
        add(found, "cause:" + a, "diag-" + a, "hub", "Diagnostic " + id + " · cause probable : " + lower(tpl.cause) + " (" + tpl.confidence + " %)" + (m && m.model ? " · explication IA prête" : ""));
        add(m ? found + 600 : h.at + T.route, "route:" + a, "hub", "human", "Orchestrateur · " + id + " envoyé au technicien");
      } else if (h.type === "take") {
        add(h.at, "take:" + a, "human", "hub", "Technicien · prend " + ticketId(a) + " en charge");
      } else if (h.type === "reject") {
        add(h.at, "reject:" + a, "human", "hub", "Technicien · rejette la cause proposée : pas d’anticorps");
      } else if (h.type === "close") {
        add(h.at, "close:" + a, "human", "hub", "Technicien · clôture " + ticketId(a) + ", mesure " + store.formatMeasure(a, h.measure));
        if (h.antibody) {
          add(h.at + T.create, "ab:" + h.antibody, "hub", "ab-" + h.antibody, "Orchestrateur · crée l’agent Anticorps " + h.antibody, "ab", { spawn: true });
          add(h.at + T.rule, "rule:" + h.antibody, "ab-" + h.antibody, "hub", "Anticorps " + h.antibody + " · règle écrite, validée par le technicien", "ab");
        }
      } else if (h.type === "share") {
        const ab = store.antibodies().find(function (x) { return x.id === h.id; });
        if (!ab) return;
        add(h.at, "spread:" + h.id, "hub", "spread-" + h.id, "Orchestrateur · crée l’agent Diffusion " + h.id, "ab", { spawn: true });
        add(h.at + T.sent, "sent:" + h.id, "spread-" + h.id, "hub", "Diffusion " + h.id + " · règle envoyée, les mesures brutes restent sur site", "ab");
        ab.sharedTo.forEach(function (s, i) {
          add(h.at + T.learn + i * 500, "learn:" + s + ":" + h.id, "spread-" + h.id, "watch-" + s, "Veille " + s + " · nouvelle règle " + h.id + " chargée" + watching(s, h.id), "ab", { who: "watch-" + s });
        });
      }
    });
    return out.sort(function (x, y) { return x.at - y.at; });
  }
  // Notifications (notify.js) use the same lines, so the toasts come with the dock lines.
  window.SynesisAgents = { lines: lines };

  // Server instance of a site agent, for the tooltip (engine online only).
  function instance(site) {
    const l = window.SynesisLink;
    return online() && l.instances && l.instances.sites && l.instances.sites[site] ? " · instance " + l.instances.sites[site] : "";
  }

  // Watch agent: short state, tooltip and color. The alarm comes first, then the preventive ticket.
  function watchStatus(alarm, prev, open, live) {
    if (alarm) return { state: "alarme", tip: "alarme " + alarm.id, tone: "alarm" };
    if (prev) return { state: "préventif", tip: "préventif " + prev.id, tone: "ab" };
    if (open.length) return { state: "à vérifier", tip: "à vérifier", tone: "" };
    if (live) return { state: "en direct", tip: "lit les mesures en direct", tone: "" };
    return { state: "", tip: "surveille", tone: "" };
  }

  // Diagnostic agent: short state of its ticket.
  function diagState(found, t) {
    if (!found) return "analyse…";
    if (t.status !== "done") return "cause · " + t.confidence + " %";
    return t.rejected ? "cause rejetée" : "terminé";
  }

  // Diagnostic agent: tooltip while it works (the last step it showed).
  function diagTip(found, state, shown, a) {
    if (found) return state;
    if (shown.has("kb:" + a)) return "lit la base de connaissance";
    return shown.has("corr:" + a) ? "corrélations calculées" : "corrèle les mesures";
  }

  // Technician: short state and tooltip.
  function humanStatus(doing, waiting) {
    if (doing) return { state: "intervient", tip: "intervient · " + doing.id };
    if (waiting) return { state: "ticket reçu", tip: "ticket reçu · " + waiting.id };
    return { state: "disponible", tip: "disponible" };
  }

  // Antibody agent: short state.
  function abState(written, ab) {
    if (!written) return "écrit la règle";
    return ab.shared ? "partagé" : "règle validée";
  }

  // The agents on screen, the orchestrator first. "shown" = log lines already visible (key -> time).
  // "state" is the short text under an agent, empty when nothing happens; "tip" is the full text.
  function agents(shown) {
    const tickets = store.tickets();
    const antibodies = store.antibodies();
    const watch = data.sites.map(function (s) {
      const known = antibodies.filter(function (a) {
        if (a.origin === s.id) return true;
        if (a.sharedTo.indexOf(s.id) === -1) return false;
        return !a.isNew || shown.has("learn:" + s.id + ":" + a.id);
      }).length;
      const open = tickets.filter(function (t) { return t.site === s.id && t.status !== "done"; });
      const alarm = open.find(function (t) { return t.severity === "alarm"; });
      const prev = open.find(function (t) { return t.severity === "prev"; });
      const live = Object.keys(data.signals).some(function (a) { return data.signals[a].site === s.id && store.isLive(a); });
      const st = watchStatus(alarm, prev, open, live);
      return {
        key: "watch-" + s.id, icon: "watch", name: "Veille " + s.id, sub: (BASE_RULES + known) + " règles · " + plcs(s.id) + instance(s.id),
        state: st.state,
        tip: st.tip,
        tone: st.tone, working: live && !alarm && !prev, permanent: true
      };
    });
    const meta = store.agents();
    const created = [];
    tickets.forEach(function (t) {
      const a = t.asset;
      if (!shown.has("diag:" + a)) return;
      const found = shown.has("cause:" + a);
      const m = meta["diag:" + a];
      const state = diagState(found, t);
      created.push({
        at: shown.get("diag:" + a), key: "diag-" + a, icon: "diag", name: "Diagnostic", sub: t.id + (m ? " · instance " + m.instance : ""),
        state: state, tip: diagTip(found, state, shown, a),
        working: !found, dim: t.status === "done"
      });
    });
    const routed = tickets.filter(function (t) { return shown.has("route:" + t.asset); });
    if (routed.length) {
      const doing = routed.find(function (t) { return t.status === "doing"; });
      const waiting = routed.find(function (t) { return t.status === "new"; });
      const hs = humanStatus(doing, waiting);
      created.push({
        at: Math.min.apply(null, routed.map(function (t) { return shown.get("route:" + t.asset); })), key: "human", icon: "human", name: "Technicien", sub: "humain",
        state: hs.state,
        tip: hs.tip,
        working: !!doing, human: true
      });
    }
    antibodies.filter(function (a) { return a.isNew; }).forEach(function (ab) {
      if (shown.has("ab:" + ab.id)) {
        const written = shown.has("rule:" + ab.id);
        created.push({ at: shown.get("ab:" + ab.id), key: "ab-" + ab.id, icon: "ab", name: "Anticorps", sub: ab.id, state: abState(written, ab), tone: "ab", working: !written });
      }
      if (shown.has("spread:" + ab.id)) {
        const sent = shown.has("sent:" + ab.id);
        created.push({ at: shown.get("spread:" + ab.id), key: "spread-" + ab.id, icon: "spread", name: "Diffusion", sub: ab.id, state: sent ? "→ sites " + ab.sharedTo.join(", ") : "envoi…", tone: "ab", working: !sent });
      }
    });
    created.sort(function (x, y) { return x.at - y.at; });
    const made = created.filter(function (a) { return !a.human; }).length;
    const l = window.SynesisLink;
    const hub = {
      key: "hub", icon: "hub", name: "Orchestrateur", state: "", permanent: true, hub: true,
      sub: "4 agents permanents · " + made + (made > 1 ? " créés" : " créé") + " à la demande" + (online() && l.instances ? " · instance " + l.instances.orchestrator + " · réseau " + l.net : "")
    };
    return [hub].concat(watch, created);
  }

  // ----- DOM -----
  const EASE = "cubic-bezier(.2, .8, .2, 1)";
  const FULL = "inset(0 0 0 0 round 24px)";

  function orb(name) {
    const o = el("span", "agent-orb");
    const s = ui.svg("svg", { viewBox: "0 0 24 24", class: "agent-icon", "aria-hidden": "true" });
    s.append(ui.svg("path", { d: ICONS[name], pathLength: 1 }));
    o.append(s);
    return o;
  }

  // One glass capsule: the bus with the orchestrator and its agents, then the latest step.
  const dock = el("section", "dock");
  dock.setAttribute("aria-label", "Agents Synesis");
  const scroller = el("div", "agent-scroll");
  const track = el("div", "agent-track");
  scroller.append(track);
  const log = el("div", "dock-log");
  log.setAttribute("aria-live", "polite");
  // Reduce the dock to one round button with the orchestrator icon, at the bottom center.
  // The button still shows the state (alarm, agents at work) and glows on each new step.
  // The choice is kept between pages.
  const toggle = el("button", "dock-toggle");
  toggle.type = "button";
  const chevron = ui.svg("svg", { viewBox: "0 0 24 24", class: "icon-chevron", "aria-hidden": "true" });
  chevron.append(ui.svg("path", { d: "M6 9l6 6 6-6" }));
  const hubIcon = ui.svg("svg", { viewBox: "0 0 24 24", class: "agent-icon icon-hub", "aria-hidden": "true" });
  hubIcon.append(ui.svg("path", { d: ICONS.hub }));
  toggle.append(chevron, hubIcon);
  dock.append(scroller, log, toggle);
  page.append(dock);
  document.body.classList.add("has-dock");

  function motion() { return !ui.reduced() && typeof dock.animate === "function"; }

  const MIN_KEY = "synesis-dock-min";
  let lastText = "";
  let wantSmall = false;
  let morph = []; // running open / close animations
  function small() { return dock.classList.contains("min"); }
  function label() {
    const on = small();
    const tail = lastText ? " · " + lastText : "";
    const text = on ? "Afficher les agents" + tail : "Réduire le panneau des agents";
    if (toggle.getAttribute("aria-label") !== text) toggle.setAttribute("aria-label", text);
    if (toggle.title !== text) toggle.title = text;
  }
  function stopMorph() { morph.forEach(function (a) { a.cancel(); }); morph = []; }
  // Where the round button sits: bottom center of the fixed dock, top center of the card on a phone page.
  function buttonShape() {
    return getComputedStyle(dock).position === "fixed"
      ? "inset(calc(100% - 52px) calc(50% - 26px) 0 calc(50% - 26px) round 26px)"
      : "inset(0 calc(50% - 26px) calc(100% - 52px) calc(50% - 26px) round 26px)";
  }
  function apply(on) {
    dock.classList.toggle("min", on);
    document.body.classList.toggle("dock-min", on);
    toggle.setAttribute("aria-expanded", String(!on));
    label();
    try { window.localStorage.setItem(MIN_KEY, on ? "1" : ""); } catch (e) { /* memory only */ }
  }
  // Close: the dock folds into the round button. Open: the button grows into the dock.
  function setSmall(on, animate) {
    wantSmall = on;
    stopMorph();
    const moving = animate && motion();
    if (on && moving && !small()) {
      const fold = dock.animate([{ clipPath: FULL }, { clipPath: buttonShape() }], { duration: 340, easing: "cubic-bezier(.4, 0, .2, 1)" });
      morph = [fold].concat([scroller, log].map(function (n) { return n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" }); }));
      fold.onfinish = function () { stopMorph(); apply(true); ui.flash(dock, "closing"); };
      return;
    }
    dock.classList.remove("closing");
    apply(on);
    if (!on && moving) {
      morph = [dock.animate([{ clipPath: buttonShape() }, { clipPath: FULL }], { duration: 560, easing: EASE })].concat(
        [scroller, log].map(function (n) { return n.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 160, easing: EASE, fill: "backwards" }); }));
      morph[0].onfinish = function () { morph = []; };
    }
  }
  toggle.addEventListener("click", function () { setSmall(!wantSmall, true); });
  let startSmall = false;
  try { startSmall = window.localStorage.getItem(MIN_KEY) === "1"; } catch (e) { /* ignore */ }
  setSmall(startSmall, false);

  // First page of the visit: the dock rises, then its agents come in one by one.
  let intro = false;
  try { intro = !window.sessionStorage.getItem("synesis-dock-intro"); window.sessionStorage.setItem("synesis-dock-intro", "1"); } catch (e) { /* ignore */ }
  if (intro && motion() && !startSmall) {
    dock.classList.add("intro");
    setTimeout(function () { dock.classList.remove("intro"); }, 2400);
  }

  const pods = new Map();
  let seen = null; // log keys visible at the last draw
  let logSig = null; // key of the line on screen ("" = the line without history)

  function pod() {
    const node = el("div", "agent");
    const name = el("span", "agent-name");
    const state = el("span", "agent-state");
    const icon = el("span"); // replaced by the orb on first draw
    node.append(icon, name, state);
    return { node: node, icon: icon, name: name, state: state, iconName: "" };
  }

  function set(node, text) { if (node.textContent !== text) node.textContent = text; }

  function clock(at) {
    const d = new Date(at);
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return String(n).padStart(2, "0"); }).join(":");
  }

  // One log line: who says it and when, then what.
  function logLine(l) {
    const p = el("p", "log-line" + (l.tone ? " " + l.tone : ""));
    const cut = l.text.indexOf(" · ");
    const what = cut > 0 ? l.text.slice(cut + 3) : l.text;
    const head = el("span", "log-head");
    if (cut > 0) head.append(el("span", "log-who", l.text.slice(0, cut)));
    head.append(el("time", "", clock(l.at)));
    p.append(head, el("span", "log-text", what.charAt(0).toUpperCase() + what.slice(1)));
    return p;
  }

  // Middle of an agent on the bus.
  function center(key) {
    const p = pods.get(key);
    return p ? p.node.offsetLeft + p.node.offsetWidth / 2 : null;
  }

  function glow(node) {
    if (!node || !motion()) return;
    node.animate([{ boxShadow: "0 0 0 0 rgba(240, 237, 248, .8)" }, { boxShadow: "0 0 0 12px rgba(240, 237, 248, 0)" }], { duration: 700, easing: "ease-out" });
  }

  // A message runs on the bus at a steady speed: source -> orchestrator -> target.
  function packet(l, delay) {
    if (!l.from || l.spawn || !motion() || small()) return;
    setTimeout(function () {
      const keys = l.from === "hub" || l.to === "hub" ? [l.from, l.to] : [l.from, "hub", l.to];
      const xs = keys.map(center);
      if (xs.some(function (x) { return x === null; })) return;
      let dist = 0;
      for (let i = 1; i < xs.length; i++) dist += Math.abs(xs[i] - xs[i - 1]);
      if (dist < 1) return;
      let done = 0;
      const frames = xs.map(function (x, i) {
        if (i) done += Math.abs(x - xs[i - 1]);
        return { transform: "translateX(" + x + "px)", offset: done / dist };
      });
      const dot = el("span", "packet" + (l.tone ? " " + l.tone : ""));
      track.append(dot);
      const run = dot.animate(frames, { duration: Math.min(1500, 450 + dist * 1.1), easing: "cubic-bezier(.45, 0, .55, 1)" });
      run.onfinish = function () {
        dot.remove();
        const p = pods.get(l.to);
        if (p) glow(p.icon);
      };
    }, delay);
  }

  function draw() {
    const now = store.now();
    const visible = lines().filter(function (l) { return l.at <= now; });
    const shown = new Map(visible.map(function (l) { return [l.key, l.at]; }));
    const first = seen === null;
    const model = agents(shown);
    const latest = visible[visible.length - 1];
    const speaker = latest ? latest.who : "hub";

    // Agents: remove the old ones, add the new ones, update all. The capsule width follows smoothly.
    const keys = new Set(model.map(function (a) { return a.key; }));
    const changed = model.some(function (a) { return !pods.has(a.key); }) || Array.from(pods.keys()).some(function (k) { return !keys.has(k); });
    const flip = !first && changed && motion() && !small() && !morph.length;
    const before = flip ? dock.getBoundingClientRect().width : 0;
    pods.forEach(function (p, k) { if (!keys.has(k)) { p.node.remove(); pods.delete(k); } });
    let prev = null;
    let firstCreated = true;
    const fresh = [];
    model.forEach(function (a, i) {
      let p = pods.get(a.key);
      if (!p) {
        p = pod();
        pods.set(a.key, p);
        if (first) p.node.style.setProperty("--i", i);
        else if (!small()) fresh.push({ node: p.node, agent: a });
      }
      if (p.iconName !== a.icon) { const o = orb(a.icon); p.icon.replaceWith(o); p.icon = o; p.iconName = a.icon; }
      const cls = p.node.classList;
      cls.toggle("hub", !!a.hub);
      cls.toggle("alarm", a.tone === "alarm");
      cls.toggle("ab", a.tone === "ab");
      cls.toggle("working", !!a.working);
      cls.toggle("dim", !!a.dim);
      cls.toggle("human", !!a.human);
      cls.toggle("speaking", a.key === speaker);
      cls.toggle("first-created", !a.permanent && firstCreated);
      if (!a.permanent) firstCreated = false;
      set(p.name, a.name);
      set(p.state, a.state);
      const tip = [a.name, a.sub, a.tip || a.state].filter(Boolean).join(" · ");
      if (p.node.title !== tip) p.node.title = tip;
      const next = prev ? prev.nextSibling : track.firstChild;
      if (p.node !== next) track.insertBefore(p.node, next);
      prev = p.node;
    });

    if (fresh.length) {
      const overflow = scroller.scrollWidth > scroller.clientWidth + 1;
      const hub = pods.get("hub").node;
      fresh.forEach(function (f) {
        const n = f.node;
        n.classList.add("spawned");
        // An agent leaves the orchestrator and glides to its place. The technician (a human) just appears.
        if (motion() && !overflow && !f.agent.human) {
          n.animate([
            { transform: "translateX(" + (hub.offsetLeft - n.offsetLeft) + "px) scale(.35)", opacity: 0 },
            { opacity: 1, offset: .3 },
            { transform: "translateX(0) scale(1)", opacity: 1 }
          ], { duration: 820, easing: EASE });
        } else n.classList.add("pop");
        // Remove the classes after the animations: else they play again when the dock opens.
        setTimeout(function () { n.classList.remove("spawned", "pop"); }, 1800);
      });
      // Narrow screen: the bus scrolls. Bring the newest agent into view.
      if (overflow) {
        const last = fresh[fresh.length - 1].node;
        const left = Math.max(0, last.offsetLeft + last.offsetWidth / 2 - scroller.clientWidth / 2);
        if (scroller.scrollTo) scroller.scrollTo({ left: left, behavior: motion() ? "smooth" : "auto" });
        else scroller.scrollLeft = left;
      }
    }
    if (flip) {
      const after = dock.getBoundingClientRect().width;
      if (Math.abs(after - before) > 1) dock.animate([{ width: before + "px" }, { width: after + "px" }], { duration: 620, easing: EASE });
    }
    // The round button (reduced dock) keeps the meaning of the colors: red = alarm, violet = antibody.
    dock.classList.toggle("has-alarm", model.some(function (a) { return a.tone === "alarm"; }));
    dock.classList.toggle("has-ab", model.some(function (a) { return a.tone === "ab" && a.working; }));
    dock.classList.toggle("has-work", model.some(function (a) { return a.working; }));

    // Log: the latest line. The old line leaves upward, the new one comes in from below.
    const sig = latest ? latest.key : "";
    if (sig !== logSig) {
      logSig = sig;
      const l = latest || { at: now, text: "Orchestrateur · veille active sur 3 sites, aucune alerte", tone: "muted" };
      const line = logLine(l);
      const old = Array.prototype.filter.call(log.children, function (n) { return !n.classList.contains("leaving"); });
      log.append(line);
      if (!first && motion() && !small()) {
        old.forEach(function (o) {
          o.classList.add("leaving");
          o.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-10px)" }], { duration: 260, easing: "ease-in", fill: "forwards" });
          // A timer, not onfinish: in a hidden tab the animation waits, the old line must still go.
          setTimeout(function () { o.remove(); }, 300);
        });
        line.animate([{ opacity: 0, transform: "translateY(10px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 520, delay: 140, easing: EASE, fill: "backwards" });
      } else old.forEach(function (o) { o.remove(); });
      lastText = l.text;
      label();
    }

    // Messages on the bus for the lines that just appeared
    if (!first) {
      let n = 0;
      visible.forEach(function (l) {
        if (seen.has(l.key)) return;
        packet(l, n * 280);
        n++;
      });
      if (n) glow(small() ? toggle : pods.get("hub").icon);
    }
    seen = new Set(shown.keys());
  }

  draw();
  setInterval(draw, 300);
})();
