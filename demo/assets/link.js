// Link to the SYNESIS engine (Cloudflare Worker and Durable Objects, see engine/).
// When the engine answers, all screens of one demo network share one live state:
// the site agents on the server run the detection, human actions go to the server.
// When it does not answer (static host, no network), the page keeps the engine in the browser.
(function () {
  "use strict";
  const store = window.SynesisStore;
  const ui = window.SynesisUI;
  if (!store || !ui) return;
  const el = ui.el;
  const KEY = "synesis-net";
  const VALID = /^[a-z0-9]{4,12}$/;

  // Demo network id: from the link (a phone that scanned the QR code), else the saved one, else a new one.
  function pickNet() {
    const fromLink = new URLSearchParams(window.location.search).get("net");
    let net = fromLink && VALID.test(fromLink) ? fromLink : null;
    if (!net) { try { net = window.localStorage.getItem(KEY); } catch (e) { net = null; } }
    if (!net || !VALID.test(net)) {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      net = Array.prototype.map.call(window.crypto.getRandomValues(new Uint8Array(6)), function (b) { return chars[b % chars.length]; }).join("");
    }
    try { window.localStorage.setItem(KEY, net); } catch (e) { /* memory only */ }
    return net;
  }

  const net = pickNet();
  const link = { net: net, status: { mode: "connecting", rtt: null, colo: "" }, instances: null };
  window.SynesisLink = link;

  let ws = null;
  let everOnline = false;
  // A previous page of this visit found no engine (static host): try once, without retry.
  let failures = 0;
  try { if (window.sessionStorage.getItem("synesis-no-engine")) failures = 1; } catch (e) { /* ignore */ }
  let pingAt = 0;
  let pinger = null;

  function send(action, args) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: "action", action: action, args: args }));
  }

  function ping() {
    if (ws && ws.readyState === 1) { pingAt = performance.now(); ws.send("ping"); }
  }

  function connect() {
    if (!("WebSocket" in window) || !/^https?:$/.test(window.location.protocol)) { setMode("local"); return; }
    let socket;
    try {
      socket = new WebSocket((window.location.protocol === "https:" ? "wss://" : "ws://") + window.location.host + "/engine/ws?net=" + net);
    } catch (e) { fail(); return; }
    ws = socket;
    const guard = setTimeout(function () { if (socket.readyState !== 1) socket.close(); }, 5000);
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
      if (e.data === "pong") { link.status.rtt = Math.round(performance.now() - pingAt); paint(); return; }
      let msg = null;
      try { msg = JSON.parse(e.data); } catch (err) { return; }
      if (!msg || !msg.state) return;
      if (msg.type === "hello") { link.status.colo = msg.colo || ""; link.instances = msg.instances || null; paint(); }
      // Server time, so the live drift on every screen matches the server agents.
      store.configure({ offset: msg.now + (link.status.rtt || 0) / 2 - Date.now() });
      if (store.restore(msg.state)) window.dispatchEvent(new CustomEvent("synesis:state"));
    };
    socket.onerror = function () { /* onclose follows */ };
    socket.onclose = function () {
      clearTimeout(guard);
      clearInterval(pinger);
      if (ws === socket) { ws = null; fail(); }
    };
  }

  // No engine: the browser runs the rules again. A static host stops after two tries.
  function fail() {
    store.configure({ external: false, send: null, offset: 0 });
    failures++;
    setMode("local");
    if (!everOnline) { try { window.sessionStorage.setItem("synesis-no-engine", "1"); } catch (e) { /* ignore */ } }
    if (everOnline || failures < 2) setTimeout(connect, Math.min(15000, 1000 * Math.pow(2, failures)));
  }

  // ----- Engine icon in the top bar (round button), and the QR code to join from a phone -----
  // The state is in the icon (a dot that beats when the engine answers); the words are in the
  // tooltip, the accessible name and the popover.
  const topbar = document.querySelector(".topbar");
  let end = topbar && topbar.querySelector(".topbar-end");
  if (topbar && !end) { end = el("div", "topbar-end"); topbar.append(end); }
  let badge = null;
  let pop = null;
  if (end) {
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
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pop) { close(); badge.focus(); } });
    document.addEventListener("click", function (e) { if (pop && !end.contains(e.target)) close(); });

    function open() {
      pop = el("div", "card engine-pop");
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", "Moteur Synesis");
      const online = link.status.mode === "online";
      pop.append(el("p", "engine-state", words().join(" · ")));
      pop.append(el("strong", "", online ? "Rejoindre ce réseau sur un téléphone" : "Moteur local"));
      if (online) {
        const url = window.location.origin + "/maintenance.html?net=" + net;
        if (window.SynesisQR) {
          try {
            const qr = window.SynesisQR.path(url);
            const box = qr.size + 8;
            const code = ui.svg("svg", { viewBox: "-4 -4 " + box + " " + box, class: "qr", role: "img", "aria-label": "QR code vers la vue Maintenance de ce réseau" });
            code.append(ui.svg("rect", { x: -4, y: -4, width: box, height: box, fill: "#fff" }), ui.svg("path", { d: qr.d, fill: "#060507" }));
            pop.append(code);
          } catch (e) { /* the link below still works */ }
        }
        pop.append(
          el("p", "small muted", "Scannez : la vue Maintenance s’ouvre sur le même réseau. Les écrans se mettent à jour en direct."),
          el("p", "engine-code", "Réseau " + net)
        );
      } else {
        pop.append(el("p", "small muted", "Le moteur serveur ne répond pas. Les règles tournent dans ce navigateur."));
      }
      badge.parentNode.append(pop);
      badge.setAttribute("aria-expanded", "true");
    }

    function close() {
      if (pop) pop.remove();
      pop = null;
      badge.setAttribute("aria-expanded", "false");
    }
  }

  function setMode(mode) { link.status.mode = mode; paint(); }

  // "Moteur edge", data center, round trip time.
  function words() {
    const s = link.status;
    const name = s.mode === "online" ? "Moteur edge" : s.mode === "local" ? "Moteur local" : "Connexion au moteur";
    if (s.mode !== "online") return [name];
    return [name].concat([s.colo && s.colo !== "local" ? s.colo : "", s.rtt !== null ? s.rtt + " ms" : ""].filter(Boolean));
  }

  function paint() {
    if (!badge) return;
    const s = link.status;
    badge.className = "engine " + s.mode;
    const text = words().join(" · ");
    const label = text + " · détails";
    if (badge.getAttribute("aria-label") !== label) badge.setAttribute("aria-label", label);
    const tip = s.mode === "online" ? text + " · agents serveur sur Cloudflare, réseau " + net
      : s.mode === "local" ? "Moteur local : les règles tournent dans le navigateur" : text;
    if (badge.title !== tip) badge.title = tip;
    const state = pop && pop.querySelector(".engine-state");
    if (state) state.textContent = text;
  }

  paint();
  connect();
})();
