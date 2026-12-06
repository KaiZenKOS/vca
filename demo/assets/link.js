// Link to the SYNESIS engine (Cloudflare Worker and Durable Objects, see engine/).
// When the engine answers, all screens of one demo network share one live state:
// the site agents on the server run the detection, human actions go to the server.
// When it does not answer (static host, no network), the page keeps the engine in the browser.
// With the Worker, the pages need a company session: this file also shows the account menu
// (GET /auth/me) and puts a join link without password in the QR code (POST /auth/join).
// Use it on app pages only: a 401 sends the page to /login.
(function () {
  "use strict";
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  if (!store || !ui) return;
  const el = ui.el;
  const KEY = "synesis-net";
  const VALID = /^[a-z0-9]{4,12}$/;

  // Demo network id: the network of the session first (a guest, a Clerk user and a phone of the QR code have
  // their own; the Worker puts it in <body data-net>, the same as GET /auth/me, and refuses any other one),
  // else the link (?net=), else the saved one, else a new one. The network of the session is not saved.
  const fromLink = (function () {
    const value = new URLSearchParams(window.location.search).get("net");
    return value && VALID.test(value) ? value : null;
  })();
  function pickNet() {
    const own = document.body && document.body.dataset.net;
    if (own && VALID.test(own)) return own;
    let net = fromLink;
    if (!net) { try { net = window.localStorage.getItem(KEY); } catch (e) { net = null; } }
    if (!net || !VALID.test(net)) {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      net = Array.prototype.map.call(window.crypto.getRandomValues(new Uint8Array(6)), function (b) { return chars[b % chars.length]; }).join("");
    }
    try { window.localStorage.setItem(KEY, net); } catch (e) { /* memory only */ }
    return net;
  }

  const net = pickNet();
  const link = { net: net, status: { mode: "connecting", rtt: null, colo: "", pending: 0 }, instances: null };
  window.SynesisLink = link;

  let ws = null;
  let everOnline = false;
  // A previous page of this visit found no engine (static host): try once, without retry.
  let failures = 0;
  try { if (window.sessionStorage.getItem("synesis-no-engine")) failures = 1; } catch (e) { /* ignore */ }
  let pingAt = 0;
  let pinger = null;
  let retry = null;
  // Liveness: a ping must get its pong, an action its acknowledgement. If not, the socket is dead,
  // even when the browser still says it is open (for example a phone on a weak network).
  let pongWait = null;
  let ackWait = null;

  // ----- Outbox: a human action stays here until the engine confirms it -----
  // Before (Sunday 07:20 bug): an action made while the socket was down was applied on this screen only,
  // then the next state from the engine erased it (a close on the phone was lost).
  // Now the action stays on screen, waits here, and goes to the engine after the reconnect.
  // Kept per tab (sessionStorage) and per network, so a reload does not lose it.
  const OUTBOX = "synesis-outbox:" + net;
  const tab = Array.prototype.map.call(window.crypto.getRandomValues(new Uint8Array(5)), function (b) { return (b % 36).toString(36); }).join("");
  let seq = 0;
  let outbox = [];
  try { outbox = JSON.parse(window.sessionStorage.getItem(OUTBOX)) || []; } catch (e) { outbox = []; }
  if (!Array.isArray(outbox)) outbox = [];
  link.status.pending = outbox.length;

  function keep() {
    link.status.pending = outbox.length;
    try {
      if (outbox.length) window.sessionStorage.setItem(OUTBOX, JSON.stringify(outbox));
      else window.sessionStorage.removeItem(OUTBOX);
    } catch (e) { /* memory only */ }
    paint();
  }

  // Wait for the acknowledgement of the oldest action. No answer in time: drop the socket and reconnect.
  function waitAck() {
    clearTimeout(ackWait);
    ackWait = null;
    if (!outbox.length || !ws) return;
    const socket = ws;
    ackWait = setTimeout(function () { ackWait = null; if (outbox.length) drop(socket); }, 5000);
  }

  function transmit(item) {
    if (!ws || ws.readyState !== 1) return false;
    try { ws.send(JSON.stringify({ type: "action", id: item.id, action: item.action, args: item.args })); } catch (e) { return false; }
    if (!ackWait) waitAck();
    return true;
  }

  // The store calls this after each human action (store.configure({ send })).
  function send(action, args) {
    const item = { id: tab + "-" + (++seq), action: action, args: args };
    outbox.push(item);
    keep();
    if (!transmit(item)) soon();
  }

  // The engine applied these actions (or refused them for good): forget them.
  function acknowledge(ids) {
    if (!outbox.length || !ids || !ids.length) return;
    const left = outbox.filter(function (item) { return ids.indexOf(item.id) === -1; });
    if (left.length === outbox.length) return;
    outbox = left;
    waitAck();
    keep();
  }

  // A state from the engine does not contain the actions that still wait: apply them again on top,
  // without sending them twice, so the screen does not jump back.
  function replay() {
    if (!outbox.length) return;
    store.configure({ send: null });
    outbox.forEach(function (item) {
      const a = Array.isArray(item.args) ? item.args : [];
      if (item.action === "inject") store.inject(a[0], a[1] === true);
      else if (item.action === "take") store.take(a[0]);
      else if (item.action === "reject") store.reject(a[0]);
      else if (item.action === "close") store.close(a[0], a[1]);
      else if (item.action === "share") store.share(a[0]);
      else if (item.action === "reset") store.reset();
      else if (item.action === "scenario") store.loadScenario(a[0]);
    });
    store.configure({ send: send });
  }

  function ping() {
    if (!ws || ws.readyState !== 1) return;
    pingAt = performance.now();
    try { ws.send("ping"); } catch (e) { return; }
    if (!pongWait) {
      const socket = ws;
      pongWait = setTimeout(function () { pongWait = null; drop(socket); }, 4000);
    }
  }

  function connect() {
    clearTimeout(retry);
    if (ws) return;
    if (!served || !("WebSocket" in window) || !/^https?:$/.test(window.location.protocol)) { setMode("local"); return; }
    let socket;
    try {
      socket = new WebSocket(window.location.protocol.replace("http", "ws") + "//" + window.location.host + "/engine/ws?net=" + net);
    } catch (e) { fail(); return; }
    ws = socket;
    const guard = setTimeout(function () { if (socket.readyState !== 1) drop(socket); }, 5000);
    socket.onopen = function () {
      clearTimeout(guard);
      failures = 0;
      everOnline = true;
      try { window.sessionStorage.removeItem("synesis-no-engine"); } catch (e) { /* ignore */ }
      store.configure({ external: true, send: send });
      setMode("online");
      ping();
      clearInterval(pinger);
      pinger = setInterval(ping, 5000);
    };
    socket.onmessage = function (e) {
      // Any frame proves that the socket is alive.
      clearTimeout(pongWait);
      pongWait = null;
      if (e.data === "pong") { link.status.rtt = Math.round(performance.now() - pingAt); paint(); return; }
      let msg = null;
      try { msg = JSON.parse(e.data); } catch (err) { return; }
      if (!msg || !msg.state) return;
      if (msg.type === "hello") {
        link.status.colo = msg.colo || "";
        link.instances = msg.instances || null;
        // Actions the engine applied before this socket: their acknowledgement was lost with the old one.
        if (Array.isArray(msg.recent)) acknowledge(msg.recent);
        paint();
      }
      if (typeof msg.ack === "string") acknowledge([msg.ack]);
      // Server time, so the live drift on every screen matches the server agents.
      store.configure({ offset: msg.now + (link.status.rtt || 0) / 2 - Date.now() });
      const changed = store.restore(msg.state);
      replay();
      if (changed) window.dispatchEvent(new CustomEvent("synesis:state"));
      // Send again what the engine did not get. The engine skips an action it already applied.
      if (msg.type === "hello") outbox.slice().forEach(transmit);
    };
    socket.onerror = function () { /* onclose follows */ };
    socket.onclose = function () {
      clearTimeout(guard);
      if (ws === socket) lost();
    };
  }

  // Stop a socket that answers nothing, without waiting for its close event (that can take 10 s or more).
  function drop(socket) {
    if (ws !== socket) return;
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    try { socket.close(); } catch (e) { /* already closed */ }
    lost();
  }

  function lost() {
    ws = null;
    clearInterval(pinger);
    clearTimeout(pongWait);
    pongWait = null;
    clearTimeout(ackWait);
    ackWait = null;
    fail();
    checkSession();
  }

  // The link closed (or was refused). If the session ended, go to the login page, not to the local mode.
  function checkSession() {
    whoami().then(function (r) { if (r.status === 401) toLogin(); }, function () { /* no answer: stay on the page */ });
  }

  // No engine: the browser runs the rules again. A static host stops after two tries.
  // A page that was online keeps its outbox: an action made meanwhile goes to the engine after the reconnect.
  function fail() {
    store.configure({ external: false, send: everOnline ? send : null, offset: 0 });
    failures++;
    setMode("local");
    if (!everOnline) { try { window.sessionStorage.setItem("synesis-no-engine", "1"); } catch (e) { /* ignore */ } }
    clearTimeout(retry);
    if (everOnline || failures < 2) retry = setTimeout(connect, Math.min(15000, 1000 * Math.pow(2, failures)));
  }

  // Try again now: an action waits, or the page comes back to the front (a phone that wakes up).
  function soon() {
    if (ws || !everOnline) return;
    clearTimeout(retry);
    retry = setTimeout(connect, 300);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (ws && ws.readyState === 1) ping();
    else soon();
  });

  // ----- Company session (Worker only) -----
  // GET /auth/me: 200 = the user; 401 = no session; 0 = no account service here (static host, file://,
  // network error, 404): the page then works as before, in local mode.
  // The Worker marks the pages it serves with <body data-auth="on">: without the mark, no request
  // (a static host would only answer 404).
  function whoami() {
    // Static host: the browser pass of gate.js (Clerk e-mail or guest) gives the account menu.
    if (document.body.dataset.auth !== "on") {
      const pass = window.SynesisGate && window.SynesisGate.read();
      if (!pass) return Promise.resolve({ status: 0 });
      const guest = pass.kind === "guest";
      return Promise.resolve({ status: 200, user: { name: guest ? "Testeur invité" : pass.name || "Compte e-mail", company: guest ? "Invités" : "Testeurs", role: "manager", provider: "local-" + pass.kind, local: true } });
    }
    if (!/^https?:$/.test(window.location.protocol) || !window.fetch) return Promise.resolve({ status: 0 });
    return fetch("/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (res) {
        if (res.status !== 200) return { status: res.status };
        return res.json().then(function (user) { return { status: 200, user: user }; }, function () { return { status: 0 }; });
      }, function () { return { status: 0 }; });
  }

  // Public pages never go to the login page (see PUBLIC_PAGES in engine/src/index.js).
  function toLogin() {
    if (/^\/(landing|login|pitch|404|join)(\.html)?\/?$/.test(window.location.pathname)) return;
    window.location.replace("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
  }

  // ----- Engine icon in the top bar (round button), and the QR code to join from a phone -----
  // The state is in the icon (a dot that beats when the engine answers); the words are in the
  // tooltip, the accessible name and the popover.
  const topbar = document.querySelector(".topbar");
  let end = topbar && topbar.querySelector(".topbar-end");
  if (topbar && !end) { end = el("div", "topbar-end"); topbar.append(end); }
  // Static host (Vercel, Netlify, no Worker): there is no server engine, so no engine icon and no popover.
  // The rules run in this browser. With the Worker the server marks the page with <body data-auth="on">.
  const served = !!(document.body && document.body.dataset.auth === "on");
  let badge = null;
  let pop = null;
  let account = null; // the round account button, when there is a session
  let accountPop = null;
  let invite = null; // last join link: { url, until } (until = local time, so a wrong clock does not matter)
  let inviting = null;
  let inviteTimer = null;
  const INVITE_MS = 15 * 60 * 1000;

  // A QR code as SVG, or null (no encoder, or the text is too long for it).
  function qrCode(url, label) {
    if (!window.SynesisQR) return null;
    try {
      const qr = window.SynesisQR.path(url);
      const box = qr.size + 8;
      const code = ui.svg("svg", { viewBox: "-4 -4 " + box + " " + box, class: "qr", role: "img", "aria-label": label });
      code.append(ui.svg("rect", { x: -4, y: -4, width: box, height: box, fill: "#fff" }), ui.svg("path", { d: qr.d, fill: "#060507", "shape-rendering": "crispEdges" }));
      return code;
    } catch (e) {
      return null;
    }
  }

  // POST /auth/join {net}: a link that opens this network on a phone without a password, for 15 min.
  function requestInvite() {
    if (inviting) return inviting;
    const controller = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(function () { if (controller) controller.abort(); }, 4000);
    inviting = fetch("/auth/join", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ net: net }),
      signal: controller ? controller.signal : undefined
    }).then(function (res) { return res.ok ? res.json() : null; })
      .then(function (out) {
        if (out && typeof out.url === "string" && out.url.startsWith(window.location.origin + "/join?t=")) {
          invite = { url: out.url, until: Date.now() + INVITE_MS - 5000 };
        }
        return invite;
      })
      .catch(function () { return null; })
      .then(function (value) { clearTimeout(timer); inviting = null; return value; });
    return inviting;
  }

  function freshInvite() { return invite && invite.until - Date.now() > 60000 ? invite : null; }

  // The QR part of the popover: the join link if the server gave one, else the plain link (as before).
  function paintQR(slot) {
    const fresh = freshInvite();
    const code = fresh && qrCode(fresh.url, "QR code : rejoindre ce réseau sur un téléphone, sans mot de passe");
    if (code) {
      slot.replaceChildren(code, el("p", "qr-time", "Valable 15 min"),
        el("p", "small muted", "Scannez : la vue Maintenance s’ouvre sur le même réseau, sans mot de passe. Les écrans se mettent à jour en direct."));
      // Before the link expires, the open popover gets a new one.
      clearTimeout(inviteTimer);
      inviteTimer = setTimeout(function () { if (slot.isConnected) { invite = null; fillQR(slot); } }, Math.max(1000, fresh.until - Date.now() - 60000));
      return;
    }
    const plain = qrCode(window.location.origin + "/maintenance.html?net=" + net, "QR code vers la vue Maintenance de ce réseau");
    slot.replaceChildren(...(plain ? [plain] : []).concat([el("p", "small muted", "Scannez : la vue Maintenance s’ouvre sur le même réseau. Les écrans se mettent à jour en direct.")]));
  }

  function fillQR(slot) {
    if (freshInvite()) { paintQR(slot); return; }
    slot.replaceChildren(el("div", "qr-wait"));
    requestInvite().then(function () { if (slot.isConnected) paintQR(slot); });
  }

  if (end && served) {
    badge = el("button", "engine");
    badge.type = "button";
    badge.setAttribute("aria-haspopup", "dialog");
    badge.setAttribute("aria-expanded", "false");
    // Globe: the engine runs on the edge network
    const icon = ui.svg("svg", { viewBox: "0 0 24 24", class: "engine-icon", "aria-hidden": "true" });
    icon.append(ui.svg("path", { d: "M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M3.5 12h17M12 3.5c2.5 2.4 3.7 5.2 3.7 8.5s-1.2 6.1-3.7 8.5M12 3.5c-2.5 2.4-3.7 5.2-3.7 8.5s1.2 6.1 3.7 8.5" }));
    badge.append(icon, el("span", "engine-dot"));
    end.append(badge);
    badge.addEventListener("click", function () { if (pop) close(); else open(); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (pop) { close(); badge.focus(); }
      if (accountPop) { closeAccount(); account.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (end.contains(e.target)) return;
      if (pop) close();
      if (accountPop) closeAccount();
    });

    function open() {
      closeAccount();
      pop = el("div", "card engine-pop");
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", "Moteur Synesis");
      const online = link.status.mode === "online";
      pop.append(el("p", "engine-state", words().join(" · ")));
      pop.append(el("strong", "", online ? "Rejoindre ce réseau sur un téléphone" : "Moteur local"));
      if (online) {
        const slot = el("div", "qr-slot");
        pop.append(slot, el("p", "engine-code", "Réseau " + net));
        fillQR(slot);
      } else if (everOnline) {
        pop.append(el("p", "small muted", "La connexion au moteur est perdue. Nouvel essai en cours. Vos actions restent à l’écran et partent au retour du moteur."));
      } else {
        pop.append(el("p", "small muted", "Le moteur serveur ne répond pas. Les règles tournent dans ce navigateur."));
      }
      end.append(pop);
      badge.setAttribute("aria-expanded", "true");
    }

    function close() {
      if (pop) pop.remove();
      pop = null;
      clearTimeout(inviteTimer);
      badge.setAttribute("aria-expanded", "false");
    }
  }

  // ----- Account menu: a round button with the initials, after the engine icon -----
  const ROLES = { manager: "Manager", technicien: "Technicien" };

  // "Manager démo" -> "MD"; an e-mail (Clerk user) -> its first two letters.
  function initials(name) {
    const text = name.trim();
    if (text.indexOf("@") > 0) return text.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
    return text.split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase();
  }
  const NOTES = {
    join: "Accès invité par QR code.",
    guest: "Essai sans compte : un réseau de démo privé, pendant 2 h.",
    clerk: "Connecté avec votre e-mail. Votre réseau de démo vous suit sur tous vos appareils.",
    "local-guest": "Essai sans compte, pendant 2 h. Les données restent dans ce navigateur.",
    "local-clerk": "Connecté avec votre e-mail. Les données restent dans ce navigateur."
  };

  function showAccount(user) {
    if (!end || account) return;
    if (typeof user.company !== "string") user.company = "";
    const role = ROLES[user.role];
    account = el("button", "account", initials(user.name));
    account.type = "button";
    account.setAttribute("aria-haspopup", "dialog");
    account.setAttribute("aria-expanded", "false");
    account.setAttribute("aria-label", "Compte : " + user.name + " · " + role);
    account.title = user.name + " · " + role + " · " + user.company;
    end.append(account);
    account.addEventListener("click", function () { if (accountPop) closeAccount(); else openAccount(user); });
  }

  function openAccount(user) {
    if (pop) { pop.remove(); pop = null; clearTimeout(inviteTimer); badge.setAttribute("aria-expanded", "false"); }
    accountPop = el("div", "card engine-pop account-pop");
    accountPop.setAttribute("role", "dialog");
    accountPop.setAttribute("aria-label", "Compte");
    const who = el("div", "account-who");
    const face = el("span", "avatar", initials(user.name));
    face.setAttribute("aria-hidden", "true");
    const text = el("div", "account-text");
    text.append(el("strong", "", user.name), el("span", "small muted", ROLES[user.role] + " · " + user.company));
    who.append(face, text);
    accountPop.append(who);
    if (NOTES[user.provider]) accountPop.append(el("p", "small muted", NOTES[user.provider]));
    if (user.local) {
      // Static host: end the browser pass. A Clerk user also leaves Clerk on the login page (?out=1).
      const quit = el("button", "btn-ghost btn-sm", "Se déconnecter");
      quit.type = "button";
      quit.addEventListener("click", function () {
        window.SynesisGate.clear();
        window.location.replace(user.provider === "local-clerk" ? "login.html?out=1" : "landing.html");
      });
      const box = el("div", "account-out");
      box.append(quit);
      accountPop.append(box);
      end.append(accountPop);
      account.setAttribute("aria-expanded", "true");
      return;
    }
    // A plain form: POST /auth/logout clears the session cookie (same origin only).
    const form = el("form", "account-out");
    form.method = "post";
    form.action = "/auth/logout";
    const out = el("button", "btn-ghost btn-sm", "Se déconnecter");
    out.type = "submit";
    form.append(out);
    accountPop.append(form);
    end.append(accountPop);
    account.setAttribute("aria-expanded", "true");
  }

  function closeAccount() {
    if (accountPop) accountPop.remove();
    accountPop = null;
    if (account) account.setAttribute("aria-expanded", "false");
  }

  function setMode(mode) { link.status.mode = mode; paint(); }

  // "Moteur edge", data center, round trip time, actions that wait for the engine.
  function modeName(mode) {
    if (mode === "online") return "Moteur edge";
    if (mode === "local") return "Moteur local";
    return "Connexion au moteur";
  }

  // "2 actions en attente", "1 action en attente", or "" when nothing waits.
  function pendingText(n) {
    if (!n) return "";
    return n + (n > 1 ? " actions en attente" : " action en attente");
  }

  // Tooltip of the engine badge.
  function tipText(mode, text) {
    if (mode === "online") return text + " · agents serveur sur Cloudflare, réseau " + net;
    if (mode === "local" && everOnline) return "Connexion au moteur perdue, nouvel essai en cours. Vos actions partent au retour du moteur";
    if (mode === "local") return "Moteur local : les règles tournent dans le navigateur";
    return text;
  }

  function words() {
    const s = link.status;
    const name = modeName(s.mode);
    const wait = pendingText(s.pending);
    if (s.mode !== "online") return [name, wait].filter(Boolean);
    return [name].concat([s.colo && s.colo !== "local" ? s.colo : "", s.rtt !== null ? s.rtt + " ms" : "", wait].filter(Boolean));
  }

  function paint() {
    if (!badge) return;
    const s = link.status;
    badge.className = "engine " + s.mode;
    const text = words().join(" · ");
    const label = text + " · détails";
    if (badge.getAttribute("aria-label") !== label) badge.setAttribute("aria-label", label);
    const tip = tipText(s.mode, text);
    if (badge.title !== tip) badge.title = tip;
    const state = pop && pop.querySelector(".engine-state");
    if (state) state.textContent = text;
  }

  paint();
  connect();
  // One call: the account menu, or the login page when there is no session (Worker only).
  whoami().then(function (r) {
    if (r.status === 200 && r.user && typeof r.user.name === "string" && r.user.name.trim() && ROLES[r.user.role]) {
      showAccount(r.user);
      // The session has its own network but this page runs on another one (a page kept from before the
      // sign-in): load the page again once, so it opens the network of the session.
      const own = r.user.net;
      if (typeof own === "string" && VALID.test(own) && own !== net) {
        let again = false;
        try { again = window.sessionStorage.getItem("synesis-net-reload") === own; window.sessionStorage.setItem("synesis-net-reload", own); } catch (e) { again = true; }
        if (!again) window.location.reload();
      }
    } else if (r.status === 401) toLogin();
  }, function () { /* no answer: the page keeps the local mode */ });
})();
