// Home page: the 4-step story (nominal, alert, antibody, protected).
// The step comes from the shared state, so the page always agrees with the other views.
(function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  const el = ui.el;
  const view = document.getElementById("view");
  let fresh = false; // the step changed: play the entrance animations
  let lastStep = "";
  let freshArc = false;
  let detectedB = false; // site B just found the drift with the antibody: its card glows once
  let lastTotal = 0;
  let waveNode = null;
  let waveRunning = false;

  function step() {
    const t = store.ticket("P-104");
    if (!t) return "nominal";
    if (t.status !== "done") return "alert";
    if (t.rejected) return "rejected";
    if (!store.antibodies().some(function (a) { return a.id === "AB-017" && a.shared; })) return "closed";
    return store.ticket("P-220") ? "protected" : "watching"; // site B runs the new rule on its own data
  }

  // The step on screen. During a live drift the alarm view waits for the last measures,
  // so the jury sees the site card turn red first.
  function shownStep() {
    const s = step();
    if (s === "alert" && lastStep !== "alert" && store.isLive("P-104")) return "nominal";
    return s;
  }

  // "watching" and "protected" are the same screen: no new entrance between them.
  function family(s) { return s === "watching" ? "protected" : s; }

  // The asset of a site that receives drift measures now, if any.
  function liveAsset(site) {
    return Object.keys(data.signals).find(function (a) { return data.signals[a].site === site && store.isLive(a); }) || null;
  }

  function link(label, href, cls) {
    const a = el("a", cls, label);
    a.href = href;
    return a;
  }

  function actions() {
    const box = el("div", "actions");
    box.append(...arguments);
    return box;
  }

  function restart(cls) {
    return ui.button("Recommencer", cls, function () { store.reset(); render(); });
  }

  // Machine name from its label ("Pompe P-104" -> "P-104"). A random scenario changes the machines.
  function name(asset) { return data.signals[asset].label.split(" ").pop(); }

  function siteName(id) {
    return data.sites.find(function (s) { return s.id === id; }).short;
  }

  // The most urgent open ticket of a site, if any.
  function openTicket(site) {
    const open = store.tickets().filter(function (t) { return t.site === site && t.status !== "done"; });
    return open.find(function (t) { return t.severity === "alarm"; }) || open.find(function (t) { return t.severity === "prev"; }) || open[0] || null;
  }

  // One site: its sensor, the last value, the state and the curve. An open ticket makes it a link.
  // A short summary only (team decision, Sunday 07:30): the PLC, the temperature and the bearing are in the ticket.
  // CSS tone of a ticket severity: alarm (red), prev (antibody rule), else none.
  function severityTone(severity) {
    if (severity === "alarm") return "alarm";
    if (severity === "prev") return "ab";
    return "";
  }

  function severityLabel(severity) {
    if (severity === "alarm") return "Alarme";
    if (severity === "prev") return "Ticket préventif";
    return "À vérifier";
  }

  // Colour band of a dot: 4 for the bright core, else 0 to 3 by position.
  function dotBand(u, j, env) {
    if (j < 2 && env > 0.7) return 4;
    if (u < 0.36) return 0;
    if (u < 0.58) return 1;
    if (u < 0.74) return 2;
    return 3;
  }

  function arcState(shared) {
    if (!shared) return " waiting";
    return freshArc ? " fresh" : "";
  }

  function siteBClass(shared, received) {
    if (!shared) return "site-b";
    return "site-b target" + (received ? " received" : "");
  }

  function siteCard(site, asset, note, extraClass) {
    const t = openTicket(site);
    const id = t ? t.asset : liveAsset(site) || asset;
    const live = store.isLive(id);
    const signal = data.signals[id];
    const series = store.series(id);
    const tone = t ? severityTone(t.severity) : "ok";
    const state = (t ? severityLabel(t.severity) + " · " + t.id : note || "Normal") + (live ? " · en direct" : "");
    const box = el(t ? "a" : "article", "card site " + tone + (live ? " live" : "") + (extraClass ? " " + extraClass : ""));
    if (t) box.href = "maintenance.html#" + t.id;
    // Kept to rebuild the card when a new measure arrives (see live()). The glow plays once only.
    box._args = [site, asset, note, (extraClass || "").replace("received", "").trim()];
    box._live = live;
    const value = el("div", "site-value");
    const digits = signal.digits === undefined ? 1 : signal.digits;
    const now = el("strong", "", ui.num(series[series.length - 1], digits));
    if (!live) {
      // Small synthetic noise around the last value, see liven()
      now._base = series[series.length - 1];
      now._digits = digits;
      now._amp = 1.3 * Math.pow(10, -digits); // about one display step
    }
    value.append(now, el("span", "small muted", signal.unit));
    const status = el("span", "site-state");
    status.append(el("span", "dot " + tone), document.createTextNode(state));
    box.append(ui.who(site, siteName(site), signal.label), value, status, ui.spark(signal, series));
    return box;
  }

  // Decorative field of dots under the three sites. It moves slowly, like a signal.
  // Canvas built once; the loop stops when the canvas leaves the page.
  const W = 1048, H = 332, TOP = 40, SCALE = 2;
  const COLORS = ["#5fd0e8", "#9270d6", "#9e97cf", "#5852b2", "#f0edf8"];
  const dots = (function () {
    const list = [], cols = 110, rows = 14;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const env = Math.exp(-Math.pow((u - 0.5) / 0.24, 2));
        if (env < 0.08) continue;
        list.push({ u: u, j: j, env: env, r: (0.5 + env * 1.2) * (1 - j / (rows * 2)), k: dotBand(u, j, env) });
      }
    }
    return list;
  })();

  function drawWave(t) {
    const ctx = waveNode.getContext("2d");
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, -TOP * SCALE);
    ctx.clearRect(0, TOP, W, H);
    const breath = 1 + 0.06 * Math.sin(t * 0.7);
    COLORS.forEach(function (c, k) {
      ctx.fillStyle = c;
      ctx.beginPath();
      dots.forEach(function (d) {
        if (d.k !== k) return;
        const env = d.env * breath;
        const x = d.u * W + Math.sin(d.j * 0.5 + t * 0.5) * 10;
        const y = H * 0.8 - env * H * 0.52 - Math.sin(d.u * 15 + d.j * 0.34 - t) * H * 0.07 * env + d.j * H * 0.022 * env;
        ctx.moveTo(x + d.r, y);
        ctx.arc(x, y, d.r, 0, Math.PI * 2);
      });
      ctx.fill();
    });
  }

  function wave() {
    if (!waveNode) {
      waveNode = el("canvas", "wave");
      waveNode.width = W * SCALE;
      waveNode.height = (H - 56) * SCALE;
      waveNode.setAttribute("aria-hidden", "true");
      drawWave(0);
    }
    if (!waveRunning && !ui.reduced()) {
      waveRunning = true;
      requestAnimationFrame(function frame(now) {
        if (!waveNode.isConnected) { waveRunning = false; return; }
        drawWave(now / 1000 * 0.9);
        requestAnimationFrame(frame);
      });
    }
    return waveNode;
  }

  function ruleCard(ab, buttons) {
    const box = ui.card("rule");
    const dl = el("dl");
    // What the network learns, anonymized: the part type, its life and the watch count (no raw data, no site).
    const exp = data.experience["AB-017"];
    const E = window.SynesisEngine;
    const learned = "Roulement " + exp.part + " : fin de vie à " + E.revsText(exp.lifeRevs) + ", surveiller dès " + E.revsText(exp.watchRevs) + " (données anonymisées)";
    [["Si", ab.signal], ["Alors", data.tickets["P-104"].cause], ["Action validée", ab.action], ["Appris", learned], ["Résultat mesuré", ab.result]].forEach(function (x) {
      dl.append(el("dt", "", x[0]), el("dd", "", x[1]));
    });
    box.append(dl, buttons);
    return box;
  }

  // The path of the antibody from site A to site B. Dashed until a human shares it.
  function arc(shared) {
    const root = ui.svg("svg", { viewBox: "0 0 1000 200", preserveAspectRatio: "none", class: "arc" + arcState(shared), "aria-hidden": "true" });
    const defs = ui.svg("defs");
    const grad = ui.svg("linearGradient", { id: "arcColor", gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 1000, y2: 0 });
    grad.append(ui.svg("stop", { offset: 0, "stop-color": "#5852b2" }), ui.svg("stop", { offset: 0.6, "stop-color": "#9e97cf" }), ui.svg("stop", { offset: 1, "stop-color": "#fff" }));
    defs.append(grad);
    const d = "M 0 200 C 200 -40 800 -40 1000 200";
    root.append(defs, ui.svg("path", { d: d, class: "arc-glow" }), ui.svg("path", { d: d, class: "arc-line" }));
    // Once shared, a light runs from site A to site B: the rule travels, not the data.
    if (shared) root.append(ui.svg("path", { d: d, class: "arc-pulse", pathLength: 1 }));
    return root;
  }

  function antibodyView(subtitle, buttons, shared) {
    const ab = store.antibodies().find(function (a) { return a.id === "AB-017"; });
    const box = el("section", "antibody-view");
    const head = el("div", "antibody-head");
    head.append(el("h1", "", "Anticorps AB-017"), el("p", "", subtitle));
    const exchange = el("div", "exchange");
    // On narrow screens the arc is hidden: a short relay between A and B shows the same path.
    const relay = el("div", "relay" + (shared ? " shared" : " waiting") + (freshArc ? " fresh" : ""));
    relay.setAttribute("aria-hidden", "true");
    const parts = [siteCard("A", "P-104", "Réparée · source de l’anticorps", "site-a"),
      ruleCard(ab, buttons),
      relay,
      siteCard("B", "P-220", shared ? "Anticorps reçu" : "Anticorps pas encore reçu", siteBClass(shared, freshArc || detectedB))];
    ui.rise(parts, 2);
    exchange.append(arc(shared), ...parts);
    const privacy = el("p", "privacy", (shared ? "Partagé avec les sites B et C. " : "") + "Seule la règle circule, les mesures brutes restent sur chaque site");
    ui.rise([head.children[0], head.children[1]]);
    ui.rise([privacy], 5);
    box.append(head, exchange, privacy);
    return box;
  }

  const views = {
    nominal: function () {
      const hero = el("section", "hero");
      const text = el("div", "hero-text");
      const title = el("h1", "title");
      title.append(el("span", "", "Immunité "), el("span", "", "industrielle"));
      const loss = el("div", "loss");
      const total = el("strong");
      total.id = "total";
      const note = el("span", "small muted");
      note.id = "lossNote";
      loss.append(total, note);
      const motto = el("p", "motto fade", "Une usine apprend. Toutes sont immunisées");
      const drifting = store.isDrifting("P-104");
      const start = ui.button(drifting ? "Dérive en cours…" : "Rejouer un incident", "btn", function () { store.inject("P-104"); render(); });
      start.disabled = drifting;
      // A checked variant of the story, picked at random: other machines, values and timing (scenarios.js).
      const random = ui.button("Scénario aléatoire", "link-btn", function () { store.randomScenario(); store.inject("P-104"); render(); });
      random.disabled = drifting;
      random.title = "Autres machines, autres valeurs : une variante vérifiée tirée au hasard";
      const buttons = actions(start, link("Voir la maintenance", "maintenance.html", "btn-ghost"), random);
      ui.rise([title.children[0], title.children[1], motto, buttons, loss]);
      text.append(title, motto, buttons, loss);
      const sites = el("div", "sites");
      const cards = [siteCard("A", "P-104"), siteCard("B", "P-220"), siteCard("C", "C-12")];
      ui.rise(cards, 3);
      // The particle field goes under the cards, in the same grid (see reseau.css).
      const field = wave();
      field.classList.add("rise");
      sites.append(...cards, field);
      hero.append(text, sites);
      return hero;
    },
    alert: function () {
      const t = store.ticket("P-104");
      const series = store.series("P-104");
      const box = el("section", "alert-view");
      const text = el("div", "statement");
      const lines = [ui.pill("Alarme · Site A", "alarm"), el("h1", "headline fade", t.headline || "La pompe P-104 dérive depuis 48 h"),
        el("p", "lead", "Cause probable : " + t.cause.toLowerCase() + " · ticket " + t.id),
        actions(link("Ouvrir le ticket", "maintenance.html#" + t.id, "btn"), ui.explainButton(t.id, render))];
      ui.rise(lines);
      text.append(...lines);
      const ex = ui.explanation(t.id);
      if (ex) text.append(ex);
      const asset = ui.card("asset");
      ui.rise([asset], 2);
      const reading = el("div", "asset-reading");
      reading.append(ui.reading(t.signal, series, fresh), el("span", "small muted", "+" + ui.value(t.signal, series[series.length - 1] - series[0]) + " sur 48 h"));
      // A short summary. The detail (data path, correlations, knowledge base) is in the ticket: maintenance.html.
      asset.append(el("span", "avatar big", "A"), el("h2", "", t.signal.label), reading, ui.chart(t.signal, series, fresh), ui.gauge("Confiance de la détection · estimation", t.confidence));
      box.append(text, asset);
      return box;
    },
    closed: function () {
      return antibodyView("La solution du site A est prête à partir",
        actions(ui.button("Partager avec les sites B et C", "btn", function () { freshArc = true; store.share("AB-017"); render(); })), false);
    },
    // Shared, but site B has not seen the drift yet: it runs the rule on each new measure.
    watching: function () {
      return antibodyView("Le site B surveille " + name("P-220") + " avec la règle du site A",
        actions(link("Voir la vue Manager", "manager.html", "btn-ghost"), restart("link-btn")), true);
    },
    protected: function () {
      const t = store.ticket("P-220");
      const done = t && t.status === "done";
      return antibodyView(done ? "Le site B a évité la panne" : "Le site B est protégé avant la panne",
        actions(link(done ? "Voir le résultat" : "Voir le ticket préventif", done ? "manager.html" : "maintenance.html#" + t.id, "btn"), restart("link-btn")), true);
    },
    rejected: function () {
      const box = el("section", "rejected-view");
      const lines = [el("h1", "headline", "Aucun anticorps"), el("p", "", "Le technicien a rejeté la proposition. Synesis ne partage pas une règle qu’un humain n’a pas validée."), actions(restart("btn"))];
      box.append(...ui.rise(lines));
      return box;
    }
  };

  // Screen reader summary of the current step.
  function summary() {
    switch (step()) {
      case "nominal": return openTicket("C") ? "Un ticket est ouvert sur le site C." : "Les trois sites tournent normalement.";
      case "alert": return "Alarme sur la pompe " + name("P-104") + " du site A. Ticket MT-0231 envoyé à la maintenance.";
      case "closed": return "MT-0231 clôturé. Anticorps AB-017 créé, en attente de partage.";
      case "rejected": return "MT-0231 clôturé sans anticorps.";
      case "watching": return "Anticorps AB-017 partagé. Le site B surveille la pompe " + name("P-220") + ".";
      default: return "Anticorps AB-017 partagé avec les sites B et C.";
    }
  }

  function renderExtra() {
    const extra = document.getElementById("extra");
    const buttons = [["IM-03", "Gel du silo (site C)"], ["C-12", "Fuite d’air (site C)"], ["PH-07", "Électrode pH fissurée (site C)"]]
      .filter(function (x) { return !store.isDrifting(x[0]); })
      .map(function (x) {
        return ui.button(x[1], "btn-ghost btn-sm", function () { store.inject(x[0]); render(); });
      });
    extra.hidden = step() !== "nominal" || buttons.length === 0;
    extra.replaceChildren(el("span", "", "Autres incidents"), ...buttons);
  }

  // Losses grow while a ticket stays open.
  function tick() {
    const total = document.getElementById("total");
    if (!total) return;
    const l = store.losses();
    if (total._shown === undefined) total._shown = lastTotal; // a new node counts on from the last value
    ui.count(total, l.total, ui.euro);
    lastTotal = l.total;
    document.getElementById("lossNote").textContent = "Pertes sur le réseau · 30 jours" + (l.rate ? " · + " + ui.euro(l.rate) + " / h" : "");
  }

  function render() {
    const now = shownStep();
    fresh = family(now) !== family(lastStep);
    detectedB = lastStep === "watching" && now === "protected";
    lastStep = now;
    document.body.dataset.step = family(now);
    ui.enter(view, fresh);
    view.replaceChildren(views[now]());
    fresh = false;
    freshArc = false;
    detectedB = false;
    renderExtra();
    document.getElementById("log").textContent = summary();
    tick();
  }

  // The sensors on the site cards move a little every 2 s, like a live feed.
  let beat = 0;
  function liven() {
    if (ui.reduced() || ++beat % 4) return;
    view.querySelectorAll(".site-value strong").forEach(function (s) {
      if (s._base === undefined) return;
      const text = ui.num(s._base + (window.crypto.getRandomValues(new Uint32Array(1))[0] / 2147483648 - 1) * s._amp, s._digits);
      if (text !== s.textContent) { s.textContent = text; ui.flash(s, "blip"); }
    });
  }

  window.addEventListener("storage", function () { store.refresh(); render(); });
  // Server engine: another screen or a server agent changed the state.
  window.addEventListener("synesis:state", function () { live(true); tick(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { store.refresh(); render(); } });
  // Live feed: new measures arrive, the rules run. A new step redraws the page;
  // otherwise only the site cards that receive measures are rebuilt.
  function live(changed) {
    const opened = store.update() || !!changed;
    if (shownStep() !== lastStep) { render(); return; }
    view.querySelectorAll(".site").forEach(function (old) {
      if (!old._args || !(old._live || opened)) return;
      const card = siteCard(...old._args);
      card.classList.add("kept"); // no entrance again
      const before = old.querySelector(".site-value strong").textContent;
      old.replaceWith(card);
      const value = card.querySelector(".site-value strong");
      if (value.textContent !== before) ui.flash(value, "blip");
    });
    if (opened) { renderExtra(); document.getElementById("log").textContent = summary(); }
  }

  setInterval(function () { live(); tick(); liven(); }, 500);
  render();
})();
