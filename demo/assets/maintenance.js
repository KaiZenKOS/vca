// Maintenance view: ticket queue (by priority) and one ticket in detail.
// The technician takes the ticket, gives the measure after the work, and closes it.
(function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  const el = ui.el;
  const queue = document.getElementById("queue");
  const detail = document.getElementById("detail");
  const aside = document.getElementById("aside");
  const toast = document.getElementById("toast");
  let selected = window.location.hash.slice(1); // ticket id
  let draft = {};
  let error = "";
  let toastTimer = 0;
  let shown = null; // ticket id on screen: a new one plays the entrance animations
  let born = false; // an antibody was just created: the card glows once
  let known = null; // ticket ids already in the queue: a new one slides in

  function say(text) {
    toast.textContent = text;
    toast.classList.remove("toast");
    toast.getBoundingClientRect(); // the reflow restarts the CSS animation
    toast.classList.add("toast");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.textContent = ""; }, 5000);
  }

  function siteName(id) {
    return data.sites.find(function (s) { return s.id === id; }).name;
  }

  function select(id) {
    selected = id;
    error = "";
    window.history.replaceState(null, "", "#" + id);
    render();
  }

  function reading(t) {
    const series = store.series(t.asset);
    return ui.value(t.signal, series[series.length - 1]);
  }

  function ticketNote(t) {
    if (t.status === "done") return "Clôturé";
    if (t.lossPerHour) return "Perte estimée " + ui.euro(t.lossPerHour) + " / h";
    return "Détecté avant la casse";
  }

  // CSS tone of a ticket severity: alarm (red), prev (antibody rule), else none.
  function severityTone(severity) {
    if (severity === "alarm") return "alarm";
    if (severity === "prev") return "ab";
    return "";
  }

  function queueItem(t) {
    const b = ui.button("", "card ticket", function () { select(t.id); });
    b.setAttribute("aria-pressed", String(t.id === selected));
    const row = el("span", "ticket-row");
    row.append(el("strong", "reading", reading(t)), ui.spark(t.signal, store.series(t.asset)));
    const note = ticketNote(t);
    const foot = el("span", "ticket-foot");
    foot.append(ui.ticketPill(t), el("span", "small muted", note));
    b.append(ui.who(t.site, t.signal.label, t.id + " · Site " + t.site), row, foot);
    return b;
  }

  function closure(t) {
    const form = el("form", "closure");
    const label = el("label", "measure");
    const box = el("span", "measure-input");
    const input = el("input");
    input.type = "text";
    input.inputMode = "decimal";
    input.autocomplete = "off";
    input.maxLength = 8;
    input.value = draft[t.id] !== undefined ? draft[t.id] : t.measure.suggested;
    input.addEventListener("input", function () { draft[t.id] = input.value; });
    box.append(input, el("span", "small muted", t.measure.unit));
    label.append(document.createTextNode(t.measure.label), box);
    const submit = el("button", "btn", t.rejected ? "Clôturer sans anticorps" : "Clôturer et créer l’anticorps");
    submit.type = "submit";
    form.append(label, submit);
    if (!t.rejected) {
      form.append(ui.button("Rejeter la proposition", "link-btn", function () {
        store.reject(t.asset);
        say("Proposition rejetée. Aucun anticorps ne sera créé.");
        render();
      }));
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const result = store.close(t.asset, input.value);
      error = result.ok ? "" : result.error;
      if (result.ok) say(result.antibody ? t.id + " clôturé · anticorps " + result.antibody + " créé" : t.id + " clôturé sans anticorps");
      born = result.ok && !!result.antibody;
      render();
    });
    return form;
  }

  function antibodyActions(t) {
    const box = el("div", "actions");
    const ab = store.antibodies().find(function (a) { return a.id === t.antibody.id; });
    if (!ab) return box;
    if (!ab.shared) {
      box.append(ui.button("Partager l’anticorps " + ab.id, "btn", function () {
        store.share(ab.id);
        say(ab.id + " partagé avec les autres sites");
        render();
      }));
    }
    const a = el("a", "btn-ghost", ab.shared ? "Voir le réseau" : "Voir la vue Manager");
    a.href = ab.shared ? "index.html" : "manager.html";
    box.append(a);
    return box;
  }

  function renderAside(t) {
    aside.hidden = !t;
    if (!t) return;
    const facts = ui.card("facts");
    facts.append(ui.fact("Cause probable", t.cause), ui.fact("Preuve à l’alerte", t.proof), ui.fact("Action proposée", t.action));
    const conf = ui.card("confidence");
    conf.append(ui.gauge("Confiance de la détection · estimation", t.confidence));
    // Related measures only while the ticket is open: after the repair they are back to normal.
    const src = ui.sources(t.signal, t.status === "done" ? [] : store.related(t.asset));
    const kb = store.knowledge(t.asset);
    const cards = [facts].concat(kb ? [ui.knowledge(t.signal, kb)] : [], [src, conf, el("p", "safety", "Synesis lit les automates et n’écrit jamais dedans. Un humain valide et intervient")]);
    aside.replaceChildren(...ui.rise(cards, 2));
  }

  function renderDetail(t, fresh) {
    detail.classList.toggle("is-empty", !t);
    if (!t) {
      const empty = el("div", "empty");
      const a = el("a", "btn", "Aller au réseau");
      a.href = "index.html";
      empty.append(...ui.rise([el("h2", "", "Aucun ticket"), el("p", "", "Les règles de détection surveillent les signaux. Aucun ticket ouvert."), a]));
      detail.replaceChildren(empty);
      return;
    }
    const head = el("div", "detail-head");
    const title = el("div", "detail-title");
    title.append(el("h2", "", t.signal.label), el("span", "small muted", t.id + " · " + siteName(t.site)),
      t.status === "doing" ? ui.pill("En cours", severityTone(t.severity)) : ui.ticketPill(t));
    const now = ui.reading(t.signal, store.series(t.asset), fresh);
    now.className = "detail-reading";
    head.append(title, now);
    // Data path (sensors → PLC → site agent) and the correlations of the diagnostic agent.
    const nodes = [head, ui.chart(t.signal, store.series(t.asset), fresh), ui.chain(t.signal, t.status === "done" ? [] : store.related(t.asset))];
    const corr = t.status === "done" ? null : store.correlations(t.asset);
    if (corr) {
      const c = ui.correlation(t.signal, corr);
      c.classList.add("inset");
      nodes.push(c);
    }
    ui.rise([head]);
    const ex = ui.explanation(t.id);
    if (ex) nodes.push(ex);
    const foot = el("div", "detail-foot");
    if (t.status === "new") {
      const row = el("div", "actions");
      row.append(ui.button("Prendre en charge", "btn", function () { store.take(t.asset); say(t.id + " pris en charge"); render(); }), ui.explainButton(t.id, render));
      foot.append(row);
    } else if (t.status === "doing") {
      if (t.rejected) foot.append(el("p", "small muted", "Proposition rejetée par le technicien, la cause reste à trouver"));
      foot.append(closure(t));
      if (error) {
        const p = el("p", "error-text", error);
        p.setAttribute("role", "alert");
        foot.append(p);
      }
      foot.append(ui.explainButton(t.id, render, "link-btn"));
    } else {
      foot.append(ui.fact("Mesure après intervention", store.formatMeasure(t.asset, t.measure)));
      if (!t.rejected) foot.append(antibodyActions({ antibody: data.tickets[t.asset].antibody }));
      foot.append(ui.explainButton(t.id, render, "link-btn"));
    }
    ui.rise([foot], 2);
    nodes.push(foot);
    detail.replaceChildren(...nodes);
    if (born) ui.flash(detail, "born");
    born = false;
  }

  // The ticket template has "measure" rules; the state has the measured value. Keep both.
  function tickets() {
    return store.tickets().map(function (t) {
      return { ...t, measure: t.status === "done" ? t.measure : data.tickets[t.asset].measure, antibody: data.tickets[t.asset].antibody };
    });
  }

  function render() {
    const list = tickets();
    const open = list.filter(function (t) { return t.status !== "done"; }).length;
    document.getElementById("count").textContent = open + (open > 1 ? " ouverts" : " ouvert") + " · par priorité";
    let current = list.find(function (t) { return t.id === selected; });
    if (!current && list.length) { current = list[0]; selected = current.id; }
    const id = current ? current.id : "";
    const fresh = id !== shown;
    ui.enter(queue, shown === null); // the queue moves on the first draw only
    ui.enter(detail, fresh);
    ui.enter(aside, fresh);
    shown = id;
    const items = ui.rise(list.map(function (t) {
      const item = queueItem(t);
      if (known && !known.has(t.id)) item.classList.add("arrive");
      return item;
    }));
    known = new Set(list.map(function (t) { return t.id; }));
    queue.replaceChildren(...items);
    renderDetail(current, fresh);
    renderAside(current);
    seen = signature();
  }

  // Server engine: redraw only when a ticket or a share changed (not while the technician types).
  let seen = "";
  function signature() {
    return JSON.stringify(store.tickets().map(function (t) { return [t.asset, t.status, !!t.rejected]; })) + store.antibodies().map(function (a) { return a.id + a.shared; }).join();
  }
  window.addEventListener("synesis:state", function () { if (signature() !== seen) render(); });

  window.addEventListener("hashchange", function () { select(window.location.hash.slice(1)); });
  window.addEventListener("storage", function () { store.refresh(); render(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { store.refresh(); render(); } });
  // Live feed: a rule can fire while this page is open (for example site B after a share).
  setInterval(function () { if (store.update()) render(); }, 500);
  render();
})();
