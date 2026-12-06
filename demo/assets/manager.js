// Manager view: losses, sites, antibodies received and sent, search ("Trouver") and detail.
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
    const nodes = [head, el("h3", "", a.title), ui.fact("Signal", a.signal), ui.fact("Action validée", a.action), ui.fact("Résultat mesuré · simulé", a.result), ui.fact("Diffusé à", siteList(a.sharedTo))];
    if (!a.shared) {
      const row = el("div", "actions");
      row.append(ui.button("Partager l’anticorps", "btn", function () { store.share(a.id); render(); }));
      nodes.push(row);
    }
    nodes.push(el("p", "small muted", "Seule la règle quitte le site d’origine, les mesures brutes restent sur place"));
    detail.replaceChildren.apply(detail, nodes);
  }

  function renderAntibodies() {
    const all = store.antibodies();
    const found = all.filter(matches);
    let current = found.find(function (a) { return a.id === selected; });
    if (!current) { current = found[0]; selected = current ? current.id : ""; }
    list.replaceChildren.apply(list, found.map(function (a) {
      const b = ui.button("", "ab-item", function () { selected = a.id; renderAntibodies(); });
      b.setAttribute("aria-pressed", String(a.id === selected));
      b.append(ui.who(a.id.slice(-2), a.title, a.id + " · site " + a.origin + (a.isNew ? " · nouveau" : "") + (a.shared ? "" : " · à partager")));
      return b;
    }));
    noResult.hidden = found.length !== 0;
    renderDetail(current);
  }

  function renderSites() {
    const tickets = store.tickets();
    const antibodies = store.antibodies();
    const rows = data.sites.map(function (s) {
      const open = tickets.filter(function (t) { return t.site === s.id && t.status !== "done"; });
      const alarm = open.find(function (t) { return t.severity === "alarm"; });
      const prev = open.find(function (t) { return t.severity === "prev"; });
      const state = alarm ? ui.pill("Alarme " + alarm.signal.label.split(" ").pop(), "alarm")
        : prev ? ui.pill("Préventif " + prev.signal.label.split(" ").pop(), "ab")
        : open.length ? ui.pill("À vérifier", "") : ui.pill("Normal", "ok");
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
    tbody.replaceChildren.apply(tbody, rows);
  }

  // Built once, then updated: the bars slide and the amounts count.
  const lossTypes = [["Fuite d’air comprimé", "air"], ["Vibration anormale", "vibration"], ["Capteur abîmé", "sensor"], ["Rebuts qualité", "quality"]];
  let lossRows = null;

  function renderLosses() {
    const l = store.losses();
    const max = Math.max.apply(null, lossTypes.map(function (x) { return l.byType[x[1]] || 0; }));
    ui.count(document.getElementById("kLoss"), l.total, ui.euro);
    ui.count(document.getElementById("kAvoided"), l.avoided, ui.euro, 1800);
    if (!lossRows) {
      lossRows = lossTypes.map(function (x) {
        const row = el("div", "loss-row");
        const amount = el("strong");
        row.append(el("span", "", x[0]), ui.track(0), amount);
        return { row: row, bar: row.querySelector(".track span"), amount: amount };
      });
      const box = document.getElementById("lossBars");
      box.replaceChildren.apply(box, ui.rise(lossRows.map(function (r) { return r.row; }), 2));
    }
    lossTypes.forEach(function (x, i) {
      lossRows[i].bar.style.width = ((l.byType[x[1]] || 0) / max * 100) + "%";
      ui.count(lossRows[i].amount, l.byType[x[1]] || 0, ui.euro);
    });
  }

  function render() {
    renderSites();
    renderLosses();
    renderAntibodies();
  }

  query.addEventListener("input", renderAntibodies);
  document.getElementById("reset").addEventListener("click", function () {
    store.reset();
    query.value = "";
    selected = "";
    render();
  });
  window.addEventListener("storage", function () { store.refresh(); render(); });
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
  ui.rise([].slice.call(document.querySelectorAll(".summary > *, .columns > *")));
  ui.enter(page, true);
  render();
  setTimeout(function () { ui.enter(page, false); }, 2400);
})();
