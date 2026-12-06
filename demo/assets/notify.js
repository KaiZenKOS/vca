// Notifications: what the agents tell the people. A bell with the unread count in the top bar,
// a panel (newest first), short toasts, and optional browser alerts when the page is hidden.
// Built only from the shared demo state, with the steps and times of the agent dock
// (window.SynesisAgents.lines(), agents.js): the desk, the manager screen and the phone show the same events.
// Only what a person must know: a site agent opens a ticket (alarm, check, or a site protected before the
// failure), the diagnostic result, a ticket taken, a cause rejected, a ticket closed with its antibody,
// an antibody shared. The numbers are the synthetic demo values of the state (data.js, engine.js).
// localStorage, one space per demo network: read keys, the switch, the keys sent as browser alerts.
// This module writes there only after a click in its own panel or toasts, or to claim a browser alert in a
// hidden page: the pages redraw on every "storage" event, so a write at each event would cut their animations.
// sessionStorage (this tab only, no "storage" event): the events the person did on this page.
(function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  const E = window.SynesisEngine;
  const topbar = document.querySelector(".topbar");
  if (!data || !store || !ui || !E || !topbar) return;
  const el = ui.el;
  const MAX = 3; // toasts on screen at most
  const LIFE = { alarm: 10000, other: 6000 }; // time on screen of a toast (ms)
  const GRACE = 1000; // a hidden page waits before a browser alert: a visible page can tell the person first
  const SELF = 2500; // a human action on this page less than 2,5 s before: no toast for it on this page
  const EASE = "cubic-bezier(.2, .8, .2, 1)";

  // ----- Storage: one space for each demo network -----
  const net = window.SynesisLink && window.SynesisLink.net ? window.SynesisLink.net : "local";
  const PREFIX = "synesis-notify:" + net + ":";
  const memory = {}; // used when the browser blocks localStorage
  function get(name) {
    try { return window.localStorage.getItem(PREFIX + name); } catch (e) {
      return Object.prototype.hasOwnProperty.call(memory, name) ? memory[name] : null;
    }
  }
  function put(name, value) {
    if (value === null) delete memory[name]; else memory[name] = value;
    try {
      if (value === null) window.localStorage.removeItem(PREFIX + name);
      else window.localStorage.setItem(PREFIX + name, value);
    } catch (e) { /* memory only */ }
  }
  function readSet() {
    try { const keys = JSON.parse(get("read")); return new Set(Array.isArray(keys) ? keys : []); } catch (e) { return new Set(); }
  }

  // ----- Events, from the shared state -----
  function lowerFirst(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function upperFirst(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function and(list) { return list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + " et " + list[list.length - 1]; }
  function measure(asset, v) { return typeof v === "number" && isFinite(v) ? store.formatMeasure(asset, v) : ""; }
  // French typography: a value stays with its unit, "r = 0,94" stays on one line, no line starts with ":".
  function keep(t) {
    return t.replace(/(\d) (%|mm\/s|m³\/min|pH|°C|MΩ)/g, "$1 $2").replace(/r = /g, "r = ").replace(/ :/g, " :");
  }
  function ticketLink(t) { return "maintenance.html#" + t.id; }

  // When each dock line shows (key -> time): a toast comes with its line in the dock.
  function dockTimes() {
    const times = new Map();
    const dock = window.SynesisAgents;
    if (dock && typeof dock.lines === "function") {
      try { dock.lines().forEach(function (l) { times.set(l.key, l.at); }); } catch (e) { /* no dock: the fact times */ }
    }
    return times;
  }

  // A site agent opened a ticket. The value is the one of the ticket, when the rule fired.
  function opened(t, value) {
    const a = t.asset;
    const v = measure(a, value);
    const limit = measure(a, t.signal.threshold);
    if (t.severity === "prev") {
      const line = t.signal.kind === "quality" ? "le seuil qualité" : "le seuil d’alarme";
      return {
        tone: "protected", icon: "shield", title: "Site " + t.site + " protégé avant la panne",
        text: (t.signal.learn ? "Règle " + t.signal.learn : "Règle du réseau") + " déclenchée sur " + a + (v ? " à " + v : "") +
          (limit ? ", sous " + line + " (" + limit + ")" : "") + ". Ticket préventif " + t.id + " créé."
      };
    }
    const check = t.severity === "check";
    const found = !v ? "" : {
      seuil: "vibration " + v + (limit ? ", au-dessus du seuil de " + limit : ""),
      rebuts: "rebuts à " + v + (limit ? ", au-dessus du seuil de " + limit : ""),
      capteur: "la sonde lit " + v,
      fuite: "débit d’air " + v + " à production égale"
    }[t.rule];
    return {
      tone: check ? "diagnostic" : "alarm", icon: check ? "check" : "alarm", title: t.title,
      text: (check ? "À vérifier" : "Alarme") + (found ? " : " + found : "") + ". Ticket " + t.id + " créé."
    };
  }

  // The diagnostic agent has finished: the cause, the correlations and the knowledge base at the alert.
  // Same engine calls as the dock lines (agents.js), so the numbers match.
  // "short" is for the toast (cause and the strongest correlation); the panel shows all.
  function diagnosis(t) {
    const s = t.signal;
    const plan = E.firstAlert(s, t.rule === "anticorps" || t.rule === "rosee");
    const cause = upperFirst(t.cause) + ", confiance " + t.confidence + " %.";
    const parts = [cause];
    let strongest = "";
    if (plan && s.related) {
      const pairs = E.correlate(s, plan.step);
      parts.push((pairs.length > 1 ? "Corrélations : " : "Corrélation : ") +
        pairs.map(function (p) { return lowerFirst(p.label) + " (r = " + E.fr(p.r, 2) + ")"; }).join(", ") + ".");
      const top = pairs.slice().sort(function (x, y) { return Math.abs(y.r) - Math.abs(x.r); })[0];
      if (top) strongest = " Corrélation " + lowerFirst(top.label) + " : r = " + E.fr(top.r, 2) + ".";
    }
    if (plan && s.component) {
      const kb = E.knowledge(s, plan.step, t.rule === "anticorps", false);
      parts.push("Roulement " + s.component.part.label.split(" ").pop() + " à " + Math.round(kb.life.used * 100) + " % de sa durée L10" +
        (kb.watched ? ", au-delà du seuil du réseau" : "") + " : fin de vie précoce possible.");
    }
    return { tone: "diagnostic", icon: "diag", title: "Cause probable pour " + t.id, text: parts.join(" "), short: cause + strongest };
  }

  // All events of the state, oldest first. A key never changes: kind, subject, and the time the ticket
  // opened (a new run of the demo gives new keys). "fact" is the time of the fact, "at" the time to show it.
  function events(facts) {
    const times = dockTimes();
    const when = function (key, at) { return times.has(key) ? times.get(key) : at; };
    const out = [];
    function add(e, extra) {
      ["title", "text", "short"].forEach(function (k) { if (e[k]) e[k] = keep(e[k]); });
      out.push(Object.assign(e, extra));
    }
    facts.forEach(function (h) {
      if (h.type === "share") {
        const ab = store.antibodies().find(function (x) { return x.id === h.id; });
        if (!ab) return;
        const origin = Object.keys(data.tickets).find(function (a) { return data.tickets[a].antibody.id === h.id; });
        const first = origin ? store.ticket(origin) : null;
        add({
          tone: "antibody", icon: "spread", title: "Anticorps " + h.id + " partagé",
          text: "Règle envoyée " + (ab.sharedTo.length > 1 ? "aux sites " : "au site ") + and(ab.sharedTo) + ". Les mesures brutes restent sur le site " + ab.origin + "."
        }, { key: "share:" + h.id + "@" + (first ? first.openedAt : h.at), at: when("sent:" + h.id, h.at), fact: h.at, human: true, agent: "Diffusion " + h.id, site: ab.origin, href: "index.html" });
        return;
      }
      const a = h.asset;
      const t = a ? store.ticket(a) : null;
      if (!t || h.type === "drift") return;
      const base = { fact: h.at, site: t.site, href: ticketLink(t) };
      const id = a + "@" + t.openedAt;
      if (h.type === "open") {
        add(opened(t, h.value), { key: "open:" + id, at: h.at, agent: "Veille " + t.site, ...base });
        add(diagnosis(t), { key: "diag:" + id, at: when("cause:" + a, h.at), agent: "Diagnostic " + t.id, ...base });
      } else if (h.type === "take") {
        add({ tone: "diagnostic", icon: "human", title: t.id + " pris en charge", text: "Le technicien intervient sur " + a + "." },
          { key: "take:" + id, at: when("take:" + a, h.at), human: true, agent: "Orchestrateur", ...base });
      } else if (h.type === "reject") {
        add({ tone: "diagnostic", icon: "reject", title: "Cause rejetée pour " + t.id, text: "Le technicien rejette la cause proposée. Aucun anticorps ne sera créé." },
          { key: "reject:" + id, at: when("reject:" + a, h.at), human: true, agent: "Orchestrateur", ...base });
      } else if (h.type === "close" && h.antibody) {
        const ab = store.antibodies().find(function (x) { return x.id === h.antibody; });
        add({ tone: "antibody", icon: "ab", title: "Anticorps " + h.antibody + " créé", text: t.id + " clôturé. " + (ab ? ab.result + ". " : "") + "Règle validée par le technicien." },
          { key: "close:" + id, at: when("rule:" + h.antibody, h.at), human: true, agent: "Anticorps " + h.antibody, ...base, href: "manager.html" });
      } else if (h.type === "close") {
        const m = measure(a, h.measure);
        add({ tone: "diagnostic", icon: "ok", title: t.id + " clôturé sans anticorps", text: m ? "Mesure après intervention : " + m + "." : "Ticket clôturé par le technicien." },
          { key: "close:" + id, at: when("close:" + a, h.at), human: true, agent: "Orchestrateur", ...base });
      }
    });
    return out.sort(function (x, y) { return x.at - y.at; });
  }

  // ----- Words for the time -----
  function ago(at) {
    const s = Math.max(0, (store.now() - at) / 1000);
    if (s < 45) return "à l’instant";
    const m = Math.max(1, Math.round(s / 60));
    if (m < 60) return "il y a " + m + " min";
    const h = Math.round(m / 60);
    if (h < 24) return "il y a " + h + " h";
    return "le " + new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  }
  function clock(at) {
    return new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  // ----- Icons: 24 x 24, one stroke, the same family as the agent dock -----
  function c(x, y, r) {
    return "M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0";
  }
  const ICONS = {
    bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM12 3v2M10.2 21a2 2 0 0 0 3.6 0",
    alarm: "M12 7v6M12 16.6v.1",
    check: "M3 12.5h3.6l2-4.6 3.2 9 2.2-6.4 1.6 2H21",
    ok: "M7.5 12.5l3 3 6-6.5",
    diag: c(10.5, 10.5, 6.5) + "M15.2 15.2 21 21M7 12.5l2-2.2 2 1.4 2.6-3.4",
    human: c(12, 7.5, 3.5) + "M4.5 20.5c.9-4 3.8-6.2 7.5-6.2s6.6 2.2 7.5 6.2",
    reject: "M8.5 8.5l7 7M15.5 8.5l-7 7",
    ab: "M11 21v-6.6L6.6 10M13 21v-6.6l4.4-4.4" + c(5.4, 8.8, 1.7) + c(18.6, 8.8, 1.7),
    spread: c(12, 12, 1.6) + "M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8",
    shield: "M12 3.5l7 2.5v5.5c0 4.4-2.9 7.6-7 9-4.1-1.4-7-4.6-7-9V6zM9 12l2.2 2.2 3.8-4",
    close: "M7 7l10 10M17 7 7 17"
  };
  function icon(name, cls) {
    const s = ui.svg("svg", { viewBox: "0 0 24 24", class: cls || "", "aria-hidden": "true", focusable: "false" });
    s.append(ui.svg("path", { d: ICONS[name] }));
    return s;
  }

  // One event: the icon of its tone, the title, the sentence, then who speaks, the site and when.
  // A link when the event has a target (ticket, network or manager view). A toast takes the short sentence.
  function row(e, brief) {
    const box = el(e.href ? "a" : "div", "nt-row");
    if (e.href) box.href = e.href;
    const orb = el("span", "nt-icon");
    orb.append(icon(e.icon));
    const body = el("span", "nt-body");
    const meta = el("span", "nt-meta");
    const time = el("time", "nt-time", ago(e.at));
    time.dateTime = new Date(e.at).toISOString();
    time.title = clock(e.at);
    time._at = e.at;
    meta.append(el("span", "nt-who", e.agent), document.createTextNode(" · Site " + e.site + " · "), time);
    body.append(el("span", "nt-title", e.title), el("span", "nt-text", brief && e.short ? e.short : e.text), meta);
    box.append(orb, body);
    return box;
  }

  // ----- Bell and panel, first in the top bar (before the engine icon of link.js) -----
  let end = topbar.querySelector(".topbar-end");
  if (!end) { end = el("div", "topbar-end"); topbar.append(end); }
  const bell = el("button", "nt-bell");
  bell.type = "button";
  bell.setAttribute("aria-haspopup", "dialog");
  bell.setAttribute("aria-expanded", "false");
  bell.setAttribute("aria-controls", "nt-panel");
  const count = el("span", "nt-count");
  count.setAttribute("aria-hidden", "true");
  count.hidden = true;
  bell.append(icon("bell", "nt-bell-icon"), count);

  const panel = el("div", "card nt-panel");
  panel.id = "nt-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Notifications");
  panel.tabIndex = -1;
  panel.hidden = true;
  const head = el("div", "nt-head");
  const heading = el("div", "nt-heading");
  const summary = el("span", "nt-sum");
  heading.append(el("strong", "", "Notifications"), summary);
  const readAll = ui.button("Tout marquer comme lu", "link-btn nt-readall", function () {
    markRead(list.map(function (e) { return e.key; }));
    // The button is now disabled: keep the focus in the panel.
    panel.focus({ preventScroll: true });
  });
  head.append(heading, readAll);
  const listNode = el("ol", "nt-list");
  listNode.setAttribute("aria-label", "Du plus récent au plus ancien");
  const empty = el("p", "nt-empty", "Aucune notification pour le moment.");
  panel.append(head, listNode, empty);

  // Browser alerts: a switch, only when the browser has notifications.
  const supported = "Notification" in window;
  let unavailable = false; // the browser has the API but refuses a page alert (Android needs a service worker)
  const sw = el("button", "nt-switch");
  const hint = el("span", "nt-hint");
  if (supported) {
    const pref = el("div", "nt-pref");
    const text = el("span", "nt-pref-text");
    const label = el("span", "nt-pref-label", "Alertes du navigateur");
    label.id = "nt-pref-label";
    hint.id = "nt-pref-hint";
    text.append(label, hint);
    text.addEventListener("click", function () { if (!sw.disabled) sw.click(); });
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-labelledby", "nt-pref-label");
    sw.setAttribute("aria-describedby", "nt-pref-hint");
    sw.append(el("span", "nt-knob"));
    pref.append(text, sw);
    panel.append(pref);
  }
  end.prepend(bell, panel);

  // ----- Toasts (fixed, under the top bar) and the live regions for screen readers -----
  const stack = el("div", "nt-toasts");
  const live = { polite: el("div", "sr-only"), assertive: el("div", "sr-only") };
  Object.keys(live).forEach(function (mode) {
    live[mode].setAttribute("aria-live", mode);
    live[mode].setAttribute("aria-atomic", "true");
  });
  document.body.append(stack, live.polite, live.assertive);

  // ----- State of this page -----
  let list = []; // events visible now, oldest first
  let readKeys = readSet();
  let born = Date.now(); // this page opened (local clock): older events are not toasted
  const known = new Set(); // keys this page has already handled
  // One fact of a run can come back with another time: the browser rules, then the engine state, open the
  // same ticket a moment apart. Same kind and subject less than TWIN ms apart = the same fact: one toast only.
  const TWIN = 5000;
  const slots = new Map(); // "open:P-104" -> time in its last key
  let waiting = []; // events that came while the page was hidden: toasts when it comes back
  const toasts = []; // toasts on screen, oldest first
  let lastInput = 0; // last click or key on this page (local clock)
  let shownCount = 0;
  const items = new Map(); // panel item of each key
  let filled = false; // the panel was drawn once since it opened: new items glow

  // What the person did on this page (take, close, share...) is not "unread" here. Kept in sessionStorage:
  // this tab only, also after a reload, and no "storage" event that would redraw the other pages.
  const MINE = PREFIX + "mine";
  let mine = new Set();
  try { const keys = JSON.parse(window.sessionStorage.getItem(MINE)); if (Array.isArray(keys)) mine = new Set(keys); } catch (e) { /* none */ }
  function keepMine() {
    try { if (mine.size) window.sessionStorage.setItem(MINE, JSON.stringify(Array.from(mine))); else window.sessionStorage.removeItem(MINE); } catch (e) { /* memory only */ }
  }
  function unread(e) { return !readKeys.has(e.key) && !mine.has(e.key); }

  function offset() { return store.now() - Date.now(); }
  function motion() { return !ui.reduced() && typeof stack.animate === "function" && !document.hidden; }
  function isOpen() { return !panel.hidden; }
  function phone() { return window.matchMedia("(max-width: 640px)").matches; }

  // Another visible page of this browser has shown an event: this page sends no browser alert for it.
  let channel = null;
  try { channel = new BroadcastChannel("synesis-notify:" + net); } catch (e) { channel = null; }
  const elsewhere = new Set();
  if (channel) {
    channel.onmessage = function (m) {
      const key = m.data && m.data.seen;
      if (typeof key !== "string") return;
      elsewhere.add(key);
      waiting = waiting.filter(function (e) { return e.key !== key; });
    };
  }
  function tell(key) {
    if (!channel) return;
    try { channel.postMessage({ seen: key }); } catch (e) { /* ignore */ }
  }

  // ----- Read state: written only after a click -----
  function markRead(keys) {
    const merged = readSet();
    keys.forEach(function (k) { merged.add(k); });
    // Keep only the keys of the events now: the keys of an old run of the demo go away.
    const current = new Set(list.map(function (e) { return e.key; }));
    const kept = Array.from(merged).filter(function (k) { return current.has(k); });
    put("read", JSON.stringify(kept));
    readKeys = new Set(kept);
    prune(current);
    paint();
  }

  // Remove the browser alert claims of an old run (only with a write after a click).
  function prune(current) {
    try {
      const ls = window.localStorage;
      const start = PREFIX + "sent:";
      for (let i = ls.length - 1; i >= 0; i--) {
        const k = ls.key(i);
        if (k && k.startsWith(start) && !current.has(k.slice(start.length))) ls.removeItem(k);
      }
    } catch (e) { /* ignore */ }
  }

  // Open the target of an event: a ticket, the network or the manager view.
  // A link to this same page only goes back to the top (no reload).
  function pathOf(p) { return p.replace(/\/index(\.html)?$/, "/").replace(/\.html$/, ""); }
  function samePage(href) {
    const u = new URL(href, window.location.href);
    return pathOf(u.pathname) === pathOf(window.location.pathname) && (!u.hash || u.hash === window.location.hash);
  }
  function follow(e, ev) {
    markRead([e.key]);
    if (samePage(e.href)) {
      if (ev) ev.preventDefault();
      window.scrollTo({ top: 0, behavior: ui.reduced() ? "auto" : "smooth" });
    } else if (!ev) window.location.href = e.href;
  }

  // ----- Badge -----
  // "3 non lues", "1 non lue", or the given text when nothing is unread.
  function unreadText(n, none) {
    if (!n) return none;
    return n + (n > 1 ? " non lues" : " non lue");
  }

  function paint() {
    const fresh = list.filter(unread);
    const n = fresh.length;
    const label = "Notifications, " + unreadText(n, "aucune non lue");
    if (bell.getAttribute("aria-label") !== label) { bell.setAttribute("aria-label", label); bell.title = label; }
    const text = n > 9 ? "9+" : String(n);
    if (count.textContent !== text) count.textContent = text;
    count.hidden = n === 0;
    bell.classList.toggle("has-unread", n > 0);
    bell.classList.toggle("has-alarm", fresh.some(function (e) { return e.tone === "alarm"; }));
    if (n > shownCount && motion()) ui.flash(count, "pop");
    shownCount = n;
    if (isOpen()) renderPanel();
    document.querySelectorAll(".nt-time").forEach(function (node) {
      const words = ago(node._at);
      if (node.textContent !== words) node.textContent = words;
    });
  }

  // ----- Panel -----
  function panelItem(e) {
    const li = el("li", "nt-item nt-" + e.tone);
    const box = row(e);
    // The panel closes; the focus goes back to the bell (the link is hidden now).
    if (e.href) box.addEventListener("click", function (ev) { follow(e, ev); closePanel(true); });
    const dot = el("span", "nt-dot");
    dot.append(el("span", "sr-only", "Non lue"));
    box.append(dot);
    li.append(box);
    return li;
  }

  // Keyed update: the nodes stay, so the focus stays on an item when a new event arrives.
  function renderPanel() {
    const n = list.filter(unread).length;
    summary.textContent = list.length ? unreadText(n, "tout est lu") : "";
    readAll.disabled = n === 0;
    empty.hidden = list.length > 0;
    listNode.hidden = list.length === 0;
    const keys = new Set(list.map(function (e) { return e.key; }));
    items.forEach(function (li, k) { if (!keys.has(k)) { li.remove(); items.delete(k); } });
    let prev = null;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      let li = items.get(e.key);
      if (!li) {
        li = panelItem(e);
        items.set(e.key, li);
        if (filled && motion()) { li.classList.add("nt-new"); setTimeout(function (n) { n.classList.remove("nt-new"); }, 1600, li); }
      }
      li.classList.toggle("is-unread", unread(e));
      const next = prev ? prev.nextSibling : listNode.firstChild;
      if (li !== next) {
        if (next) next.before(li);
        else listNode.append(li);
      }
      prev = li;
    }
    filled = true;
    edge();
  }

  // The list scrolls: a soft fade at the bottom while more items follow.
  function edge() {
    listNode.classList.toggle("more", listNode.scrollTop + listNode.clientHeight < listNode.scrollHeight - 2);
  }
  listNode.addEventListener("scroll", edge, { passive: true });

  function openPanel() {
    // One popover at a time: close the other popovers of the top bar (engine, user menu) with their own button.
    end.querySelectorAll("[aria-expanded='true']").forEach(function (b) { if (b !== bell) b.click(); });
    filled = false;
    renderPanel();
    paintSwitch();
    panel.hidden = false;
    listNode.scrollTop = 0;
    edge();
    bell.setAttribute("aria-expanded", "true");
    // The panel shows the same events: the toasts go.
    toasts.slice().forEach(function (t) { dismiss(t); });
    panel.focus({ preventScroll: true });
  }

  function closePanel(focusBell) {
    if (!isOpen()) return;
    panel.hidden = true;
    bell.setAttribute("aria-expanded", "false");
    if (focusBell) bell.focus();
  }

  bell.addEventListener("click", function () { if (isOpen()) closePanel(false); else openPanel(); });
  document.addEventListener("click", function (ev) {
    if (isOpen() && !bell.contains(ev.target) && !panel.contains(ev.target)) closePanel(false);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && isOpen()) closePanel(true);
  });
  panel.addEventListener("focusout", function (ev) {
    const next = ev.relatedTarget;
    if (next && next !== bell && !panel.contains(next)) closePanel(false);
  });

  // ----- Toasts -----
  // Under the top bar, on the right edge of its buttons. On a phone: full width (notify.css).
  function place() {
    const bar = topbar.getBoundingClientRect();
    const right = document.documentElement.clientWidth - end.getBoundingClientRect().right;
    stack.style.setProperty("--nt-top", Math.round(Math.max(12, bar.bottom + window.scrollY + 12)) + "px");
    stack.style.setProperty("--nt-right", Math.round(Math.max(12, right)) + "px");
  }

  // The toasts never go down to the agent dock or to the phone navigation: the oldest leaves first.
  function fit() {
    let limit = window.innerHeight - 12;
    [document.querySelector(".dock"), topbar.querySelector(".nav")].forEach(function (n) {
      if (n && getComputedStyle(n).position === "fixed") limit = Math.min(limit, n.getBoundingClientRect().top - 12);
    });
    const top = stack.getBoundingClientRect().top;
    while (toasts.length > 1 && top + toasts.reduce(function (h, t) { return h + t.slot.offsetHeight; }, 0) > limit) dismiss(toasts[0]);
  }

  function held() { return stack.matches(":hover") || stack.contains(document.activeElement); }

  function run(t) {
    if (t.timer || document.hidden || held()) return;
    t.start = Date.now();
    t.timer = setTimeout(function () { dismiss(t); }, t.left);
    if (t.bar) t.bar.play();
  }

  function stop(t) {
    if (!t.timer) return;
    clearTimeout(t.timer);
    t.timer = 0;
    t.left = Math.max(0, t.left - (Date.now() - t.start));
    if (t.bar) t.bar.pause();
  }

  // Older toasts move down smoothly when a new one comes in on top (FLIP).
  function slide(change) {
    if (!motion()) { change(); return; }
    const before = new Map();
    Array.prototype.forEach.call(stack.children, function (n) { before.set(n, n.getBoundingClientRect().top); });
    change();
    before.forEach(function (top, n) {
      const d = top - n.getBoundingClientRect().top;
      if (n.isConnected && Math.abs(d) > 0.5) n.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }], { duration: 420, easing: EASE });
    });
  }

  function toast(e) {
    if (toasts.some(function (t) { return t.key === e.key; })) return;
    place();
    const t = { key: e.key, slot: el("div", "nt-slot"), timer: 0, start: 0, left: e.tone === "alarm" ? LIFE.alarm : LIFE.other, bar: null };
    const card = el("div", "nt-toast nt-" + e.tone);
    const body = row(e, true);
    if (e.href) body.addEventListener("click", function (ev) { follow(e, ev); dismiss(t); });
    const close = ui.button("", "nt-close", function () { dismiss(t); });
    close.setAttribute("aria-label", "Fermer la notification");
    close.title = "Fermer";
    close.append(icon("close"));
    card.append(body, close);
    // A thin line shows the time left. It stops with the toast (pointer, focus, hidden page).
    if (!ui.reduced()) {
      const line = el("span", "nt-life");
      line.setAttribute("aria-hidden", "true");
      card.append(line);
      if (typeof line.animate === "function") {
        t.bar = line.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: t.left, easing: "linear", fill: "forwards" });
        t.bar.pause();
      }
    }
    t.slot.addEventListener("keydown", function (ev) { if (ev.key === "Escape") dismiss(t); });
    t.slot.append(card);
    while (toasts.length >= MAX) dismiss(toasts[0]);
    slide(function () { stack.prepend(t.slot); });
    toasts.push(t);
    fit();
    run(t);
  }

  function dismiss(t) {
    const i = toasts.indexOf(t);
    if (i === -1) return;
    toasts.splice(i, 1);
    clearTimeout(t.timer);
    const focused = t.slot.contains(document.activeElement);
    if (motion()) {
      const h = t.slot.offsetHeight;
      t.slot.classList.add("leaving");
      t.slot.firstChild.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: phone() ? "translateY(-8px)" : "translateX(24px)" }], { duration: 200, easing: "ease-in", fill: "forwards" });
      t.slot.animate([{ height: h + "px", paddingBottom: "8px" }, { height: "0px", paddingBottom: "0px" }], { duration: 260, delay: 160, easing: EASE, fill: "forwards" });
      // A timer, not onfinish: in a hidden page the animation waits, the toast must still go.
      setTimeout(function () { t.slot.remove(); }, 440);
    } else t.slot.remove();
    // Keyboard: the focus goes to the next toast, else to the bell.
    if (focused) {
      const next = toasts.length ? toasts[toasts.length - 1].slot.querySelector(".nt-close") : bell;
      next.focus({ preventScroll: true });
    }
  }

  stack.addEventListener("mouseenter", function () { toasts.forEach(stop); });
  stack.addEventListener("mouseleave", function () { if (!held()) toasts.forEach(run); });
  stack.addEventListener("focusin", function () { toasts.forEach(stop); });
  stack.addEventListener("focusout", function (ev) { if (!stack.contains(ev.relatedTarget) && !stack.matches(":hover")) toasts.forEach(run); });

  // Screen readers: polite, an alarm is assertive. Emptied first, so the same words are read again.
  function say(e) {
    const region = e.tone === "alarm" ? live.assertive : live.polite;
    region.textContent = "";
    setTimeout(function () { region.textContent = e.title + ". " + (e.short || e.text) + " " + e.agent + ", site " + e.site + "."; }, 60);
  }

  // ----- Browser alerts (page hidden) -----
  function permission() { return supported ? window.Notification.permission : "denied"; }
  function alertsOn() { return supported && !unavailable && permission() === "granted" && get("alerts") === "1"; }

  function hintText(unavailable, p, on) {
    if (unavailable) return "Non disponibles dans ce navigateur";
    if (p === "denied") return "Bloquées par le navigateur";
    return on ? "Actives quand la page est cachée" : "Quand la page est cachée";
  }

  function paintSwitch() {
    if (!supported) return;
    const p = permission();
    const on = alertsOn();
    sw.setAttribute("aria-checked", String(on));
    sw.disabled = p === "denied" || unavailable;
    hint.textContent = hintText(unavailable, p, on);
    hint.classList.toggle("blocked", p === "denied" || unavailable);
  }

  // Old browsers call the callback, new ones return a promise: the first answer wins.
  // If the browser throws, the Promise executor rejects ask() and the caller paints the switch again.
  function ask() {
    return new Promise(function (resolve) {
      let done = false;
      function finish() { if (!done) { done = true; resolve(permission()); } }
      const r = window.Notification.requestPermission(finish);
      if (r instanceof Promise) r.then(finish, finish);
    });
  }

  // A first alert shows that it works. Some browsers (Android) refuse page alerts: say it.
  function enable() {
    try {
      const n = new window.Notification("Synesis", { body: "Alertes du navigateur actives. Elles arrivent quand la page est cachée.", tag: "synesis-alerts-on", icon: "favicon.svg", silent: true });
      setTimeout(function () { n.close(); }, 4000);
    } catch (e) {
      unavailable = true;
      paintSwitch();
      return;
    }
    put("alerts", "1");
    paintSwitch();
  }

  sw.addEventListener("click", function () {
    if (alertsOn()) { put("alerts", "0"); paintSwitch(); return; }
    if (permission() === "granted") { enable(); return; }
    ask().then(function (p) { if (p === "granted") enable(); else paintSwitch(); }, function () { paintSwitch(); });
  });

  // Only one page of the browser sends an event: it claims the key in localStorage, then checks
  // after a short wait that the claim is still its own (the last writer wins).
  function systemAlert(e) {
    if (!alertsOn()) return;
    setTimeout(function () {
      if (!document.hidden || elsewhere.has(e.key) || !alertsOn()) return;
      const name = "sent:" + e.key;
      if (get(name)) return;
      const token = Array.prototype.map.call(window.crypto.getRandomValues(new Uint32Array(2)), function (n) { return n.toString(36); }).join("");
      put(name, token);
      setTimeout(function () {
        if (get(name) !== token) return;
        try {
          const n = new window.Notification(e.title, { body: e.agent + " · Site " + e.site + "\n" + (e.short || e.text), tag: e.key, icon: "favicon.svg" });
          n.onclick = function (ev) {
            if (ev && ev.preventDefault) ev.preventDefault();
            try { window.focus(); } catch (x) { /* ignore */ }
            n.close();
            follow(e, null);
          };
        } catch (err) { unavailable = true; paintSwitch(); }
      }, 250);
    }, GRACE);
  }

  // A browser that does not know this permission name rejects the promise (WebIDL rule): it does not throw.
  if (supported && navigator.permissions?.query) {
    navigator.permissions.query({ name: "notifications" }).then(function (s) { s.onchange = paintSwitch; }, function () { /* unknown name: the switch is painted on click */ });
  }

  // ----- New events -----
  function arrive(e) {
    // The person did it on this page a moment ago (take, close, share...): no toast here.
    const self = !!e.human && lastInput > 0 && Math.abs(e.fact - offset() - lastInput) < SELF;
    if (document.hidden) {
      if (!self && !elsewhere.has(e.key)) { waiting.push(e); systemAlert(e); }
      return;
    }
    tell(e.key);
    if (self) { mine.add(e.key); keepMine(); return; }
    say(e);
    if (!isOpen()) toast(e);
  }

  function tick() {
    const facts = store.history();
    // Reset of the demo: the list is empty again, the toasts go.
    if (!facts.length && (toasts.length || waiting.length || known.size || mine.size)) {
      toasts.slice().forEach(function (t) { dismiss(t); });
      waiting = [];
      known.clear();
      slots.clear();
      mine.clear();
      keepMine();
    }
    const now = store.now();
    list = events(facts).filter(function (e) { return e.at <= now; });
    // Only the events that come while the page is open: not the old ones at load, never one twice.
    const start = born + offset();
    list.forEach(function (e) {
      if (known.has(e.key)) return;
      known.add(e.key);
      const cut = e.key.lastIndexOf("@");
      const slot = e.key.slice(0, cut);
      const time = Number(e.key.slice(cut + 1));
      const twin = slots.has(slot) && Math.abs(slots.get(slot) - time) < TWIN;
      slots.set(slot, time);
      if (e.at > start && !twin) arrive(e);
    });
    paint();
  }

  // ----- Wiring -----
  document.addEventListener("pointerdown", function () { lastInput = Date.now(); }, true);
  document.addEventListener("keydown", function () { lastInput = Date.now(); }, true);
  window.addEventListener("synesis:state", tick);
  window.addEventListener("storage", function (ev) {
    if (ev.key === null || ev.key.startsWith(PREFIX)) { readKeys = readSet(); paintSwitch(); paint(); }
    if (ev.key === null || !ev.key.startsWith(PREFIX)) tick();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { toasts.forEach(stop); return; }
    // Back on this page: the toasts of what came while it was hidden, if no other page showed them.
    const show = waiting.filter(function (e) { return !elsewhere.has(e.key) && unread(e); }).slice(-MAX);
    waiting = [];
    show.forEach(function (e) { tell(e.key); toast(e); });
    toasts.forEach(run);
  });
  // Back from the browser cache: what came meanwhile is old for this page.
  window.addEventListener("pageshow", function (ev) {
    if (!ev.persisted) return;
    born = Date.now();
    readKeys = readSet();
    paintSwitch();
    tick();
  });
  window.addEventListener("resize", function () { if (toasts.length) { place(); fit(); } });

  paintSwitch();
  place();
  tick();
  setInterval(tick, 300);
})();
