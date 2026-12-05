// Maintenance view: kanban (Nouveau -> En cours -> Clôturé) + AI explanation per ticket.
// Complexity: n tickets (n = 3), 3 columns. Each render groups tickets in one pass: O(n).
// AI: POST /api/explain { ticketId }. If the API fails or is not configured,
// the page shows the pre-written text and labels it as such (never as live AI).
(function () {
  "use strict";
  const d = window.SYNESIS_DATA;
  const board = document.getElementById("board");
  const toast = document.getElementById("toast");
  const columns = [["new", "Nouveau"], ["doing", "En cours"], ["done", "Clôturé"]];
  const next = { new: "doing", doing: "done" };
  const store = window.SynesisStore;
  const tickets = d.tickets.map(function (t) { return Object.assign({}, t, { status: store.status(t.id) || t.status }); });
  const explanations = new Map(); // ticketId -> { state, text, source }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function pillFor(t) {
    if (t.status === "done") return el("span", "pill ok", "Résolu");
    return t.severity === "alarm" ? el("span", "pill alarm", "Alarme") : el("span", "pill ab", "Préventif");
  }

  async function explain(t) {
    explanations.set(t.id, { state: "loading" });
    render();
    let result;
    try {
      const controller = new AbortController();
      const timer = setTimeout(function () { controller.abort(); }, 9000);
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: t.id }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      if (!json || typeof json.text !== "string") throw new Error("bad payload");
      result = { state: "ok", text: json.text, source: "IA · " + (json.model || "modèle souverain") };
    } catch (err) {
      const fb = d.fallbackExplanations[t.id];
      result = fb
        ? { state: "ok", text: fb, source: "Réponse préenregistrée (API IA indisponible)" }
        : { state: "error", text: "Explication indisponible.", source: "" };
    }
    explanations.set(t.id, result);
    render();
  }

  function move(t) {
    t.status = next[t.status];
    store.setStatus(t.id, t.status);
    const ab = t.status === "done" ? d.closeAntibodies[t.id] : null;
    if (ab) store.addAntibody(ab);
    toast.textContent = t.status !== "done"
      ? t.id + " pris en charge"
      : ab ? t.id + " clôturé · anticorps " + ab.id + " partagé avec le réseau" : t.id + " clôturé";
    toast.classList.remove("toast");
    void toast.offsetWidth; // restart the CSS animation
    toast.classList.add("toast");
    render();
  }

  function ticketCard(t) {
    const card = el("article", "ticket");
    const top = el("div", "ticket-top");
    top.append(el("span", "mono dim", t.id + " · " + t.site), pillFor(t));
    const facts = el("div", "ticket-facts");
    facts.append(el("span", "", "Cause probable : " + t.cause), el("span", "", "Action : " + t.action));
    card.append(top, el("h3", "", t.title), facts);

    if (t.antibody) {
      const ab = el("span", "pill ab", "Issu de l’anticorps " + t.antibody);
      ab.style.alignSelf = "flex-start";
      card.append(ab);
    }

    const ex = explanations.get(t.id);
    if (ex) {
      const box = el("div", "explain" + (ex.state === "error" ? " error" : ""));
      if (ex.state === "loading") {
        box.append(el("span", "loading", "Analyse en cours"));
      } else {
        box.append(el("span", "", ex.text));
        if (ex.source) box.append(el("span", "source", ex.source));
      }
      card.append(box);
    }

    const actions = el("div", "ticket-actions");
    const exBtn = el("button", "btn-ghost btn-sm", "Expliquer la cause");
    exBtn.type = "button";
    exBtn.disabled = !!ex && ex.state === "loading";
    exBtn.addEventListener("click", function () { explain(t); });
    actions.append(exBtn);
    if (t.status !== "done") {
      const b = el("button", "btn btn-sm", t.status === "new" ? "Prendre en charge" : "Clôturer et créer l’anticorps");
      b.type = "button";
      b.addEventListener("click", function () { move(t); });
      actions.append(b);
    }
    card.append(actions);
    return card;
  }

  function render() {
    const groups = { new: [], doing: [], done: [] };
    tickets.forEach(function (t) { groups[t.status].push(t); });
    board.replaceChildren();
    columns.forEach(function (c) {
      const key = c[0];
      const col = el("section", "column");
      col.setAttribute("aria-label", c[1]);
      const head = el("div", "column-head");
      head.append(el("h2", "", c[1]), el("span", "count", String(groups[key].length)));
      col.append(head);
      if (groups[key].length === 0) col.append(el("p", "empty", "Aucun ticket."));
      groups[key].forEach(function (t) { col.append(ticketCard(t)); });
      board.append(col);
    });
  }

  render();
})();
