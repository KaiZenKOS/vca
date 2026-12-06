// SYNESIS - guided tour (own code, no library). It follows the real story of the app:
// drift on site A → alarm → ticket → take → close → antibody → share → site B protected.
// Each step waits for the real action (it reads the shared state), so the tour never fakes a step.
// « Suivant » is on every step: it does the real action of the step (it presses the lit control).
// It stays greyed while the step waits for the engine (the alarm, the ticket of site B).
// Start: open a page with ?tour=1, or call SynesisTour.start(). The step stays in localStorage,
// so the tour goes on across the Réseau and Maintenance pages. "Passer la visite" ends it.
(function () {
  "use strict";
  const S = window.SynesisStore;
  if (!S) return;
  const KEY = "synesis-tour";
  // The page the tour runs on, found by an element that only this page has.
  function currentPage() {
    if (document.getElementById("queue")) return "maintenance";
    if (document.getElementById("extra")) return "reseau";
    if (document.getElementById("kAvoided")) return "manager";
    return "";
  }
  const here = currentPage();
  if (!here) return;

  function reduced() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function write(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* private mode: the tour lives in memory */ } }
  function visible(e) { return !!(e && e.getClientRects().length); }
  function q(sel) { const e = document.querySelector(sel); return visible(e) ? e : null; }
  function control(text) {
    return Array.prototype.slice.call(document.querySelectorAll("a, button")).find(function (b) {
      return visible(b) && !b.closest(".tour-card") && b.textContent.trim().startsWith(text);
    }) || null;
  }
  function status(asset) { const t = S.ticket(asset); return t ? t.status : null; }
  function ticketId() { const t = S.ticket("P-104"); return t ? t.id : "MT-0231"; }
  function shared() { const ab = S.antibodies().find(function (a) { return a.id === "AB-017"; }); return !!(ab && ab.shared); }
  function started() { return S.isDrifting("P-104") || !!S.ticket("P-104"); }
  function clean() { return !started() && !S.ticket("P-220") && !shared(); }
  function rejected() { const t = S.ticket("P-104"); return !!(t && t.rejected); }

  // page: where the step happens ("any" = both pages). target: the element to light up.
  // done: the real state that ends the step. Steps without done wait for a button in the card.
  const steps = [
    { id: "welcome", page: "any", title: "Bienvenue",
      text: function () { return clean() ? "En 2 minutes, suivez un incident sur une usine, puis la leçon qui protège les autres sites. À chaque étape, cliquez sur l’élément éclairé ou sur « Suivant »." :"Une histoire est déjà en cours. Repartez de zéro pour suivre la visite depuis le début."; },
      primary: function () { return clean() ? ["Commencer", begin] : ["Repartir de zéro", begin]; } },
    { id: "start", page: "reseau", target: function () { return control("Rejouer un incident"); },
      title: "Une dérive commence", text: "Cliquez pour lancer une dérive de vibration sur une pompe du site A. Le scénario est tiré au hasard.",
      done: started },
    { id: "watch", page: "reseau", target: function () { return q(".sites .site"); },
      title: "L’agent de veille lit les mesures", text: function () { return S.ticket("P-104") ? "Alarme : l’agent du site A a vu la dérive. Cliquez sur « Suivant »." : "Une mesure arrive toutes les 0,5 s. L’agent du site A applique ses règles à chaque mesure. Attendez l’alarme."; },
      done: function () { return !!S.ticket("P-104"); } },
    { id: "ticket", page: "reseau", target: function () { return control("Ouvrir le ticket"); },
      title: "Alarme : un ticket part au technicien", text: function () { return "Synesis a créé le ticket " + ticketId() + " avec la cause probable. Ouvrez-le, comme le technicien."; },
      done: function () { return here === "maintenance" || status("P-104") === "doing" || status("P-104") === "done"; } },
    { id: "take", page: "maintenance", target: function () { return control("Prendre en charge"); },
      title: "Le technicien prend le ticket", text: "La cause probable et l’action sont déjà proposées. Les preuves sont dans le ticket : capteurs, automate, corrélations. Prenez le ticket en charge.",
      enter: openTicket,
      done: function () { return status("P-104") === "doing" || status("P-104") === "done"; } },
    { id: "close", page: "maintenance", target: function () { return q("form.closure"); },
      title: "Réparer, mesurer, clôturer", text: function () { return rejected() ? "Vous avez rejeté la proposition : aucun anticorps ne part. Synesis ne partage pas une règle qu’un humain n’a pas validée." : "Après la réparation, le technicien saisit la vibration mesurée. La clôture crée l’anticorps : une règle lisible, validée par un humain."; },
      primary: function () { return rejected() ? ["Repartir de zéro", function () { S.reset(); go(1); }] : null; },
      enter: openTicket,
      done: function () { return status("P-104") === "done" && !rejected(); } },
    { id: "share", page: "any", target: function () { return control("Partager l’anticorps") || control("Partager avec les sites B et C"); },
      title: "Partager la leçon", text: "Seule la règle part vers les sites B et C. Les mesures brutes restent sur le site A.",
      done: shared },
    { id: "back", page: "maintenance", target: function () { return control("Voir le réseau"); },
      title: "Retour au réseau", text: "Regardez ce que fait le site B avec cette règle.",
      done: function () { return here === "reseau"; } },
    { id: "rule", page: "reseau", target: function () { return q(".exchange .rule"); },
      title: "L’anticorps", text: "Si, alors, action, résultat mesuré : chaque site peut lire la règle avant de l’appliquer. Personne ne peut lire les poids d’un modèle.",
      side: "left",
      primary: function () { return ["Suivant", next]; } },
    { id: "protected", page: "reseau", target: function () { return q(".exchange .site-b"); },
      title: "Le site B est protégé", text: function () { return S.ticket("P-220") ? "Le site B a vu la même dérive avant la panne. Un ticket préventif est ouvert, sous le seuil d’alarme." : "Le site B applique la règle à chaque nouvelle mesure. Attendez quelques secondes."; },
      primary: function () { return S.ticket("P-220") ? ["Suivant", next] : null; } },
    { id: "end", page: "any", title: "Une usine apprend. Toutes sont immunisées.",
      text: "Vous avez vu la boucle complète. La vue Manager montre les sites, les anticorps et les pertes.",
      primary: function () { return ["Voir la vue Manager", function () { stop(); window.location.href = "manager.html"; }]; },
      last: true }
  ];

  let state = null;      // { i: step index, acted: the user clicked « Suivant » or the lit element in this step }
  let hole = null, card = null, live = null;
  let shownKey = "", scrolledFor = -1, entered = -1, frame = 0, glideAt = 0;
  // Where the light and the card are now (they glide towards their goal at each frame).
  const holeAt = { x: 0, y: 0, w: 0, h: 0, shown: false };
  const cardAt = { x: 0, y: 0, shown: false };

  function openTicket() {
    if (here !== "maintenance") return;
    const id = ticketId();
    if (window.location.hash !== "#" + id) window.location.hash = id;
  }

  // Start the story clean, with a random scenario (scenarios.js): each tester sees another variant.
  function begin() {
    if (!clean()) S.reset();
    if (S.randomScenario) S.randomScenario();
    next();
  }

  function go(i) { state = { i: Math.max(0, Math.min(steps.length - 1, i)), acted: false }; write(state); shownKey = ""; }
  function next() { go(state.i + 1); }
  // The user acted in this step. Kept in localStorage: the action can open another page.
  function act() { if (state && !state.acted) { state.acted = true; write(state); } }

  // The control that « Suivant » presses: the lit button or link, or the submit button of the lit form.
  function pressable(target) {
    if (!target) return null;
    const b = target.matches("a, button") ? target : target.querySelector("button[type=submit]");
    return b && !b.disabled && visible(b) ? b : null;
  }
  // Found again at click time: the page may have drawn the control again since the card was drawn.
  function press() {
    if (!state) return;
    const step = steps[state.i];
    const b = pressable(step.target ? step.target() : null);
    if (b) { act(); b.click(); }
  }

  function start() { go(0); mount(); }
  function stop() {
    state = null;
    write(null);
    cancelAnimationFrame(frame);
    [hole, card, live].forEach(function (e) { if (e) e.remove(); });
    hole = card = live = null;
    shownKey = ""; glideAt = 0; holeAt.shown = false; cardAt.shown = false;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function mount() {
    if (!hole) { hole = el("div", "tour-hole"); hole.setAttribute("aria-hidden", "true"); document.body.append(hole); }
    if (!card) {
      card = el("section", "tour-card");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-modal", "false");
      card.setAttribute("aria-labelledby", "tour-title");
      document.body.append(card);
    }
    if (!live) { live = el("p", "sr-only"); live.setAttribute("aria-live", "polite"); document.body.append(live); }
    cancelAnimationFrame(frame);
    loop();
  }

  function value(x) { return typeof x === "function" ? x() : x; }

  function pageName(p) { return p === "maintenance" ? "Maintenance" : "Réseau"; }
  function pageUrl(p) { return p === "maintenance" ? "maintenance.html#" + ticketId() : "index.html"; }

  // Draw the card. Rebuilt only when its content changes.
  function dotState(k, i) {
    if (k < i) return "done";
    return k === i ? "on" : "";
  }

  function paint(step, away, target) {
    const text = away ? "La suite se passe sur la vue " + pageName(step.page) + "." : value(step.text);
    let primary = away ? ["Aller à la vue " + pageName(step.page), function () { window.location.href = pageUrl(step.page); }] : step.primary && step.primary();
    // A step without a button of its own: when its state is reached without a click of the user (the engine,
    // another screen), « Suivant » goes on; else « Suivant » does its action, or stays greyed while the engine works.
    const finished = !away && !!step.done && step.done();
    if (!primary && finished) primary = ["Suivant", next];
    else if (!primary && pressable(target)) primary = ["Suivant", press];
    const key = step.id + "|" + text + "|" + (primary ? primary[0] : "") + "|" + away + "|" + finished;
    if (key === shownKey) return;
    const fresh = shownKey.split("|")[0] !== step.id;
    shownKey = key;
    const dots = el("div", "tour-dots");
    dots.setAttribute("aria-hidden", "true");
    for (let k = 1; k < steps.length - 1; k++) dots.append(el("i", dotState(k, state.i)));
    const head = el("div", "tour-head");
    if (state.i > 0 && !step.last) head.append(dots);
    else head.append(el("span", "tour-kicker", step.last ? "Fin de la visite" : "Visite guidée"));
    const title = el("h2", "", step.title);
    title.id = "tour-title";
    const actions = el("div", "tour-actions");
    const b = el("button", "btn btn-sm", primary ? primary[0] : "Suivant");
    b.type = "button";
    if (primary) b.addEventListener("click", primary[1]); else b.disabled = true;
    actions.append(b);
    const skip = el("button", "link-btn", step.last ? "Fermer" : "Passer la visite");
    skip.type = "button";
    skip.addEventListener("click", stop);
    actions.append(skip);
    card.replaceChildren(head, title, el("p", "", text), actions);
    if (fresh) {
      live.textContent = step.title + ". " + text;
      if (!reduced()) { card.classList.remove("enter"); card.getBoundingClientRect(); card.classList.add("enter"); } // the reflow starts the CSS animation again
    }
  }

  // One step of the glide: close the gap by the fraction k, stop when it is under half a pixel.
  function glide(from, to, k) { return Math.abs(to - from) < 0.5 ? to : from + (to - from) * k; }

  // Place the light and the card next to the target. Small screens: the card is a sheet at the bottom.
  // place() runs at each frame. The light and the card glide towards their goal in JS (time constant
  // GLIDE_MS): they follow a scroll at once and still slide from one step to the next.
  // A CSS transition on left/top started again at each frame, so they dragged behind the target.
  const GLIDE_MS = 60;
  function place(target, side) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const sheet = vw <= 640;
    card.classList.toggle("sheet", sheet);
    const now = performance.now();
    const k = reduced() ? 1 : 1 - Math.exp(-Math.min(64, now - (glideAt || now)) / GLIDE_MS);
    glideAt = now;
    let goal = null; // where the card goes
    if (target) {
      const r = target.getBoundingClientRect();
      const pad = 8;
      // Page coordinates: a scroll does not move the goal, so the light stays on its element while the page scrolls.
      const sx = window.scrollX, sy = window.scrollY;
      const to = { x: r.left - pad + sx, y: r.top - pad + sy, w: r.width + pad * 2, h: r.height + pad * 2 };
      // After a step without a target the light appears in place: it does not fly from the centre.
      const snap = !holeAt.shown || k === 1;
      ["x", "y", "w", "h"].forEach(function (p) { holeAt[p] = snap ? to[p] : glide(holeAt[p], to[p], k); });
      holeAt.shown = true;
      hole.style.left = Math.round(holeAt.x - sx) + "px"; hole.style.top = Math.round(holeAt.y - sy) + "px";
      hole.style.width = Math.round(holeAt.w) + "px"; hole.style.height = Math.round(holeAt.h) + "px";
      hole.classList.add("on");
      hole.classList.remove("dim");
      if (!sheet && side === "left") {
        // Tall target in the middle: the card goes on its left side, its title stays visible.
        goal = { x: Math.max(16, r.left - card.offsetWidth - 16), y: Math.max(72, Math.min(vh - card.offsetHeight - 24, r.top + 24)) };
      } else if (!sheet) {
        const w = card.offsetWidth, h = card.offsetHeight, gap = 16;
        let top = r.bottom + gap;
        if (top + h > vh - 16) top = r.top - gap - h;             // below first (it may cover the dock), else above
        if (top < 72) top = Math.min(vh - h - 24, Math.max(72, r.top + 24)); // no room: inside the view
        let left = r.left + r.width / 2 - w / 2;
        if (r.width > w * 1.6) left = r.left;                      // wide target: align left
        goal = { x: Math.max(16, Math.min(vw - w - 16, left)), y: top };
      }
    } else {
      holeAt.shown = false;
      hole.classList.remove("on");
      hole.classList.toggle("dim", true);
      if (!sheet) goal = { x: (vw - card.offsetWidth) / 2, y: (vh - card.offsetHeight) / 2 };
    }
    if (!goal) { card.style.left = ""; card.style.top = ""; cardAt.shown = false; return; }
    const snapCard = !cardAt.shown || k === 1;
    cardAt.x = snapCard ? goal.x : glide(cardAt.x, goal.x, k);
    cardAt.y = snapCard ? goal.y : glide(cardAt.y, goal.y, k);
    cardAt.shown = true;
    card.style.left = Math.round(cardAt.x) + "px";
    card.style.top = Math.round(cardAt.y) + "px";
  }

  function loop() {
    frame = requestAnimationFrame(loop);
    if (!state) return;
    // A reset elsewhere (Manager, "Recommencer", another screen) brings the story back to its start.
    if (state.i >= 2 && state.i < steps.length - 1 && clean()) go(1);
    // Go on only after the user's own action (« Suivant » or a click on the lit element), one step at a time.
    // A step that the engine ends by itself (the alarm) waits: its « Suivant » becomes active.
    const now = steps[state.i];
    if (state.acted && now.done && now.done() && state.i < steps.length - 1) next();
    const step = steps[state.i];
    const away = step.page !== "any" && step.page !== here;
    if (!away && entered !== state.i) { entered = state.i; if (step.enter) step.enter(); }
    const target = !away && step.target ? step.target() : null;
    if (target && scrolledFor !== state.i) {
      scrolledFor = state.i;
      const r = target.getBoundingClientRect();
      if (r.top < 72 || r.bottom > window.innerHeight - 120) target.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    }
    paint(step, away, target);
    place(target, step.side);
  }

  window.SynesisTour = { start: start, stop: stop };

  // Another tab moved the tour (or ended it).
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    const v = read();
    if (!v) {
      if (state) stop();
      return;
    }
    state = v; shownKey = ""; mount();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && state && !document.querySelector(".engine-pop:not([hidden])")) stop(); });
  // A click (or a form sent) on the lit element is the user's own action. Capture phase: it runs before
  // the page draws the control again or opens another page.
  function onTarget(e) {
    if (!state || (card && card.contains(e.target))) return;
    const step = steps[state.i];
    const target = step.target ? step.target() : null;
    const control = e.type === "submit" ? e.target : e.target.closest("a, button");
    if (target && control && target.contains(control)) act();
  }
  document.addEventListener("click", onTarget, true);
  document.addEventListener("submit", onTarget, true);

  const params = new URLSearchParams(window.location.search);
  if (params.get("tour") === "1") {
    params.delete("tour");
    const rest = params.toString();
    history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : "") + window.location.hash);
    start();
  } else {
    const saved = read();
    if (saved && typeof saved.i === "number" && steps[saved.i]) { state = saved; mount(); }
  }
})();
