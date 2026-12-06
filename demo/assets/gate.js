// SYNESIS - minimal access gate for a static host (Vercel, Netlify, python http.server).
// With the Worker (engine/), the server checks the session before it sends a page, and it marks the page
// with <body data-auth="on">: then this file does nothing.
// On a static host there is no server check. This file is a browser gate only: it hides the app until the
// visitor signs in (Clerk e-mail code) or chooses « Tester sans compte », then keeps a pass in localStorage.
// Limit: anyone can open the files with the developer tools. The data is synthetic. It stops a casual
// visit, nothing more. Never put a secret behind it.
// Load it first, in <head>. With the attribute data-protect the page is protected; without it, the file only
// gives window.SynesisGate (login and landing pages).
(function () {
  "use strict";
  const KEY = "synesis-pass";
  const script = document.currentScript;
  const protect = !!script && script.dataset.protect !== undefined;

  function read() {
    try {
      const p = JSON.parse(window.localStorage.getItem(KEY));
      if (p && typeof p.exp === "number" && p.exp > Date.now() && (p.kind === "guest" || p.kind === "clerk")) return p;
    } catch (e) { /* no storage, or a bad value */ }
    return null;
  }
  // kind: "guest" (2 h) or "clerk" (12 h). name: shown in the account menu.
  function grant(kind, name, hours) {
    const p = { kind: kind, name: String(name || "").slice(0, 120), exp: Date.now() + hours * 3600 * 1000 };
    try { window.localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: the pass lives for this page only */ }
    return p;
  }
  function clear() { try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  window.SynesisGate = { read: read, grant: grant, clear: clear };

  // An offline copy (file://) has no login page that works: no gate.
  if (!protect || window.location.protocol === "file:") return;
  const root = document.documentElement;
  root.style.visibility = "hidden"; // no flash of the app before the check
  document.addEventListener("DOMContentLoaded", function () {
    if (document.body.dataset.auth === "on" || read()) { root.style.visibility = ""; return; }
    const path = window.location.pathname;
    const folder = path.slice(0, path.lastIndexOf("/") + 1); // path without its last part
    const home = /\/(index(\.html)?)?$/.test(path);
    // The home page sends to the public landing page; another page to the login page, then back.
    window.location.replace(folder + (home ? "landing.html" : "login.html?next=" + encodeURIComponent(path + window.location.search + window.location.hash)));
  });
})();
