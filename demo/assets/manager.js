// Manager view: what the network avoided (physical quantities first, euros as an option), losses,
// sites, antibodies received and sent, search ("Trouver") and detail.
// Complexity: n antibodies, q query words. Search: O(n · q). n is small (< 50).
(function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  const el = ui.el;
  const list = document.getElementById("abList");
  const query = document.getElementById("q");
  const noResult = document.getElementById("noResult");
  const detail = document.getElementById("abDetail");
  let selected = "";

  // Remove accents and case, so "capteur" finds "Capteur" and "fuite" finds "Fuite".
  function norm(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

  function siteList(ids) {
    if (!ids.length) return "pas encore partagé";
    return (ids.length > 1 ? "Sites " : "Site ") + ids.join(" et ");
  }

  function matches(a) {
    const text = norm([a.id, "site " + a.origin, a.title, a.signal, a.action, a.result].join(" "));
    return norm(query.value).split(/\s+/).filter(Boolean).every(function (w) { return text.indexOf(w) !== -1; });
  }

  function renderDetail(a) {
    detail.hidden = !a;
    if (!a) return;
    const head = el("div", "ab-detail-head");
    head.append(el("span", "", a.id + " · origine site " + a.origin), el("span", "", "validé par " + a.validatedBy));
    const nodes = [head, el("h3", "", a.title), ui.fact("Signal", a.signal), ui.fact("Action validée", a.action), ui.fact("Résultat mesuré", a.result), ui.fact("Diffusé à", siteList(a.sharedTo))];
    if (!a.shared) {
      const row = el("div", "actions");
      row.append(ui.button("Partager l’anticorps", "btn", function () { store.share(a.id); render(); }));
      nodes.push(row);
    }
    nodes.push(el("p", "small muted", "Seule la règle quitte le site d’origine, les mesures brutes restent sur place"));
    detail.replaceChildren(...nodes);
  }

  function renderAntibodies() {
    const all = store.antibodies();
    const found = all.filter(matches);
    let current = found.find(function (a) { return a.id === selected; });
    if (!current) { current = found[0]; selected = current ? current.id : ""; }
    list.replaceChildren(...found.map(function (a) {
      const b = ui.button("", "ab-item", function () { selected = a.id; renderAntibodies(); });
      b.setAttribute("aria-pressed", String(a.id === selected));
      b.append(ui.who(a.id.slice(-2), a.title, a.id + " · site " + a.origin + (a.isNew ? " · nouveau" : "") + (a.shared ? "" : " · à partager")));
      return b;
    }));
    noResult.hidden = found.length !== 0;
    renderDetail(current);
  }

  // State of a site: alarm first, then preventive ticket, then other open tickets.
  function sitePill(alarm, prev, open) {
    if (alarm) return ui.pill("Alarme " + alarm.signal.label.split(" ").pop(), "alarm");
    if (prev) return ui.pill("Préventif " + prev.signal.label.split(" ").pop(), "ab");
    return open.length ? ui.pill("À vérifier", "") : ui.pill("Normal", "ok");
  }

  function renderSites() {
    const tickets = store.tickets();
    const antibodies = store.antibodies();
    const rows = data.sites.map(function (s) {
      const open = tickets.filter(function (t) { return t.site === s.id && t.status !== "done"; });
      const alarm = open.find(function (t) { return t.severity === "alarm"; });
      const prev = open.find(function (t) { return t.severity === "prev"; });
      const state = sitePill(alarm, prev, open);
      const received = antibodies.filter(function (a) { return a.sharedTo.indexOf(s.id) !== -1; }).length;
      const sent = antibodies.filter(function (a) { return a.origin === s.id && a.shared; }).length;
      const tr = el("tr");
      const name = el("th");
      name.scope = "row";
      name.append(ui.who(s.id, s.short, s.name.split(" · ")[1]));
      const stateCell = el("td", "state-cell");
      stateCell.append(state);
      tr.append(name, stateCell);
      [["Tickets", open.length], ["Reçus", received], ["Envoyés", sent]].forEach(function (x) {
        const td = el("td", "num", String(x[1]));
        td.dataset.label = x[0];
        tr.append(td);
      });
      return tr;
    });
    const tbody = document.getElementById("sitesBody");
    tbody.replaceChildren(...rows);
  }

  // Built once, then updated: the bars slide and the amounts count.
  const lossTypes = [["Fuite d’air comprimé", "air"], ["Vibration anormale", "vibration"], ["Capteur abîmé", "sensor"], ["Rebuts qualité", "quality"]];
  let lossRows = null;

  function renderLosses() {
    const l = store.losses();
    const max = Math.max.apply(null, lossTypes.map(function (x) { return l.byType[x[1]] || 0; }));
    ui.count(document.getElementById("kLoss"), l.total, ui.euro);
    if (!lossRows) {
      lossRows = lossTypes.map(function (x) {
        const row = el("div", "loss-row");
        const amount = el("strong");
        row.append(el("span", "", x[0]), ui.track(0), amount);
        return { row: row, bar: row.querySelector(".track span"), amount: amount };
      });
      const box = document.getElementById("lossBars");
      box.replaceChildren(...ui.rise(lossRows.map(function (r) { return r.row; }), 2));
    }
    lossTypes.forEach(function (x, i) {
      lossRows[i].bar.style.width = ((l.byType[x[1]] || 0) / max * 100) + "%";
      ui.count(lossRows[i].amount, l.byType[x[1]] || 0, ui.euro);
    });
  }

  // ----- Avoided losses: what was avoided first (no money), then the euros as an option -----
  // One line per event (store.avoided()). The euros come only from the cost hypotheses below.
  // Events and demo costs are SYNTHETIC (data.js, docs/recherche/materiel-simule.md section 6): the page says so.
  // The costs and the euro switch stay in this browser (localStorage). No personal data.
  const COSTS_KEY = "synesis-costs";
  const EUROS_KEY = "synesis-euros";
  const DEMO = {};
  data.costs.forEach(function (c) { DEMO[c.key] = c.value; });
  const sw = document.getElementById("euros");
  const money = document.getElementById("avoidMoney");
  const basis = document.getElementById("avoidBasis");
  const form = document.getElementById("costs");
  const restore = document.getElementById("costsReset");
  const status = document.getElementById("costsStatus");
  const ledgerBody = document.getElementById("ledgerBody");
  const qtyHead = document.getElementById("ledgerQty");
  const kAvoided = document.getElementById("kAvoided");
  const kTotal = document.getElementById("ledgerTotal");
  const stats = { repair: "kRepair", stop: "kStop", parts: "kParts", kwh: "kKwh", soda: "kSoda" };
  Object.keys(stats).forEach(function (k) { stats[k] = document.getElementById(stats[k]); });
  const inputs = {};
  const rows = new Map(); // event id -> its table row and cells
  let painted = false; // after the first draw, a new row or a row that becomes counted glows once
  let costs = readCosts();
  let euros = readEuros();
  let statusTimer = 0;

  // A cost typed by the user: "1 200", "0,15" or "0.15". null if it is not a number from 0 to the maximum.
  // Four decimals at most, so the formula on screen shows the price that the sum uses.
  function parse(c, text) {
    const t = String(text).replace(/[\s  ]/g, "").replace(",", ".");
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return null;
    const v = Math.round(Number(t) * 10000) / 10000;
    return isFinite(v) && v >= 0 && v <= c.max ? v : null;
  }

  // Still typing ("", "0,"): not an error yet.
  // trim() removes the same characters as \s.
  function partial(text) { return /^\d*[.,]?$/.test(String(text).trim()); }

  function readCosts() {
    const out = { ...DEMO };
    try {
      const saved = JSON.parse(window.localStorage.getItem(COSTS_KEY));
      data.costs.forEach(function (c) {
        const v = saved && saved[c.key];
        if (typeof v === "number" && isFinite(v) && v >= 0 && v <= c.max) out[c.key] = v;
      });
    } catch (e) { /* storage blocked or empty: demo values */ }
    return out;
  }

  function isDemo() { return data.costs.every(function (c) { return costs[c.key] === c.value; }); }

  function saveCosts() {
    try {
      if (isDemo()) window.localStorage.removeItem(COSTS_KEY);
      else window.localStorage.setItem(COSTS_KEY, JSON.stringify(costs));
    } catch (e) { /* memory only */ }
  }

  function readEuros() {
    try { return window.localStorage.getItem(EUROS_KEY) === "1"; } catch (e) { return false; }
  }

  function saveEuros() {
    try {
      if (euros) window.localStorage.setItem(EUROS_KEY, "1");
      else window.localStorage.removeItem(EUROS_KEY);
    } catch (e) { /* memory only */ }
  }

  // French formats: 1 200 and 0,15. A price with cents keeps two decimals: 0,40 €/kg.
  function whole(v) { return ui.num(Math.round(v), 0); }
  function price(v) { return Number.isInteger(v) ? ui.num(v, 0) : v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }); }
  function field(v) { return Number.isInteger(v) ? String(v) : v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false }); }
  function plural(n, one, many) { return Math.round(n) > 1 ? many : one; }

  // How each quantity reads without money, and its unit in a formula.
  const SAY = {
    stop: function (n) { return whole(n) + " h d’arrêt"; },
    repair: function (n) { return whole(n) + plural(n, " réparation", " réparations") + " d’urgence"; },
    kwh: function (n) { return whole(n) + " kWh d’électricité"; },
    soda: function (n) { return whole(n) + " kg de soude"; },
    parts: function (n) { return whole(n) + plural(n, " pièce", " pièces"); }
  };
  const UNIT = { stop: "h", kwh: "kWh", soda: "kg", parts: "pièces" };
  // Base rules of a site (engine.js keys), in words.
  const RULES = { seuil: "alarme 4,5 mm/s", rebuts: "rebuts > 3 %", fuite: "fuite d’air", capteur: "verre pH fissuré" };

  function used(e) { return data.costs.filter(function (c) { return e[c.key]; }); }

  function quantities(e) {
    return used(e).map(function (c) { return SAY[c.key](e[c.key]); }).join(" · ");
  }

  // Formula of one line: quantity × cost, for each quantity. One repair reads "1 200 €", not "1 × 1 200 €".
  function formula(e) {
    return used(e).map(function (c) {
      const q = e[c.key];
      if (c.key === "repair") return (q === 1 ? "" : whole(q) + " × ") + price(costs.repair) + " €";
      return whole(q) + " " + UNIT[c.key] + " × " + price(costs[c.key]) + " " + c.unit;
    }).join(" + ");
  }

  function byText(e) {
    if (!e.antibody) return "Règle du site · " + (RULES[e.rule] || e.rule);
    return "Anticorps " + e.antibody + (e.from ? " · venu du site " + e.from : "");
  }

  function whenText(e) {
    if (e.pending) return "en cours";
    if (e.live) return "aujourd’hui";
    return e.days === 1 ? "hier" : "il y a " + e.days + " jours";
  }

  // Open tickets that count only once closed with a confirmed cause (P-220 after the share).
  function pending() {
    const known = store.antibodies();
    return store.tickets().filter(function (t) {
      const block = data.tickets[t.asset].avoided;
      return t.status !== "done" && !t.rejected && !!block && typeof block === "object";
    }).map(function (t) {
      const learned = t.severity === "prev" && t.signal.learn ? t.signal.learn : null;
      const ab = learned && known.find(function (a) { return a.id === learned; });
      return {
        ...data.tickets[t.asset].avoided,
        id: t.id, pending: true, preventive: t.severity === "prev", site: t.site, machine: t.signal.label,
        antibody: learned, rule: learned ? null : t.rule, from: ab ? ab.origin : null
      };
    });
  }

  function makeRow() {
    const r = { tr: el("tr"), when: el("td", "when"), event: el("th", "event"), by: el("td", "by"), qty: el("td", "qty"), sum: el("td", "amount money") };
    r.event.scope = "row";
    r.title = el("span", "event-title");
    r.where = el("span", "event-where");
    r.event.append(r.title, r.where);
    r.phys = el("span", "qty-main phys");
    r.calc = el("span", "qty-main calc money");
    r.note = el("span", "qty-detail");
    r.qty.append(r.phys, r.calc, r.note);
    r.tr.append(r.when, r.event, r.by, r.qty, r.sum);
    // The glow plays once, then the class goes, so a row that moves does not glow again.
    r.tr.addEventListener("animationend", function () { r.tr.classList.remove("fresh", "fresh-ab"); });
    return r;
  }

  function titleText(e) {
    if (!e.pending) return e.title;
    return (e.preventive ? "Ticket préventif " : "Ticket ouvert ") + e.id;
  }

  function fillRow(r, e) {
    r.tr.classList.toggle("pending", !!e.pending);
    r.when.textContent = whenText(e);
    r.title.textContent = titleText(e);
    r.where.textContent = "Site " + e.site + " · " + e.machine;
    const by = byText(e);
    if (r.byText !== by) { r.by.replaceChildren(ui.pill(by, e.antibody ? "ab" : "")); r.byText = by; }
    r.phys.textContent = quantities(e);
    r.note.textContent = e.pending ? "Compté à la clôture, si le technicien confirme la cause" : e.detail;
  }

  // Table rows are kept from one draw to the next: amounts count from their last value,
  // and a pending line that becomes counted stays in place and glows.
  function renderAvoided() {
    const counted = store.avoided();
    const all = pending().concat(counted);
    const seen = new Set();
    const trs = all.map(function (e) {
      seen.add(e.id);
      let r = rows.get(e.id);
      const born = !r;
      if (!r) { r = makeRow(); rows.set(e.id, r); }
      const confirmed = !!r.entry && !!r.entry.pending && !e.pending;
      r.entry = e;
      fillRow(r, e);
      if (painted && (born || confirmed)) ui.flash(r.tr, e.antibody ? "fresh-ab" : "fresh");
      return r.tr;
    });
    rows.forEach(function (r, id) { if (!seen.has(id)) rows.delete(id); });
    const kids = ledgerBody.children;
    if (trs.length !== kids.length || trs.some(function (tr, i) { return kids[i] !== tr; })) ledgerBody.replaceChildren(...trs);
    painted = true;

    // Totals of the counted events only, without money.
    const total = { repair: 0, stop: 0, parts: 0, kwh: 0, soda: 0 };
    counted.forEach(function (e) { Object.keys(total).forEach(function (k) { total[k] += e[k] || 0; }); });
    Object.keys(stats).forEach(function (k) { ui.count(stats[k], total[k], whole, 1400); });
    document.getElementById("kRepairLabel").textContent = plural(total.repair, "panne évitée", "pannes évitées");
    document.getElementById("kStopLabel").textContent = plural(total.stop, "heure d’arrêt évitée", "heures d’arrêt évitées");
    document.getElementById("kPartsLabel").textContent = plural(total.parts, "pièce non rebutée", "pièces non rebutées");
    const open = all.length - counted.length;
    document.getElementById("ledgerCount").textContent = counted.length + plural(counted.length, " événement", " événements") +
      " sur 30 jours" + (open ? " · " + open + " à confirmer" : "");
    renderMoney();
  }

  function basisText() {
    if (!euros) return "Quantités physiques, sans hypothèse de prix.";
    return isDemo() ? "Calcul avec les coûts par défaut." : "Calcul avec vos coûts.";
  }

  // Money view: the formula and the amount of each line, the total. Whole euros per line (store.worth),
  // so the lines on screen add up to the total.
  function renderMoney() {
    let total = 0;
    rows.forEach(function (r) {
      const e = r.entry;
      if (e.pending) {
        r.calc.textContent = "Pas encore compté";
        r.sum.textContent = "—";
        r.sum._shown = undefined;
        return;
      }
      const v = store.worth(e, costs);
      total += v;
      r.calc.textContent = formula(e) + " =";
      ui.count(r.sum, v, ui.euro, 700);
    });
    ui.count(kAvoided, total, ui.euro, 1800);
    ui.count(kTotal, total, ui.euro, 1800);
    basis.textContent = basisText();
    return total;
  }

  // Screen readers hear the new total once the user stops typing.
  function announce(prefix) {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      status.textContent = (prefix || "") + "Total : " + ui.euro(renderMoney()) + " de pertes évitées en 30 jours.";
    }, 700);
  }

  function setEuros(on, animate) {
    euros = on;
    document.body.classList.toggle("show-euros", on);
    sw.setAttribute("aria-checked", String(on));
    money.hidden = !on;
    form.hidden = !on;
    qtyHead.textContent = on ? "Calcul" : "Évité";
    if (on && animate) {
      // The euros count up from 0, as if the page computed them now.
      [kAvoided, kTotal].concat(Array.from(rows.values(), function (r) { return r.sum; })).forEach(function (n) {
        if (!n._running && n.textContent !== "—") n._shown = 0;
      });
      ui.flash(money, "reveal");
      ui.flash(form, "reveal");
    }
    renderMoney();
  }

  function markChanged(c) {
    inputs[c.key].closest(".cost").classList.toggle("changed", costs[c.key] !== c.value);
  }

  // Show the current costs in the fields. The field being typed in keeps what the user types.
  function fillInputs() {
    data.costs.forEach(function (c) {
      const input = inputs[c.key];
      if (document.activeElement !== input) { input.value = field(costs[c.key]); input.removeAttribute("aria-invalid"); }
      markChanged(c);
    });
  }

  function buildForm() {
    const grid = document.getElementById("costsGrid");
    data.costs.forEach(function (c) {
      const label = el("label", "cost");
      const box = el("span", "cost-box");
      const input = el("input");
      input.type = "text";
      input.id = "cost-" + c.key;
      input.inputMode = "decimal";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("aria-describedby", "costsNote");
      // Live: each valid number updates the formulas and the totals at once.
      input.addEventListener("input", function () {
        const v = parse(c, input.value);
        if (v === null) {
          // Still typing: wait. A wrong value: say it and keep the last good value.
          if (partial(input.value)) input.removeAttribute("aria-invalid");
          else input.setAttribute("aria-invalid", "true");
          return;
        }
        input.removeAttribute("aria-invalid");
        if (costs[c.key] === v) return;
        costs[c.key] = v;
        saveCosts();
        markChanged(c);
        renderMoney();
        announce();
      });
      // Leaving the field: an empty or wrong value goes back to the last good one.
      input.addEventListener("change", function () {
        if (parse(c, input.value) === null) input.value = field(costs[c.key]);
        input.removeAttribute("aria-invalid");
      });
      box.append(input, el("span", "cost-unit", c.unit));
      label.append(el("span", "cost-name", c.label), box);
      grid.append(label);
      inputs[c.key] = input;
    });
    fillInputs();
  }

  buildForm();
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  restore.addEventListener("click", function () {
    costs = { ...DEMO };
    saveCosts();
    fillInputs();
    renderMoney();
    announce("Coûts par défaut remis. ");
  });
  sw.addEventListener("click", function () {
    setEuros(!euros, true);
    saveEuros();
  });

  function render() {
    renderSites();
    renderLosses();
    renderAvoided();
    renderAntibodies();
  }

  query.addEventListener("input", renderAntibodies);
  document.getElementById("reset").addEventListener("click", function () {
    store.reset();
    query.value = "";
    selected = "";
    // A clean demo also starts with the demo costs and the view without euros.
    costs = { ...DEMO };
    saveCosts();
    fillInputs();
    setEuros(false, false);
    saveEuros();
    render();
  });
  window.addEventListener("storage", function (e) {
    // Another tab changed the costs or the euro switch: follow it.
    if (e.key === COSTS_KEY || e.key === EUROS_KEY || e.key === null) {
      costs = readCosts();
      fillInputs();
      setEuros(readEuros(), false);
    }
    store.refresh();
    render();
  });
  // Server engine: redraw when a ticket or a share changed, else only the losses move.
  let seen = "";
  function signature() {
    return JSON.stringify(store.tickets().map(function (t) { return [t.asset, t.status, !!t.rejected]; })) + store.antibodies().map(function (a) { return a.id + a.shared; }).join();
  }
  window.addEventListener("synesis:state", function () { const s = signature(); if (s !== seen) { seen = s; render(); } else renderLosses(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { store.refresh(); render(); } });
  // Live feed: new tickets update the sites table, the losses update every 500 ms.
  setInterval(function () { if (store.update()) render(); else renderLosses(); }, 500);
  // Entrance on the first draw only. After that, changes slide in place.
  const page = document.querySelector(".wrap");
  ui.rise(Array.prototype.slice.call(document.querySelectorAll(".summary > *, .ledger-card, .columns > *")));
  ui.enter(page, true);
  setEuros(euros, false);
  render();
  setTimeout(function () { ui.enter(page, false); }, 2400);
})();
