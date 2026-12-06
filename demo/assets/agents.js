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

  const RULES = { seuil: "alarme 4,5 mm/s, zone C", anticorps: "AB-017, avant l’alarme", fuite: "fuite d’air", capteur: "verre pH fissuré", rebuts: "rebuts > 3 %", rosee: "AB-021, avant les rebuts" };
  const BASE_RULES = 4; // vibration alarm, air leak, pH glass, reject rate (engine.js)
  // Pauses between the steps of one event, so each agent can be seen at work (ms)
  const T = { create: 400, cause: 2200, route: 2800, rule: 1600, sent: 1200, learn: 1800 };

  function site(asset) { return data.signals[asset].site; }
  function ticketId(asset) { return data.tickets[asset].id; }
  function lower(text) { return text.charAt(0).toLowerCase() + text.slice(1); }

  // Log lines from the timestamped facts. A line with a time in the future waits.
  function online() { return !!(window.SynesisLink && window.SynesisLink.status.mode === "online"); }

  function lines() {
    const out = [];
    const meta = store.agents();
    const live = online();
    function add(at, key, from, to, text, tone) { out.push({ at: at, key: key, from: from, to: to, text: text, tone: tone || "" }); }
    store.history().forEach(function (h) {
      const a = h.asset;
      if (h.type === "drift") {
        add(h.at, "drift:" + a, null, "watch-" + site(a), "Simulation · dérive de " + data.signals[a].label + " (scénario de démo)", "muted");
      } else if (h.type === "open") {
        const id = ticketId(a);
        const tpl = data.tickets[a];
        add(h.at, "open:" + a, "watch-" + site(a), "hub", "Veille " + site(a) + " · règle « " + RULES[h.rule] + " » déclenchée" + (typeof h.value === "number" ? " à " + store.formatMeasure(a, h.value) : ""), { alarm: "alarm", prev: "ab" }[window.SynesisEngine.severity[h.rule]] || "");
        // With the server engine: real creation time, and the cause appears when the agent has finished.
        const m = meta["diag:" + a];
        const born = m && m.at ? Math.max(m.at, h.at + 200) : h.at + T.create;
        const found = m && m.doneAt ? Math.max(m.doneAt, born + 1200) : live && m ? Infinity : h.at + T.cause;
        add(born, "diag:" + a, "hub", "diag-" + a, "Orchestrateur · crée l’agent Diagnostic " + id + (m && m.instance ? " · instance " + m.instance : ""));
        add(found, "cause:" + a, "diag-" + a, "hub", "Diagnostic " + id + " · cause probable : " + lower(tpl.cause) + " (" + tpl.confidence + " %)" + (m && m.model ? " · explication IA prête" : ""));
        add(m ? found + 600 : h.at + T.route, "route:" + a, "hub", "human", "Orchestrateur · " + id + " envoyé au technicien");
      } else if (h.type === "take") {
        add(h.at, "take:" + a, "human", "hub", "Technicien · prend " + ticketId(a) + " en charge");
      } else if (h.type === "reject") {
        add(h.at, "reject:" + a, "human", "hub", "Technicien · rejette la cause proposée : pas d’anticorps");
      } else if (h.type === "close") {
        add(h.at, "close:" + a, "human", "hub", "Technicien · clôture " + ticketId(a) + ", mesure " + store.formatMeasure(a, h.measure));
        if (h.antibody) {
          add(h.at + T.create, "ab:" + h.antibody, "hub", "ab-" + h.antibody, "Orchestrateur · crée l’agent Anticorps " + h.antibody, "ab");
          add(h.at + T.rule, "rule:" + h.antibody, "ab-" + h.antibody, "hub", "Anticorps " + h.antibody + " · règle écrite, validée par le technicien", "ab");
        }
      } else if (h.type === "share") {
        const ab = store.antibodies().find(function (x) { return x.id === h.id; });
        if (!ab) return;
        add(h.at, "spread:" + h.id, "hub", "spread-" + h.id, "Orchestrateur · crée l’agent Diffusion " + h.id, "ab");
        add(h.at + T.sent, "sent:" + h.id, "spread-" + h.id, "hub", "Diffusion " + h.id + " · règle envoyée, les mesures brutes restent sur site", "ab");
        ab.sharedTo.forEach(function (s, i) {
          add(h.at + T.learn + i * 500, "learn:" + s + ":" + h.id, "spread-" + h.id, "watch-" + s, "Veille " + s + " · nouvelle règle " + h.id + " chargée", "ab");
        });
      }
    });
    return out.sort(function (x, y) { return x.at - y.at; });
  }

  // Server instance of a site agent, for the tooltip (engine online only).
  function instance(site) {
    const l = window.SynesisLink;
    return online() && l.instances && l.instances.sites && l.instances.sites[site] ? " · instance " + l.instances.sites[site] : "";
  }

  // The agents on screen. "shown" = log lines already visible (key -> time).
  function agents(shown) {
    const tickets = store.tickets();
    const antibodies = store.antibodies();
    const list = data.sites.map(function (s) {
      const known = antibodies.filter(function (a) {
        if (a.origin === s.id) return true;
        if (a.sharedTo.indexOf(s.id) === -1) return false;
        return !a.isNew || shown.has("learn:" + s.id + ":" + a.id);
      }).length;
      const open = tickets.filter(function (t) { return t.site === s.id && t.status !== "done"; });
      const alarm = open.find(function (t) { return t.severity === "alarm"; });
      const prev = open.find(function (t) { return t.severity === "prev"; });
      const live = Object.keys(data.signals).some(function (a) { return data.signals[a].site === s.id && store.isLive(a); });
      return {
        key: "watch-" + s.id, icon: "watch", name: "Veille " + s.id, sub: (BASE_RULES + known) + " règles" + instance(s.id),
        state: alarm ? "alerte " + alarm.id : prev ? "préventif " + prev.id : open.length ? "à vérifier" : live ? "mesures en direct" : "surveille",
        tone: alarm ? "alarm" : prev ? "ab" : "", working: live && !alarm && !prev, permanent: true
      };
    });
    const meta = store.agents();
    const created = [];
    tickets.forEach(function (t) {
      const a = t.asset;
      if (!shown.has("diag:" + a)) return;
      const found = shown.has("cause:" + a);
      created.push({
        at: shown.get("diag:" + a), key: "diag-" + a, icon: "diag", name: "Diagnostic", sub: t.id + (meta["diag:" + a] ? " · instance " + meta["diag:" + a].instance : ""),
        state: !found ? "analyse…" : t.status !== "done" ? "cause · " + t.confidence + " %" : t.rejected ? "cause rejetée" : "terminé",
        working: !found, dim: t.status === "done"
      });
    });
    const routed = tickets.filter(function (t) { return shown.has("route:" + t.asset); });
    if (routed.length) {
      const doing = routed.find(function (t) { return t.status === "doing"; });
      const waiting = routed.find(function (t) { return t.status === "new"; });
      created.push({
        at: Math.min.apply(null, routed.map(function (t) { return shown.get("route:" + t.asset); })), key: "human", icon: "human", name: "Technicien", sub: "humain",
        state: doing ? "intervient · " + doing.id : waiting ? "ticket reçu · " + waiting.id : "disponible", working: !!doing, human: true
      });
    }
    antibodies.filter(function (a) { return a.isNew; }).forEach(function (ab) {
      if (shown.has("ab:" + ab.id)) {
        const written = shown.has("rule:" + ab.id);
        created.push({ at: shown.get("ab:" + ab.id), key: "ab-" + ab.id, icon: "ab", name: "Anticorps", sub: ab.id, state: !written ? "écrit la règle…" : ab.shared ? "partagé" : "règle validée", tone: "ab", working: !written });
      }
      if (shown.has("spread:" + ab.id)) {
        const sent = shown.has("sent:" + ab.id);
        created.push({ at: shown.get("spread:" + ab.id), key: "spread-" + ab.id, icon: "spread", name: "Diffusion", sub: ab.id, state: sent ? "→ sites " + ab.sharedTo.join(", ") : "envoi…", tone: "ab", working: !sent });
      }
    });
    created.sort(function (x, y) { return x.at - y.at; });
    return list.concat(created);
  }

  // ----- DOM -----
  function orb(name) {
    const o = el("span", "agent-orb");
    const s = ui.svg("svg", { viewBox: "0 0 24 24", class: "agent-icon", "aria-hidden": "true" });
    s.append(ui.svg("path", { d: ICONS[name], pathLength: 1 }));
    o.append(s);
    return o;
  }

  const dock = el("section", "dock");
  dock.setAttribute("aria-label", "Agents Synesis");
  const hub = el("div", "dock-hub");
  const hubText = el("div", "dock-hub-text");
  const hubHead = el("div", "dock-hub-head");
  const hubCount = el("span", "dock-count");
  hubHead.append(el("strong", "", "Orchestrateur"), hubCount);
  const log = el("div", "dock-log");
  log.setAttribute("aria-live", "polite");
  hubText.append(hubHead, log);
  const hubOrb = orb("hub");
  hub.append(hubText, hubOrb);
  const scroller = el("div", "agent-scroll");
  const track = el("div", "agent-track");
  scroller.append(track);
  // Reduce the dock to one line (the orchestrator and its latest step). The choice is kept.
  const toggle = el("button", "dock-toggle");
  toggle.type = "button";
  const chevron = ui.svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
  chevron.append(ui.svg("path", { d: "M6 9l6 6 6-6" }));
  toggle.append(chevron);
  dock.append(hub, scroller, toggle);
  page.append(dock);
  document.body.classList.add("has-dock");
  const MIN_KEY = "synesis-dock-min";
  function small() { return dock.classList.contains("min"); }
  function setSmall(on) {
    dock.classList.toggle("min", on);
    document.body.classList.toggle("dock-min", on);
    toggle.setAttribute("aria-expanded", String(!on));
    toggle.setAttribute("aria-label", on ? "Afficher les agents" : "Réduire le panneau des agents");
    toggle.title = on ? "Afficher les agents" : "Réduire";
    try { window.localStorage.setItem(MIN_KEY, on ? "1" : ""); } catch (e) { /* memory only */ }
  }
  toggle.addEventListener("click", function () { setSmall(!small()); });
  let startSmall = false;
  try { startSmall = window.localStorage.getItem(MIN_KEY) === "1"; } catch (e) { /* ignore */ }
  setSmall(startSmall);

  const pods = new Map();
  let seen = null; // log keys visible at the last draw
  let logSig = "";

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

  function logLine(l, fresh, old) {
    const p = el("p", "log-line" + (l.tone ? " " + l.tone : "") + (fresh ? " new" : "") + (old ? " old" : ""));
    p.append(el("time", "", clock(l.at)), document.createTextNode(l.text));
    return p;
  }

  // Middle of an agent on the track. The hub sits just left of the track.
  function center(key) {
    if (key === "hub") return 0;
    const p = pods.get(key);
    return p ? p.node.offsetLeft + p.node.offsetWidth / 2 : null;
  }

  function glow(node) {
    if (ui.reduced() || !node.animate) return;
    node.animate([{ boxShadow: "0 0 0 0 rgba(240, 237, 248, .8)" }, { boxShadow: "0 0 0 12px rgba(240, 237, 248, 0)" }], { duration: 700, easing: "ease-out" });
  }

  // A message runs on the bus: source -> orchestrator -> target.
  function packet(l, delay) {
    if (!l.from || ui.reduced() || !track.animate || small()) return;
    setTimeout(function () {
      const keys = l.from === "hub" || l.to === "hub" ? [l.from, l.to] : [l.from, "hub", l.to];
      const xs = keys.map(center);
      if (xs.some(function (x) { return x === null; })) return;
      const dot = el("span", "packet" + (l.tone ? " " + l.tone : ""));
      track.append(dot);
      let dist = 0;
      for (let i = 1; i < xs.length; i++) dist += Math.abs(xs[i] - xs[i - 1]);
      const run = dot.animate(xs.map(function (x) { return { transform: "translateX(" + x + "px)" }; }), { duration: Math.min(1500, 450 + dist * 1.1), easing: "cubic-bezier(.45, 0, .55, 1)" });
      run.onfinish = function () {
        dot.remove();
        const target = l.to === "hub" ? hubOrb : pods.get(l.to) && pods.get(l.to).node.querySelector(".agent-orb");
        if (target) glow(target);
      };
    }, delay);
  }

  function draw() {
    const now = store.now();
    const visible = lines().filter(function (l) { return l.at <= now; });
    const shown = new Map(visible.map(function (l) { return [l.key, l.at]; }));
    const first = seen === null;
    const model = agents(shown);

    // Agents: add the new ones (with the creation animation), update the others
    const keys = new Set(model.map(function (a) { return a.key; }));
    pods.forEach(function (p, k) { if (!keys.has(k)) { p.node.remove(); pods.delete(k); } });
    let prev = null;
    let firstCreated = true;
    let newest = null;
    model.forEach(function (a) {
      let p = pods.get(a.key);
      if (!p) {
        p = pod();
        pods.set(a.key, p);
        if (!first && !a.permanent) { p.node.classList.add("spawned"); newest = p.node; }
      }
      if (p.iconName !== a.icon) { const o = orb(a.icon); p.icon.replaceWith(o); p.icon = o; p.iconName = a.icon; }
      const cls = p.node.classList;
      cls.toggle("alarm", a.tone === "alarm");
      cls.toggle("ab", a.tone === "ab");
      cls.toggle("working", !!a.working);
      cls.toggle("dim", !!a.dim);
      cls.toggle("human", !!a.human);
      cls.toggle("first-created", !a.permanent && firstCreated);
      if (!a.permanent) firstCreated = false;
      set(p.name, a.name);
      const tip = a.name + " · " + a.sub + " · " + a.state;
      if (p.node.title !== tip) p.node.title = tip;
      set(p.state, a.state);
      const before = prev ? prev.nextSibling : track.firstChild;
      if (p.node !== before) track.insertBefore(p.node, before);
      prev = p.node;
    });
    // Narrow screen: the track scrolls. Bring a new agent into view.
    if (newest && scroller.scrollWidth > scroller.clientWidth) {
      const left = Math.max(0, newest.offsetLeft + newest.offsetWidth / 2 - scroller.clientWidth / 2);
      if (scroller.scrollTo) scroller.scrollTo({ left: left, behavior: ui.reduced() ? "auto" : "smooth" });
      else scroller.scrollLeft = left;
    }
    const made = model.filter(function (a) { return !a.permanent && !a.human; }).length;
    const l = window.SynesisLink;
    const hubTip = online() && l.instances ? "Orchestrateur · instance " + l.instances.orchestrator + " · réseau " + l.net : "Orchestrateur";
    if (hubOrb.title !== hubTip) hubOrb.title = hubTip;
    set(hubCount, "4 permanents · " + made + (made > 1 ? " créés" : " créé") + " à la demande");

    // Log: the latest line, written in
    const last = visible.slice(-1);
    const sig = last.map(function (l) { return l.key; }).join("|");
    if (sig !== logSig) {
      logSig = sig;
      if (!last.length) log.replaceChildren(logLine({ at: now, text: "Veille active sur 3 sites · aucune alerte", tone: "muted" }, false, false));
      else log.replaceChildren.apply(log, last.map(function (l, i) { return logLine(l, !first && i === last.length - 1, i < last.length - 1); }));
    }

    // Messages on the bus for the lines that just appeared
    if (!first) {
      let n = 0;
      visible.forEach(function (l) {
        if (seen.has(l.key)) return;
        packet(l, n * 280);
        n++;
      });
      if (n) glow(hubOrb);
    }
    seen = new Set(shown.keys());
  }

  draw();
  setInterval(draw, 300);
})();
