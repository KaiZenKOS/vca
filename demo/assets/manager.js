// Manager view: KPIs, sites table, antibody list with search ("Trouver") and a detail panel.
// Data: synthetic base data + antibodies created in the Maintenance view (SynesisStore).
// Complexity: n antibodies, q query words. Search: O(n · q) string checks on a precomputed
// lowercase text per antibody. Selection uses a Map: O(1). n is small (< 50).
(function () {
  "use strict";
  const d = window.SYNESIS_DATA;
  const store = window.SynesisStore;
  const list = document.getElementById("abList");
  const query = document.getElementById("q");
  const noResult = document.getElementById("noResult");

  // Antibodies created during the demo come first (newest).
  const created = store.created();
  const antibodies = created.slice().reverse().map(function (a) { return Object.assign({ isNew: true }, a); }).concat(d.antibodies);
  const byId = new Map(antibodies.map(function (a) { return [a.id, a]; }));
  let selected = antibodies[0].id;

  // Remove accents and case, so "capteur" finds "Capteur" and "fuite" finds "Fuite".
  function norm(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  const haystack = new Map(antibodies.map(function (a) {
    return [a.id, norm([a.id, a.origin, a.title, a.signal, a.action, a.result, a.sharedTo].join(" "))];
  }));

  function cell(text, cls) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    td.textContent = text;
    return td;
  }

  // Sites table
  const body = document.getElementById("sitesBody");
  d.sites.forEach(function (s) {
    const tr = document.createElement("tr");
    tr.appendChild(cell(s.name));
    const td = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = "pill " + s.status;
    pill.textContent = s.statusLabel;
    td.appendChild(pill);
    tr.appendChild(td);
    const siteLabel = s.name.split(" · ")[0];
    const open = d.tickets.filter(function (t) { return t.site === siteLabel && (store.status(t.id) || t.status) !== "done"; }).length;
    tr.appendChild(cell(String(open)));
    tr.appendChild(cell(s.lastAntibody, "muted"));
    body.appendChild(tr);
  });

  // KPIs
  const openTickets = d.tickets.filter(function (t) { return (store.status(t.id) || t.status) !== "done"; }).length;
  document.getElementById("kTickets").textContent = String(openTickets);
  document.getElementById("kAb").textContent = String(antibodies.length);
  document.getElementById("kAbList").textContent = antibodies.map(function (a) { return a.id; }).sort().join(" · ");
  document.getElementById("alarmCount").textContent = openTickets === 0 ? "Aucun ticket ouvert" : openTickets + (openTickets > 1 ? " tickets ouverts" : " ticket ouvert");

  function showDetail(id) {
    const a = byId.get(id);
    if (!a) return;
    selected = id;
    document.getElementById("dId").textContent = a.id + " · origine " + a.origin + (a.isNew ? " · créé pendant la démo" : "");
    document.getElementById("dBy").textContent = "validé par " + a.validatedBy;
    document.getElementById("dTitle").textContent = a.title;
    document.getElementById("dSignal").textContent = a.signal;
    document.getElementById("dAction").textContent = a.action;
    document.getElementById("dResult").textContent = a.result;
    document.getElementById("dShared").textContent = a.sharedTo;
    Array.prototype.forEach.call(list.children, function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.id === id));
    });
  }

  function renderList() {
    const words = norm(query.value).split(/\s+/).filter(Boolean);
    list.replaceChildren();
    let shown = 0;
    antibodies.forEach(function (a) {
      const text = haystack.get(a.id);
      if (!words.every(function (w) { return text.indexOf(w) !== -1; })) return;
      shown++;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ab-item";
      b.dataset.id = a.id;
      b.setAttribute("aria-pressed", String(a.id === selected));
      const meta = document.createElement("span");
      meta.className = "mono" + (a.isNew ? " new" : "");
      meta.textContent = a.id + " · origine " + a.origin + (a.isNew ? " · nouveau" : "");
      const title = document.createElement("strong");
      title.textContent = a.title;
      b.append(meta, title);
      b.addEventListener("click", function () { showDetail(a.id); });
      list.appendChild(b);
    });
    noResult.hidden = shown !== 0;
  }

  query.addEventListener("input", renderList);
  document.getElementById("reset").addEventListener("click", function () {
    store.reset();
    window.location.reload();
  });

  renderList();
  showDetail(selected);
})();
