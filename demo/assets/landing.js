// SYNESIS - public landing page (landing.html). The whole system on one page, with motion.
// Plain browser JavaScript, no library: canvas, SVG and CSS only. Strict CSP: this file comes from 'self'.
// Motion rules:
// - One requestAnimationFrame loop for all parts. A part runs only when it is on screen and the tab is visible.
// - "prefers-reduced-motion": each part draws its final state once. Nothing moves, no parallax.
// - The pause button stops the motion too (WCAG 2.2.2). The choice stays in localStorage.
// Facts: the animations are schemas, they show no real measure. The only number is the 11 % (Siemens, 2024).
window.SynesisLanding = (function () {
  "use strict";
  const doc = document;
  const root = doc.documentElement;
  root.classList.add("js");

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const PAUSE_KEY = "synesis-landing-pause";
  let paused = false;
  try { paused = window.localStorage.getItem(PAUSE_KEY) === "1"; } catch (e) { /* memory only */ }

  function reduced() { return still.matches; }
  function moving() { return !still.matches && !paused; }

  // ----- Math -----
  function clamp(v, lo, hi) { lo = lo === undefined ? 0 : lo; hi = hi === undefined ? 1 : hi; return Math.min(hi, Math.max(lo, v)); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  // Goes a little past 1, then ends at 1 (a small bounce).
  function easeOutBack(t) { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  // 0 before a, 1 after b, smooth between.
  function smooth(a, b, x) { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  // The point at u (0 to 1) between two screen points a and b.
  function lerpPoint(a, b, u) { return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, k: a.k + (b.k - a.k) * u }; }

  // ----- DOM helpers -----
  const SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, cls, text) {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svg(tag, attrs) {
    const e = doc.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }
  function setCls(node, cls, on) { if (node.classList.contains(cls) !== !!on) node.classList.toggle(cls, !!on); }

  // Own icons, 24 x 24, one stroke. The agent icons are the same as in agents.js (the agent dock).
  function circle(x, y, r) {
    return "M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0";
  }
  const ICONS = {
    hub: circle(12, 12, 3) + circle(12, 3.5, 1.8) + circle(4.5, 17, 1.8) + circle(19.5, 17, 1.8) + "M12 9V5.3M9.5 13.7 6 16M14.5 13.7 18 16",
    watch: "M2.5 12.5h4l2-5.5 3.5 11 2.5-8 1.8 4.5H21.5",
    diag: circle(10.5, 10.5, 6.5) + "M15.2 15.2 21 21M7 12.5l2-2.2 2 1.4 2.6-3.4",
    human: circle(12, 7.5, 3.5) + "M4.5 20.5c.9-4 3.8-6.2 7.5-6.2s6.6 2.2 7.5 6.2",
    ab: "M11 21v-6.6L6.6 10M13 21v-6.6l4.4-4.4" + circle(5.4, 8.8, 1.7) + circle(18.6, 8.8, 1.7),
    spread: circle(12, 12, 1.6) + "M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8",
    // A plant: saw-tooth roof and a chimney
    factory: "M3 20.5h18M4.5 20.5V11l4.5 3v-3l4.5 3v-3l4.5 3V4.5h2.5v16M8 17.5h1.5M12.5 17.5h1.5",
    // A sensor: one transmitter and its waves
    sensor: circle(12, 14.5, 2.6) + "M8 10.4a5.6 5.6 0 0 1 8 0M5.2 7.6a9.6 9.6 0 0 1 13.6 0M12 17.1v3.4",
    // A PLC rack: three modules
    plc: "M4 5.5h16v13H4zM9.3 5.5v13M14.7 5.5v13M6.2 8.5h1M11.5 8.5h1M16.8 8.5h1M6.2 15.5h1",
    check: "M5 12.5l4.5 4.5L19 7.5"
  };
  function icon(name) {
    const s = svg("svg", { viewBox: "0 0 24 24", class: "ico", "aria-hidden": "true", focusable: "false" });
    s.append(svg("path", { d: ICONS[name] }));
    return s;
  }
  function orb(name, cls) {
    const o = el("span", "orb" + (cls ? " " + cls : ""));
    o.append(icon(name));
    return o;
  }
  // An agent, a machine or a site: a round icon, a name, a short state.
  function node(iconName, label, cls) {
    const box = el("div", "node" + (cls ? " " + cls : ""));
    const o = orb(iconName);
    const state = el("span", "node-state");
    box.append(o, el("span", "node-label", label), state);
    return { root: box, orb: o, state: state };
  }

  // ----- One animation loop -----
  // A part: { draw(clock, dt), rest(), resize() }. "clock" counts seconds while the part runs.
  const parts = [];
  let raf = 0;
  let last = 0;
  function part(p) {
    p.visible = false;
    p.clock = 0;
    p.still = false;
    parts.push(p);
    return p;
  }
  function wanted() { return moving() && !doc.hidden && parts.some(function (p) { return p.visible; }); }
  function kick() { if (!raf && wanted()) { last = 0; raf = window.requestAnimationFrame(frame); } }
  let drawn = 0;
  function frame(now) {
    raf = 0;
    if (!wanted()) return;
    // At most about 60 drawings per second: a 120 or 144 Hz screen does not need twice the work.
    if (last && now - last < 12) { raf = window.requestAnimationFrame(frame); return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    drawn++;
    parts.forEach(function (p) {
      if (!p.visible) return;
      p.clock += dt;
      p.still = false;
      p.draw(p.clock, dt);
    });
    raf = window.requestAnimationFrame(frame);
  }
  // A part runs only while its node is on screen (with a small margin).
  function watch(p, target) {
    if (!("IntersectionObserver" in window)) { p.visible = true; kick(); return; }
    new IntersectionObserver(function (entries) {
      p.visible = entries[entries.length - 1].isIntersecting;
      if (p.visible) kick();
    }, { rootMargin: "64px 0px" }).observe(target);
  }
  // Draw a part once, without motion: the final state (reduced motion, pause before the first frame)
  // or the frozen frame (pause after some motion).
  function settle(p) {
    if (reduced() || p.still || p.clock === 0) { p.still = true; p.rest(); }
    else p.draw(p.clock, 0);
  }
  doc.addEventListener("visibilitychange", kick);

  // Canvas size in CSS pixels, sharp on dense screens (devicePixelRatio, at most 2).
  function fit(canvas, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(w));
    const H = Math.max(1, Math.round(h));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    return { W: W, H: H, dpr: dpr };
  }

  // A soft round light, drawn once and reused (cheaper than shadowBlur on every frame).
  function glowSprite(rgb, alpha) {
    const c = doc.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
    grad.addColorStop(0.35, "rgba(" + rgb + "," + alpha * 0.45 + ")");
    grad.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  }
  // An icon drawn on a small canvas in one color, for the hero network.
  function iconSprite(name, color) {
    const c = doc.createElement("canvas");
    c.width = c.height = 72;
    const g = c.getContext("2d");
    g.scale(3, 3);
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.stroke(new Path2D(ICONS[name]));
    return c;
  }

  // ===== Buttons: test the demo without an account, sign in, or open the app =====
  // « Tester la démo » is a form: POST /auth/guest. The Worker makes a private guest network (2 h)
  // and opens the app. « Se connecter » goes to /login.
  // Who serves this page? GET /auth/me tells it:
  // - 200 (JSON): a session exists. « Ouvrir SYNESIS » (-> /) replaces the form, « Se connecter » is hidden.
  // - 404, a network error, or no JSON: a static host without the Worker (python server, Vercel backup).
  //   The form then opens /index.html?tour=1: the browser runs the demo alone (local mode) and the
  //   guided tour (tour.js) starts. A valid ?net= of this page goes with it.
  // - any other answer (401, 503...): the Worker is here, the form posts to it. The hidden field "next"
  //   of the form (/?tour=1) says where the Worker sends the new guest: the Réseau page with the tour.
  //   The guest network is in the session, so no ?net= there.
  function appUrl() {
    const net = new URLSearchParams(window.location.search).get("net");
    return "/index.html?" + (net && /^[a-z0-9]{4,12}$/.test(net) ? "net=" + net + "&" : "") + "tour=1";
  }
  const APP = appUrl();
  let host = ""; // "", then "worker", "static" or "user"
  let hostKnown = null;

  function whoServes() {
    if (!/^https?:$/.test(window.location.protocol) || !window.fetch) return Promise.resolve({ host: "static" });
    // The Worker shows this page at "/" only to people without a session, and marks it (<body data-auth>).
    if (doc.body.dataset.auth && window.location.pathname === "/") return Promise.resolve({ host: "worker" });
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
    return window.fetch("/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (res.status === 404) return { host: "static" };
        if (res.status !== 200) return { host: "worker" };
        return res.json().then(function (me) {
          return me && typeof me === "object" ? { host: "user", me: me } : { host: "static" };
        }, function () { return { host: "static" }; }); // an HTML page: a static host
      }, function () { return { host: "static" }; })
      .then(function (answer) { clearTimeout(timer); return answer; });
  }

  // A text of the session: trimmed, 80 characters at most, "" when it is not a string.
  function shortText(v) { return typeof v === "string" ? v.trim().slice(0, 80) : ""; }

  function signedIn(me) {
    const who = [shortText(me.name), shortText(me.company)].filter(Boolean).join(" · ");
    doc.querySelectorAll("[data-guest], [data-login], [data-guest-note]").forEach(function (n) { n.hidden = true; });
    doc.querySelectorAll("[data-open]").forEach(function (a) {
      a.hidden = false;
      if (who) a.title = "Connecté : " + who;
    });
  }

  // The button shows that something happens, and a second click does nothing.
  function busy(form, on) {
    const button = form.querySelector("button");
    if (!button) return;
    if (on) {
      button.dataset.label = button.dataset.label || button.textContent;
      button.textContent = "Ouverture…";
      button.setAttribute("aria-busy", "true");
      form.classList.add("busy");
    } else {
      if (button.dataset.label) button.textContent = button.dataset.label;
      button.removeAttribute("aria-busy");
      form.classList.remove("busy");
    }
  }

  // Static host: gate.js keeps a guest pass in the browser (2 h), then the app opens with the tour.
  function openApp(user) {
    if (!user && window.SynesisGate) window.SynesisGate.grant("guest", "Testeur invité", 2);
    window.location.assign(user ? "/" : APP);
  }

  function buttons() {
    const forms = Array.prototype.slice.call(doc.querySelectorAll("form[data-guest]"));
    hostKnown = whoServes().then(function (answer) {
      host = answer.host;
      if (host === "user") signedIn(answer.me);
      // Static host without clean URLs (python http.server): "/login" does not exist, "login.html" does.
      if (host === "static") doc.querySelectorAll("a[data-login]").forEach(function (a) { a.setAttribute("href", "login.html"); });
      return host;
    });
    forms.forEach(function (form) {
      form.addEventListener("submit", function (e) {
        if (form.classList.contains("busy")) { e.preventDefault(); return; }
        busy(form, true);
        if (host === "worker") return; // the browser posts the form to the Worker
        e.preventDefault();
        if (host) { openApp(host === "user"); return; }
        // No answer yet (slow network): wait for it, at most 4 s.
        hostKnown.then(function (h) {
          if (h === "worker") HTMLFormElement.prototype.submit.call(form);
          else openApp(h === "user");
        });
      });
    });
    // Back to this page from the history: the buttons work again.
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) forms.forEach(function (form) { busy(form, false); });
    });
  }

  // ===== Top bar: background after the first scroll, current section, phone menu, reading progress =====
  const bar = doc.getElementById("bar");
  const menu = bar.querySelector(".bar-menu");
  // Links to the sections of this page only (the menu also has « Se connecter »).
  const navLinks = Array.prototype.slice.call(bar.querySelectorAll('.bar-nav a[href^="#"]'));
  const navTargets = navLinks.map(function (a) { return doc.getElementById(a.getAttribute("href").slice(1)); });
  const scrollTimeline = window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()");

  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Fermer le menu des sections" : "Menu des sections");
    bar.classList.toggle("open", open);
  }
  menu.addEventListener("click", function () { setMenu(menu.getAttribute("aria-expanded") !== "true"); });
  bar.querySelector(".bar-nav").addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && bar.classList.contains("open")) { setMenu(false); menu.focus(); }
  });
  doc.addEventListener("click", function (e) { if (bar.classList.contains("open") && !bar.contains(e.target)) setMenu(false); });
  window.matchMedia("(min-width: 901px)").addEventListener("change", function () { setMenu(false); });

  function barFrame() {
    const y = window.scrollY;
    setCls(bar, "scrolled", y > 8);
    // The section that crosses the line at 40 % of the screen is the current one.
    const line = window.innerHeight * 0.4;
    navTargets.forEach(function (t, i) {
      const r = t ? t.getBoundingClientRect() : null;
      const on = !!r && r.top <= line && r.bottom > line;
      if (on !== navLinks[i].hasAttribute("aria-current")) {
        if (on) navLinks[i].setAttribute("aria-current", "location");
        else navLinks[i].removeAttribute("aria-current");
      }
    });
    // Reading progress: CSS scroll timeline when the browser has it, else this fallback.
    if (!scrollTimeline || reduced()) {
      const max = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
      bar.style.setProperty("--read", clamp(y / max).toFixed(4));
    }
  }

  // ===== Reveal on scroll (IntersectionObserver, one time) =====
  function reveals() {
    const items = Array.prototype.slice.call(doc.querySelectorAll("[data-reveal]"));
    if (!moving() || !("IntersectionObserver" in window)) {
      items.forEach(function (n) { n.classList.add("in"); });
      return;
    }
    // Already on screen: shown at once, so nothing blinks at load.
    const vh = window.innerHeight;
    items.forEach(function (n) {
      const r = n.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) n.classList.add("in");
    });
    root.classList.add("reveal-on");
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    items.forEach(function (n) { if (!n.classList.contains("in")) io.observe(n); });
  }

  // ===== Hero: a network of plants. One fails, the antibody travels, the others become protected. =====
  // The color of a plant: red when the alarm is stronger, violet when the antibody protects, else neutral.
  function plantColor(alarm, ab, red, violet, neutral) {
    if (alarm > ab) return red;
    return ab > 0.05 ? violet : neutral;
  }

  function heroNetwork() {
    const host = doc.querySelector(".hero");
    const canvas = host && host.querySelector(".hero-canvas");
    if (!canvas || !canvas.getContext) return null;
    const ctx = canvas.getContext("2d");
    const text = host.querySelector(".hero-text");
    const foot = host.querySelector(".hero-foot");
    const caption = host.querySelector(".hero-caption");
    const capText = caption && caption.querySelector(".cap-text");

    // Plants on a ground plane: x to the right, z toward the viewer. Hand placed, then linked.
    const PLANTS = [[-1.02, -0.18], [-0.70, 0.40], [-0.56, -0.54], [-0.28, 0.02], [-0.16, 0.64], [0.04, -0.46],
      [0.26, 0.24], [0.46, -0.68], [0.62, -0.12], [0.50, 0.70], [0.98, 0.32], [1.04, -0.44]];
    const EDGES = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [3, 6], [4, 6], [5, 6], [5, 7],
      [6, 8], [7, 8], [6, 9], [8, 9], [8, 10], [9, 10], [8, 11], [10, 11], [7, 11]];
    const SOURCES = [0, 10, 4, 7, 11, 1, 9, 2];
    const N = 22; // points per arc
    const D = 3.4; // camera distance
    const BASE_YAW = -0.26;
    const BASE_PITCH = 0.9;

    // Arcs rise above the ground, like flight routes. Points kept in world space.
    const arcs = EDGES.map(function (e) {
      const a = PLANTS[e[0]], b = PLANTS[e[1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const h = 0.16 + len * 0.32;
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        pts.push([a[0] + (b[0] - a[0]) * u, 4 * h * u * (1 - u), a[1] + (b[1] - a[1]) * u]);
      }
      return { a: e[0], b: e[1], len: len, pts: pts, scr: pts.map(function () { return { x: 0, y: 0, k: 1 }; }) };
    });
    const adj = PLANTS.map(function () { return []; });
    arcs.forEach(function (arc, i) { adj[arc.a].push(i); adj[arc.b].push(i); });

    // The ground: a field of dots that fades at its edges.
    const ground = [];
    for (let gx = -17; gx <= 17; gx++) {
      for (let gz = -11; gz <= 11; gz++) {
        const x = gx / 10, z = gz / 10;
        const f = 1 - (x * x / 2.9 + z * z / 1.3);
        if (f > 0.02) ground.push({ x: x, z: z, a: 0.05 + 0.28 * Math.pow(f, 1.4), s: { x: 0, y: 0, k: 1 } });
      }
    }

    const glow = { violet: glowSprite("158,151,207", 0.75), red: glowSprite("251,113,133", 0.8), white: glowSprite("240,237,248", 0.7), floor: glowSprite("88,82,178", 0.22) };
    const icons = { n: iconSprite("factory", "#d9d5e8"), r: iconSprite("factory", "#fb7185"), v: iconSprite("factory", "#d8d3f5") };

    let W = 1, H = 1, dpr = 1, S = 200, cx = 0, cy = 0, narrow = false;
    const cam = { yaw: BASE_YAW, pitch: BASE_PITCH, sin: 0, cos: 0, ps: 0, pc: 0 };
    const pointer = { x: 0, y: 0, on: false };

    function project(x, y, z, out) {
      const x1 = x * cam.cos + z * cam.sin;
      const z1 = -x * cam.sin + z * cam.cos;
      const y2 = y * cam.pc - z1 * cam.ps;
      const z2 = y * cam.ps + z1 * cam.pc;
      const k = D / (D - z2);
      out.x = cx + S * x1 * k;
      out.y = cy - S * y2 * k;
      out.k = k;
      return out;
    }

    // One cycle: a source plant fails, the lesson becomes an antibody, the antibody spreads.
    // Each plant receives it by the fastest path (Dijkstra on the travel time of each arc).
    const T_FAIL = 1.4, T_LEARN = 3.3, T_SEND = 3.9;
    let cycleNo = -1, plan = null, cycleStart = 0;
    function makePlan(src) {
      const n = PLANTS.length;
      const recv = PLANTS.map(function () { return Infinity; });
      const via = PLANTS.map(function () { return -1; });
      const done = PLANTS.map(function () { return false; });
      recv[src] = T_SEND;
      for (let step = 0; step < n; step++) {
        let u = -1;
        for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || recv[i] < recv[u])) u = i;
        if (u < 0 || recv[u] === Infinity) break;
        done[u] = true;
        adj[u].forEach(function (ai) {
          const arc = arcs[ai];
          const v = arc.a === u ? arc.b : arc.a;
          const t = recv[u] + 0.45 + arc.len * 0.85;
          if (t < recv[v]) { recv[v] = t; via[v] = ai; }
        });
      }
      const routes = [];
      via.forEach(function (ai, v) {
        if (ai < 0) return;
        const arc = arcs[ai];
        const from = arc.a === v ? arc.b : arc.a;
        routes.push({ arc: ai, reverse: arc.a !== from, start: recv[from], end: recv[v] });
      });
      const lastRecv = Math.max(...recv.filter(isFinite));
      return { src: src, recv: recv, routes: routes, lastRecv: lastRecv, length: lastRecv + 4.4 };
    }

    // Caption under the hero: the step the network shows now (decorative, aria-hidden).
    let capKey = "";
    function setCaption(key, words, tone) {
      if (!caption || key === capKey) return;
      capKey = key;
      caption.dataset.tone = tone;
      setText(capText, words);
      caption.classList.remove("swap");
      if (moving()) { caption.getBoundingClientRect(); caption.classList.add("swap"); } // the reflow starts the CSS animation again
    }

    function resize() {
      const r = host.getBoundingClientRect();
      const size = fit(canvas, r.width, r.height);
      W = size.W; H = size.H; dpr = size.dpr;
      const tr = text.getBoundingClientRect();
      const fr = foot.getBoundingClientRect();
      narrow = W < 900;
      if (!narrow) {
        // The network takes the free space on the right of the text (the real right edge of its lines).
        // A Range gives the boxes of the lines, not the full width of the blocks.
        let right = tr.left;
        const range = doc.createRange();
        Array.prototype.forEach.call(text.children, function (c) {
          range.selectNodeContents(c);
          Array.prototype.forEach.call(range.getClientRects(), function (q) { if (q.width) right = Math.max(right, q.right); });
        });
        const left = Math.min(tr.right, right + 24) - r.left;
        // On a very wide screen, stay near the content column (a small bleed past it).
        const inner = text.parentNode.getBoundingClientRect();
        const edge = Math.min(W, inner.right - r.left + 48);
        const free = Math.max(320, edge - left);
        // The plants reach about 1.25 S on each side of the centre (perspective included).
        cx = left + free * 0.5;
        cy = (72 + (fr.top - r.top)) / 2 + 12;
        S = Math.max(80, Math.min((free * 0.5 - 32) / 1.25, (fr.top - r.top - 72) * 0.56, 400));
      } else {
        // Phone: the network sits between the text and the legend (landing.css keeps room for it).
        // Plants and arcs reach about 0.7 S above the centre and 0.75 S below it, plus the icons:
        // S keeps the whole drawing inside the free band, so it never runs under the legend.
        const top = tr.bottom - r.top;
        const bottom = fr.top - r.top;
        const free = Math.max(120, bottom - top);
        cx = W * 0.5;
        cy = top + free * 0.5;
        S = Math.max(50, Math.min(W * 0.4, (free - 48) / 1.6));
      }
    }

    // How much the antibody protects plant i now (0 to 1, before the fade).
    function antibodyLevel(i, isSrc, tau, final) {
      if (isSrc) return final ? 1 : smooth(T_LEARN, T_LEARN + 0.4, tau);
      return final ? 1 : smooth(plan.recv[i], plan.recv[i] + 0.35, tau);
    }

    function draw(clock, dt, final) {
      // Camera: a slow sway, and the pointer moves it a little (parallax, mouse only).
      const sway = final ? 0 : Math.sin(clock * 0.13) * 0.05;
      const ty = BASE_YAW + sway + (pointer.on ? pointer.x * 0.24 : 0);
      const tp = BASE_PITCH + (pointer.on ? pointer.y * 0.1 : 0);
      const k = final || !dt ? 1 : 1 - Math.exp(-dt * 3);
      cam.yaw += (ty - cam.yaw) * k;
      cam.pitch += (tp - cam.pitch) * k;
      cam.sin = Math.sin(cam.yaw); cam.cos = Math.cos(cam.yaw);
      cam.ps = Math.sin(cam.pitch); cam.pc = Math.cos(cam.pitch);
      const ox = pointer.on ? pointer.x * 10 : 0;
      const oy = pointer.on ? pointer.y * 6 : 0;
      cx += ox; cy += oy;

      // Where we are in the cycle
      if (!plan || (!final && clock - cycleStart >= plan.length)) {
        cycleNo = final ? 0 : cycleNo + 1;
        cycleStart = final ? 0 : clock;
        plan = makePlan(SOURCES[cycleNo % SOURCES.length]);
      }
      const tau = final ? plan.lastRecv + 1 : clock - cycleStart;
      const fade = final ? 1 : 1 - smooth(plan.length - 1.6, plan.length, tau);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Floor light under the network
      const fl = S * 2.4;
      ctx.globalAlpha = 1;
      ctx.drawImage(glow.floor, cx - fl, cy - fl * cam.ps * 0.62, fl * 2, fl * 2 * cam.ps * 0.62);

      // Ground dots
      ctx.fillStyle = "#c9c5da";
      ground.forEach(function (g) {
        const p = project(g.x, 0, g.z, g.s);
        const s = 1.15 * p.k;
        ctx.globalAlpha = g.a;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      });

      // Arcs: all faint, then the routes of the antibody, lit as it travels
      arcs.forEach(function (arc) { arc.pts.forEach(function (q, i) { project(q[0], q[1], q[2], arc.scr[i]); }); });
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#f0edf8";
      ctx.globalAlpha = 0.1;
      ctx.beginPath();
      arcs.forEach(function (arc) {
        arc.scr.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      });
      ctx.stroke();

      const heads = [];
      plan.routes.forEach(function (r) {
        const u = final ? 1 : clamp((tau - r.start) / (r.end - r.start));
        if (u <= 0) return;
        const arc = arcs[r.arc];
        const pts = r.reverse ? arc.scr.slice().reverse() : arc.scr;
        const upto = u * N;
        const whole = Math.floor(upto);
        // Lit path
        ctx.globalAlpha = 0.55 * fade;
        ctx.strokeStyle = "#9e97cf";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i <= whole; i++) ctx.lineTo(pts[i].x, pts[i].y);
        const head = whole < N ? lerpPoint(pts[whole], pts[whole + 1], upto - whole) : pts[N];
        ctx.lineTo(head.x, head.y);
        ctx.stroke();
        if (u < 1) {
          // Trail: brighter and wider near the head
          for (let i = Math.max(0, whole - 6); i <= whole; i++) {
            const a = pts[i];
            const b = i < whole ? pts[i + 1] : head;
            const w = 1 - (whole - i) / 7;
            ctx.globalAlpha = 0.9 * w;
            ctx.strokeStyle = "#f4f2ff";
            ctx.lineWidth = 1 + 1.6 * w;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          heads.push(head);
        }
      });

      // Plants, back to front
      const order = PLANTS.map(function (p, i) { return i; });
      const screen = PLANTS.map(function (p) { return { g: project(p[0], 0, p[1], { x: 0, y: 0, k: 1 }), t: project(p[0], 0.15, p[1], { x: 0, y: 0, k: 1 }) }; });
      order.sort(function (a, b) { return screen[a].g.k - screen[b].g.k; });
      order.forEach(function (i) {
        const sp = screen[i];
        const g = sp.g, top = sp.t;
        const isSrc = i === plan.src;
        let alarm = 0, ab = 0;
        if (isSrc && !final) alarm = smooth(T_FAIL, T_FAIL + 0.2, tau) * (1 - smooth(T_LEARN, T_LEARN + 0.4, tau)) * (0.82 + 0.18 * Math.sin(tau * 9));
        ab = antibodyLevel(i, isSrc, tau, final);
        ab *= fade;
        const rx = S * 0.062 * g.k;
        const ry = rx * cam.ps;

        // Light under the plant
        if (alarm > 0.01) drawSprite(glow.red, g.x, g.y, rx * 5.2, alarm * 0.9);
        if (ab > 0.01) drawSprite(glow.violet, g.x, g.y, rx * 4.4, ab * 0.7);
        // Ring on the ground: neutral, red when it fails, violet when protected
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.32 + 0.5 * Math.max(alarm, ab);
        ctx.strokeStyle = plantColor(alarm, ab, "#fb7185", "#b9b2ea", "#f0edf8");
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        // The watch agent of the plant: a small light that turns on the ring
        if (!final) {
          const a0 = clock * 1.1 + i * 1.7;
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = "#f0edf8";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(g.x, g.y, rx, ry, 0, a0, a0 + 0.9);
          ctx.stroke();
        }
        // Shock waves when the plant fails, one wave when the antibody arrives
        if (isSrc && !final) {
          [T_FAIL, T_FAIL + 0.7].forEach(function (t0) { ring(g, rx, ry, (tau - t0) / 1.5, "#fb7185"); });
          ring(g, rx, ry, (tau - T_LEARN) / 1.3, "#cfc9ee");
        } else if (!final) {
          ring(g, rx, ry, (tau - plan.recv[i]) / 1.2, "#cfc9ee");
        }
        // Light pillar and the plant icon
        const lift = top.y - g.y;
        const grad = ctx.createLinearGradient(g.x, g.y, top.x, top.y);
        const col = plantColor(alarm, ab, "251,113,133", "207,201,238", "240,237,248");
        grad.addColorStop(0, "rgba(" + col + ",0)");
        grad.addColorStop(1, "rgba(" + col + "," + (0.25 + 0.45 * Math.max(alarm, ab)) + ")");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(top.x, top.y - lift * 0.02);
        ctx.stroke();
        const size = 22 * g.k * (narrow ? 0.85 : 1);
        const ix = top.x - size / 2, iy = top.y - size;
        const base = 1 - Math.max(alarm, ab);
        if (base > 0.01) { ctx.globalAlpha = 0.85 * base; ctx.drawImage(icons.n, ix, iy, size, size); }
        if (alarm > 0.01) { ctx.globalAlpha = alarm; ctx.drawImage(icons.r, ix, iy, size, size); }
        if (ab > 0.01) { ctx.globalAlpha = ab * (1 - alarm); ctx.drawImage(icons.v, ix, iy, size, size); }
        // Immunity: a dome of light over a protected plant. It grows when the antibody arrives.
        if (ab > 0.02) {
          const t0 = isSrc ? T_LEARN : plan.recv[i];
          const grow = final ? 1 : easeOutBack(clamp((tau - t0) / 0.9));
          dome(g, rx * 2.15 * grow, ab);
        }
      });

      // Antibody heads on top
      heads.forEach(function (h) {
        drawSprite(glow.violet, h.x, h.y, 26 * h.k, 1);
        drawSprite(glow.white, h.x, h.y, 10 * h.k, 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(h.x, h.y, 2.1 * h.k, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      cx -= ox; cy -= oy;

      // Caption
      if (final) return;
      if (tau < T_FAIL) setCaption("calm", "Chaque usine est surveillée.", "");
      else if (tau < T_LEARN) setCaption("fail", "Une usine tombe en panne.", "alarm");
      else if (tau < T_SEND) setCaption("learn", "La leçon devient un anticorps.", "ab");
      else if (tau < plan.lastRecv) setCaption("send", "L’anticorps part vers les autres usines.", "ab");
      else if (tau < plan.length - 1.6) setCaption("safe", "Toutes sont immunisées.", "safe");
      else setCaption("calm", "Chaque usine est surveillée.", "");
    }

    // A half sphere seen from above: the top of its outline is a circle, its foot an ellipse on the ground.
    // Drawn once on a small canvas (again only when the camera tilt changes), then copied: cheap per frame.
    const DR = 44, DK = 2;
    let domeImg = null, domePs = -1;
    function domeSprite() {
      if (domeImg && Math.abs(domePs - cam.ps) < 0.02) return domeImg;
      domePs = cam.ps;
      const c = domeImg || doc.createElement("canvas");
      c.width = (2 * DR + 4) * DK;
      c.height = Math.ceil((DR + DR * cam.ps + 4) * DK);
      const g = c.getContext("2d");
      g.setTransform(DK, 0, 0, DK, (DR + 2) * DK, (DR + 2) * DK);
      g.beginPath();
      g.arc(0, 0, DR, Math.PI, Math.PI * 2);
      g.ellipse(0, 0, DR, DR * cam.ps, 0, 0, Math.PI);
      const grad = g.createRadialGradient(-DR * 0.3, -DR * 0.6, DR * 0.05, 0, -DR * 0.25, DR * 1.15);
      grad.addColorStop(0, "rgba(240, 237, 255, .3)");
      grad.addColorStop(0.5, "rgba(158, 151, 207, .12)");
      grad.addColorStop(1, "rgba(88, 82, 178, .05)");
      g.fillStyle = grad;
      g.fill();
      g.lineWidth = 1.4;
      g.strokeStyle = "rgba(207, 201, 238, .55)";
      g.stroke();
      // A thin light on the top left
      g.strokeStyle = "rgba(255, 255, 255, .6)";
      g.beginPath();
      g.arc(0, 0, DR * 0.84, Math.PI * 1.18, Math.PI * 1.42);
      g.stroke();
      domeImg = c;
      return c;
    }
    function dome(gp, R, alpha) {
      if (R < 1 || alpha <= 0.01) return;
      const img = domeSprite();
      const s = R / DR;
      ctx.globalAlpha = clamp(alpha);
      ctx.drawImage(img, gp.x - (DR + 2) * s, gp.y - (DR + 2) * s, img.width / DK * s, img.height / DK * s);
    }
    function drawSprite(img, x, y, r, alpha) {
      ctx.globalAlpha = clamp(alpha);
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    }
    // An expanding ring on the ground (e from 0 to 1)
    function ring(g, rx, ry, e, color) {
      if (e <= 0 || e >= 1) return;
      const s = 1 + 3.2 * easeOut(e);
      ctx.globalAlpha = 0.7 * (1 - e);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, rx * s, ry * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pointer parallax: mouse and pen only, never with reduced motion.
    host.addEventListener("pointermove", function (e) {
      if (!finePointer.matches || !moving()) return;
      const r = host.getBoundingClientRect();
      pointer.x = (e.clientX - r.left) / r.width - 0.5;
      pointer.y = (e.clientY - r.top) / r.height - 0.5;
      pointer.on = true;
    }, { passive: true });
    host.addEventListener("pointerleave", function () { pointer.on = false; }, { passive: true });

    let ready = false;
    function shown() { if (!ready) { ready = true; canvas.classList.add("ready"); } }
    const p = part({
      draw: function (clock, dt) { draw(clock, dt, false); shown(); },
      // Still: every plant is protected, the routes of the antibody stay lit.
      rest: function () {
        plan = null;
        pointer.on = false;
        cam.yaw = BASE_YAW; cam.pitch = BASE_PITCH;
        draw(0, 0, true);
        plan = null;
        shown();
        setCaption("safe", "Toutes sont immunisées.", "safe");
      },
      resize: resize
    });
    resize();
    watch(p, host);
    return p;
  }

  // ===== Le problème: count to 11 %, 11 squares of 100 light up =====
  function statCount() {
    const val = doc.querySelector(".stat-val");
    const waffle = doc.querySelector(".waffle");
    const stat = doc.querySelector(".stat");
    if (!val || !waffle) return;
    const to = Number(val.dataset.count) || 0;
    const cells = [];
    for (let i = 0; i < 100; i++) {
      const c = el("span");
      c.style.setProperty("--k", String((i % 10) + Math.floor(i / 10)));
      cells.push(c);
    }
    waffle.append(...cells);
    function show(n) {
      setText(val, String(n));
      cells.forEach(function (c, i) { setCls(c, "lit", i < n); });
    }
    if (!moving() || !("IntersectionObserver" in window)) { show(to); return; }
    show(0);
    const io = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      if (!moving()) { show(to); return; }
      const start = performance.now() + 250;
      const ms = 1700;
      (function step(now) {
        const p = clamp((now - start) / ms);
        show(Math.round(to * easeOut(p)));
        if (p < 1) window.requestAnimationFrame(step);
      })(performance.now());
    }, { threshold: 0.45 });
    io.observe(stat);
  }

  // ===== Comment ça marche: four scenes =====
  // Each scene draws itself from one number t (0 = start, 1 = final state).
  // Wide screen: t follows the scroll (the stage stays in view). Phone: t runs once when the card
  // comes into view. Reduced motion: t = 1, the final state, still.
  const PW = 400, PH = 160; // plot size; y grows downward (SVG)
  let uid = 0;
  function wobble(x, seed) { return Math.sin(x * 0.11 + seed) * 2 + Math.sin(x * 0.29 + seed * 2.3) * 1.3 + Math.sin(x * 0.61 + seed * 0.7) * 0.7; }
  function polyline(f, from, to) {
    if (to <= from) return "";
    let d = "M" + from.toFixed(1) + " " + f(from).toFixed(1);
    for (let x = Math.floor(from / 5) * 5 + 5; x < to; x += 5) d += "L" + x + " " + f(x).toFixed(1);
    return d + "L" + to.toFixed(1) + " " + f(to).toFixed(1);
  }
  function areaPath(f, to) { return to <= 0 ? "" : polyline(f, 0, to) + "L" + to.toFixed(1) + " " + PH + "L0 " + PH + "Z"; }
  function crossing(f, y, from) {
    for (let x = from || 0; x <= PW; x += 0.5) {
      if (f(x) <= y) return x;
    }
    return PW + 1;
  }
  function plot() {
    const box = el("div", "plot-box");
    const s = svg("svg", { class: "plot", viewBox: "0 0 " + PW + " " + PH, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    const id = "lp-fill-" + (++uid);
    const defs = svg("defs");
    const g = svg("linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    g.append(svg("stop", { offset: 0, "stop-color": "#f0edf8", "stop-opacity": 0.2 }), svg("stop", { offset: 1, "stop-color": "#f0edf8", "stop-opacity": 0 }));
    defs.append(g);
    s.append(defs);
    box.append(s);
    return { box: box, svg: s, fill: "url(#" + id + ")" };
  }
  // An HTML mark placed in plot units (round, not stretched like the SVG).
  function mark(box, cls, text) { const m = el("span", cls, text); box.append(m); return m; }
  function place(n, x, y) { n.style.left = (x / PW * 100).toFixed(2) + "%"; n.style.top = (y / PH * 100).toFixed(2) + "%"; }
  function flow() { return el("span", "flow amb"); }
  function panelHead(left, tag) {
    const head = el("div", "panel-head");
    head.append(typeof left === "string" ? el("span", "", left) : left, tag);
    return head;
  }

  // Scene 1 curve: the vibration of the pump. Flat, then it rises after x = 196.
  function curveDetect(x) { return 124 - (x > 196 ? Math.pow((x - 196) / 204, 2.1) * 96 : 0) + wobble(x, 1); }

  // 1 Détecter: sensors -> PLC -> watch agent; the curve passes the threshold, alarm and ticket.
  function sceneDetect() {
    const rootNode = el("div", "scene s-detect");
    const chain = el("div", "chain");
    const sensor = node("sensor", "Capteurs");
    const plc = node("plc", "Automate");
    const agent = node("watch", "Agent Veille");
    chain.append(sensor.root, flow(), plc.root, flow(), agent.root);
    const panel = el("div", "panel grow");
    const ticket = el("span", "tag alarm", "Ticket créé");
    const p = plot();
    const THR = 56;
    const xc = crossing(curveDetect, THR, 196);
    const area = svg("path", { class: "area", fill: p.fill });
    const cool = svg("path", { class: "curve" });
    const hot = svg("path", { class: "curve hot" });
    p.svg.append(svg("line", { class: "thr", x1: 0, y1: THR, x2: PW, y2: THR }), area, cool, hot);
    const label = mark(p.box, "thr-label", "seuil");
    place(label, PW, THR);
    const head = mark(p.box, "head");
    panel.append(panelHead("Vibration · pompe", ticket), p.box);
    rootNode.append(chain, panel);
    sensor.state.textContent = "mesurent";
    plc.state.textContent = "transmet";
    let lastX = -1;
    function update(t) {
      const x = 6 + (PW - 6) * clamp(t / 0.8);
      const isHot = x >= xc;
      if (Math.abs(x - lastX) > 0.05) {
        lastX = x;
        cool.setAttribute("d", polyline(curveDetect, 0, Math.min(x, xc)));
        hot.setAttribute("d", isHot ? polyline(curveDetect, xc, x) : "");
        area.setAttribute("d", areaPath(curveDetect, x));
        place(head, x, curveDetect(x));
      }
      setCls(head, "hot", isHot);
      setCls(agent.root, "alarm", isHot);
      setText(agent.state, isHot ? "alarme" : "surveille");
      setCls(ticket, "on", t >= 0.86);
    }
    return { root: rootNode, update: update };
  }

  // Scene 2 curves: vibration and temperature of the pump. Both rise, the temperature a little later.
  function curveDiagVibration(x) { return 116 - (x > 128 ? Math.pow((x - 128) / 272, 1.7) * 82 : 0) + wobble(x, 3) * 0.8; }
  function curveDiagTemperature(x) { return 134 - (x > 150 ? Math.pow((x - 150) / 250, 1.6) * 66 : 0) + wobble(x, 5) * 0.5; }
  // Scene 2: the state text of the Diagnostic agent.
  function diagStateText(t, working) {
    if (t < 0.2) return "créé";
    return working ? "analyse…" : "cause trouvée";
  }

  // 2 Diagnostiquer: the orchestrator creates the Diagnostic agent; two measures move together;
  // the knowledge base gives the life of the part (no AI).
  function sceneDiagnose() {
    const rootNode = el("div", "scene s-diag");
    const spawn = el("div", "spawn");
    const hub = node("hub", "Orchestrateur", "hub");
    const diag = node("diag", "Agent Diagnostic", "child");
    const wire = el("span", "spawn-wire");
    const say = el("span", "spawn-say", "Compare les mesures");
    spawn.append(wire, hub.root, diag.root, say);
    const panel = el("div", "panel grow");
    const keys = el("span", "keys");
    [["k-solid", "Vibration"], ["k-dash", "Température"]].forEach(function (k) {
      const key = el("span", "key-item");
      key.append(el("i", k[0]), doc.createTextNode(k[1]));
      keys.append(key);
    });
    const together = el("span", "tag", "Montent ensemble");
    const p = plot();
    const band = svg("rect", { class: "band", x: 150, y: 0, width: PW - 150, height: PH });
    const cv = svg("path", { class: "curve" });
    const ct = svg("path", { class: "curve dash" });
    p.svg.append(band, ct, cv);
    const hv = mark(p.box, "head");
    const ht = mark(p.box, "head soft");
    panel.append(panelHead(keys, together), p.box);
    const kb = el("div", "panel kb");
    const path = el("div", "kb-path");
    ["Pompe", "Palier", "Roulement"].forEach(function (w, i) {
      if (i) path.append(el("i", "", "→"));
      path.append(el("span", "", w));
    });
    // Same story as the demo: the bearing wears out early, long before the life of its datasheet.
    // The dot is the run counter of the PLC. A schema: no value is shown.
    const life = el("div", "life");
    const dot = el("span", "life-dot");
    life.append(el("span", "life-fill"), el("span", "life-end"), dot);
    const scale = el("div", "life-scale");
    scale.append(el("span", "", "Pièce neuve"), el("span", "", "Fin de vie selon la fiche"));
    const out = el("p", "kb-out", "Cause probable : usure précoce du roulement, bien avant la fin de vie de sa fiche.");
    kb.append(panelHead("Base de connaissance", el("span", "tag plain on", "sans IA")), path, life, scale, out);
    rootNode.append(spawn, panel, kb);
    let lastX = -1;
    function update(t) {
      const s = easeOut(clamp(t / 0.2));
      spawn.style.setProperty("--s", s.toFixed(3));
      const x = PW * clamp((t - 0.14) / 0.46);
      if (Math.abs(x - lastX) > 0.05) {
        lastX = x;
        cv.setAttribute("d", polyline(curveDiagVibration, 0, x));
        ct.setAttribute("d", polyline(curveDiagTemperature, 0, x));
        place(hv, Math.max(x, 0.01), curveDiagVibration(x));
        place(ht, Math.max(x, 0.01), curveDiagTemperature(x));
      }
      const both = x > 330;
      setCls(band, "on", both);
      setCls(together, "on", both);
      const lifeT = clamp((t - 0.62) / 0.26);
      life.style.setProperty("--life", (easeOut(lifeT) * 0.6).toFixed(3));
      setCls(dot, "on", lifeT > 0);
      setCls(out, "on", t >= 0.9);
      const working = t >= 0.2 && t < 0.9;
      setCls(diag.root, "working", working);
      setText(diag.state, diagStateText(t, working));
    }
    return { root: rootNode, update: update };
  }

  // 3 Créer l'anticorps: the technician repairs and validates; SYNESIS writes the rule.
  function sceneAntibody() {
    const rootNode = el("div", "scene s-ab");
    const top = el("div", "tech");
    const tech = node("human", "Technicien", "human");
    const checks = el("ul", "checks");
    const items = ["Roulement changé", "Vibration mesurée après la réparation", "Leçon validée"].map(function (w) {
      const li = el("li", "check");
      const box = el("span", "check-box");
      box.append(icon("check"));
      li.append(box, el("span", "", w));
      checks.append(li);
      return li;
    });
    top.append(tech.root, checks);
    const card = el("div", "rule");
    const head = el("div", "rule-head");
    head.append(orb("ab", "ab sm"), el("span", "rule-name", "Anticorps"), el("span", "rule-state", "validé par le technicien"));
    const dl = el("dl", "rule-rows");
    const rows = [["Signal", "Vibration et température montent ensemble"], ["Cause", "Usure du roulement"], ["Action", "Changer le roulement"], ["Résultat mesuré", "Vibration revenue à la normale"]].map(function (r) {
      const row = el("div", "rule-row");
      row.append(el("dt", "", r[0]), el("dd", "", r[1]));
      dl.append(row);
      return row;
    });
    card.append(head, dl);
    rootNode.append(top, card);
    function update(t) {
      const working = t < 0.3;
      setCls(tech.root, "working", working);
      setText(tech.state, working ? "intervient" : "a validé");
      items.forEach(function (li, i) { setCls(li, "on", t >= 0.08 + i * 0.1); });
      rows.forEach(function (row, i) {
        const w = clamp((t - 0.34 - i * 0.12) / 0.11);
        row.style.setProperty("--w", w.toFixed(3));
        setCls(row, "on", w > 0);
      });
      setCls(card, "sealed", t >= 0.88);
    }
    return { root: rootNode, update: update };
  }

  // Scene 4 curve: the pump of site B. It drifts after x = 60 and goes back down after x = 262.
  function curveImmunize(x) {
    let y = 126 + wobble(x, 7) * 0.7;
    if (x > 60) y -= Math.pow(clamp((x - 60) / 170), 1.5) * 44;
    if (x > 262) y += Math.pow(clamp((x - 262) / 100), 1.3) * 42;
    return y;
  }
  // Scene 4: the point at u (0 to 1) on a curved route of the map (quadratic curve a, q, b).
  function quad(r, u) {
    const v = 1 - u;
    return [v * v * r.a[0] + 2 * u * v * r.q[0] + u * u * r.b[0], v * v * r.a[1] + 2 * u * v * r.q[1] + u * u * r.b[1]];
  }

  // 4 Immuniser: the rule goes from site A to sites B and C; site B sees the same drift earlier.
  function sceneImmunize() {
    const rootNode = el("div", "scene s-imm");
    const map = el("div", "map");
    // Map units; the map box is 200 px high. Each site node is about 87 px high (orb, name, state),
    // so B and C keep a gap between them and above the plot.
    const MW = 400, MH = 170;
    const at = { A: [62, 72], B: [338, 26], C: [338, 117] };
    const lines = svg("svg", { class: "map-lines", viewBox: "0 0 " + MW + " " + MH, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    map.append(lines);
    const routes = [["B", [200, -8]], ["C", [200, 156]]].map(function (r) {
      const a = at.A, b = at[r[0]], q = r[1];
      lines.append(svg("path", { class: "route", d: "M" + a.join(" ") + "Q" + q.join(" ") + " " + b.join(" ") }));
      const lit = svg("path", { class: "route lit" });
      lines.append(lit);
      const cap = el("span", "capsule", "règle");
      return { a: a, b: b, q: q, lit: lit, cap: cap };
    });
    const sites = {};
    ["A", "B", "C"].forEach(function (k) {
      const n = node("factory", "Site " + k, "site");
      n.root.style.left = (at[k][0] / MW * 100).toFixed(2) + "%";
      n.root.style.top = (at[k][1] / MH * 100).toFixed(2) + "%";
      map.append(n.root);
      sites[k] = n;
    });
    routes.forEach(function (r) { map.append(r.cap); });
    sites.A.root.classList.add("ab");
    sites.A.state.textContent = "source";
    const panel = el("div", "panel grow");
    const ticket = el("span", "tag ab", "Ticket préventif");
    const p = plot();
    const RULE = 98, ALARM = 44;
    const xr = crossing(curveImmunize, RULE, 60);
    const area = svg("path", { class: "area", fill: p.fill });
    const curve = svg("path", { class: "curve" });
    p.svg.append(svg("line", { class: "thr", x1: 0, y1: ALARM, x2: PW, y2: ALARM }), svg("line", { class: "thr ab", x1: 0, y1: RULE, x2: PW, y2: RULE }), area, curve);
    place(mark(p.box, "thr-label", "seuil d’alarme"), PW, ALARM);
    place(mark(p.box, "thr-label ab", "règle de l’anticorps"), 0, RULE); // left: the curve is far under the line there
    const caught = mark(p.box, "catch");
    place(caught, xr, RULE);
    const head = mark(p.box, "head");
    panel.append(panelHead("Site B · la même pompe", ticket), p.box);
    rootNode.append(map, panel);
    let lastX = -1, lastU = -1;
    function update(t) {
      const u = easeInOut(clamp(t / 0.42));
      if (Math.abs(u - lastU) > 0.0005) {
        lastU = u;
        routes.forEach(function (r) {
          const end = quad(r, u);
          const ctrl = [r.a[0] + (r.q[0] - r.a[0]) * u, r.a[1] + (r.q[1] - r.a[1]) * u];
          r.lit.setAttribute("d", u > 0 ? "M" + r.a.join(" ") + "Q" + ctrl.join(" ") + " " + end.join(" ") : "");
          r.cap.style.left = (end[0] / MW * 100).toFixed(2) + "%";
          r.cap.style.top = (end[1] / MH * 100).toFixed(2) + "%";
          setCls(r.cap, "on", u > 0.02 && u < 0.98);
        });
      }
      const arrived = u >= 0.98;
      ["B", "C"].forEach(function (k) {
        setCls(sites[k].root, "ab", arrived);
        setText(sites[k].state, arrived ? "protégé" : "");
      });
      const x = 6 + (PW - 6) * clamp((t - 0.46) / 0.46);
      if (Math.abs(x - lastX) > 0.05) {
        lastX = x;
        curve.setAttribute("d", polyline(curveImmunize, 0, x));
        area.setAttribute("d", areaPath(curveImmunize, x));
        place(head, x, curveImmunize(x));
      }
      const isCaught = x >= xr;
      setCls(caught, "on", isCaught);
      setCls(ticket, "on", isCaught);
      setCls(head, "ab", isCaught && x < xr + 70);
    }
    return { root: rootNode, update: update };
  }

  function howSection() {
    const section = doc.getElementById("comment");
    if (!section) return;
    const steps = Array.prototype.slice.call(section.querySelectorAll(".how-step"));
    const sticky = section.querySelector(".how-stage");
    const holder = section.querySelector(".stage-scenes");
    const bars = Array.prototype.slice.call(section.querySelectorAll(".stage-bars span"));
    const visuals = steps.map(function (s) { return s.querySelector(".how-visual"); });
    const scenes = [sceneDetect(), sceneDiagnose(), sceneAntibody(), sceneImmunize()];
    const wide = window.matchMedia("(min-width: 1000px) and (min-height: 620px)");
    let scrolly = false;
    let target = 0, shown = 0, active = -1, painted = -1;
    scenes.forEach(function (s) { s.prog = 0; s.seen = false; s.update(0); });

    // Wide screens: each step text drives its own scene. A scene starts when the top of its step
    // reaches the middle line of the stage, and ends when its bottom passes that line. So the text
    // in the middle of the screen is always the text of the scene on the stage.
    // Result: 0 to 1 for the four steps (step i covers i/4 to (i+1)/4).
    // The first scene starts only when the stage sticks (its top on the stick line); the list has a bottom
    // padding of half a stage (landing.css), so the stage stays in place until the last scene ends.
    function progress() {
      const stick = parseFloat(window.getComputedStyle(sticky).top) || 0;
      const half = sticky.offsetHeight / 2;
      const line = stick + half;
      let P = 0;
      for (let i = 0; i < steps.length; i++) {
        const r = steps[i].getBoundingClientRect();
        if (r.top > line) break;
        const h = Math.max(1, r.height);
        let u = clamp((line - r.top) / h);
        if (i === 0) { const a = Math.min(0.8, half / h); u = clamp((u - a) / (1 - a)); }
        P = (i + u) / steps.length;
      }
      return clamp(P);
    }
    function showScrolly(P) {
      if (P === painted) return;
      painted = P;
      const i = Math.min(3, Math.floor(P * 4));
      const t = clamp(P * 4 - i);
      if (i !== active) {
        active = i;
        scenes.forEach(function (s, k) { setCls(s.root, "on", k === i); });
        steps.forEach(function (s, k) { setCls(s, "on", k === i); });
      }
      // The scene ends at 75 % of its step: the reader then sees the final state before the next step.
      scenes[i].update(clamp((t - 0.04) / 0.71));
      // A scene left behind shows its end, a scene ahead its start.
      scenes.forEach(function (s, k) {
        if (k === i) { s.done = -1; return; }
        const end = k < i ? 1 : 0;
        if (s.done !== end) { s.update(end); s.done = end; }
      });
      bars.forEach(function (b, k) { b.style.setProperty("--f", clamp(P * 4 - k).toFixed(3)); });
    }
    function layout() {
      scrolly = wide.matches && !reduced();
      section.classList.toggle("is-scrolly", scrolly);
      active = -1;
      painted = -1;
      scenes.forEach(function (s, i) {
        const home = scrolly ? holder : visuals[i];
        if (s.root.parentNode !== home) home.append(s.root);
        s.done = undefined;
      });
      if (scrolly) {
        target = shown = progress();
        showScrolly(shown);
      } else {
        steps.forEach(function (s) { s.classList.remove("on"); });
        scenes.forEach(function (s) {
          s.root.classList.add("on");
          if (!moving()) { s.prog = 1; s.seen = true; }
          s.update(easeInOut(s.prog));
        });
      }
    }

    const p = part({
      draw: function (clock, dt) {
        if (scrolly) {
          shown += (target - shown) * (1 - Math.exp(-dt * 9));
          if (Math.abs(target - shown) < 0.0004) shown = target;
          showScrolly(shown);
        } else {
          scenes.forEach(function (s) {
            if (!s.seen || s.prog >= 1) return;
            s.prog = Math.min(1, s.prog + dt / 3.4);
            s.update(easeInOut(s.prog));
          });
        }
      },
      // Still: the scroll drives the stage directly; the phone cards show their end.
      rest: function () {
        if (scrolly) { shown = target = progress(); showScrolly(shown); return; }
        scenes.forEach(function (s) { s.prog = 1; s.seen = true; s.update(1); });
      },
      resize: function () {
        painted = -1;
        if (scrolly) { target = progress(); if (!moving()) { shown = target; showScrolly(shown); } }
      },
      scroll: function () {
        if (!scrolly) return;
        target = progress();
        if (!moving()) { shown = target; showScrolly(shown); }
      },
      relayout: layout
    });
    // Phone cards: a scene plays once when its card is well in view.
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          const i = visuals.indexOf(e.target);
          if (i >= 0) { scenes[i].seen = true; kick(); }
        });
      }, { threshold: 0.35 });
      visuals.forEach(function (v) { io.observe(v); });
    } else scenes.forEach(function (s) { s.seen = true; });
    // A pause on a phone: the scenes show their end at once (clearer than a frozen half scene).
    p.pause = function () { if (!scrolly) scenes.forEach(function (s) { if (s.seen || s.prog > 0) { s.prog = 1; s.update(1); } }); };
    wide.addEventListener("change", layout);
    layout();
    watch(p, section);
    return p;
  }

  // ===== Les agents: the orchestrator in the centre, agents born on demand, messages as dots =====
  // An agent made on demand: « créé » before workAt, at work before doneAt, then its final state.
  function madeState(s, workAt, doneAt, work, done) {
    if (s < workAt) return ["créé", ""];
    if (s < doneAt) return [work, "working"];
    return done;
  }

  function agentsFigure() {
    const box = doc.querySelector(".agents-figure");
    if (!box) return null;
    const items = Array.prototype.slice.call(doc.querySelectorAll(".agent-steps li"));
    const AG = [
      { key: "hub", icon: "hub", name: "Orchestrateur", x: 50, y: 45, cls: "hub" },
      { key: "wa", icon: "watch", name: "Veille A", x: 15, y: 15 },
      { key: "wb", icon: "watch", name: "Veille B", x: 9, y: 45 },
      { key: "wc", icon: "watch", name: "Veille C", x: 15, y: 75 },
      { key: "diag", icon: "diag", name: "Diagnostic", x: 85, y: 15, made: 1.7 },
      { key: "anti", icon: "ab", name: "Anticorps", x: 91, y: 45, made: 7.6, cls: "ab" },
      { key: "diff", icon: "spread", name: "Diffusion", x: 85, y: 75, made: 9.2, cls: "ab" },
      { key: "tech", icon: "human", name: "Technicien", x: 50, y: 88, cls: "human" }
    ];
    const LOOP = 14, END = 12.8;
    const MSGS = [
      { from: "wa", to: "hub", a: 0.9, b: 1.6, tone: "alarm" },
      { from: "diag", to: "hub", a: 4.0, b: 4.6 },
      { from: "hub", to: "tech", a: 4.7, b: 5.3 },
      { from: "tech", to: "hub", a: 6.9, b: 7.5 },
      { from: "anti", to: "hub", a: 8.9, b: 9.4, tone: "ab" },
      { from: "diff", to: "hub", a: 9.9, b: 10.4, tone: "ab" },
      { from: "hub", to: "wb", a: 10.45, b: 11.05, tone: "ab" },
      { from: "hub", to: "wc", a: 10.6, b: 11.2, tone: "ab" }
    ];
    const STEPS = [0.8, 1.7, 4.0, 4.7, 7.6, 9.2, END];
    const lines = svg("svg", { class: "ag-lines", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    box.append(lines);
    const hub = AG[0];
    const nodes = {};
    AG.forEach(function (a) {
      const n = node(a.icon, a.name, "ag" + (a.cls ? " " + a.cls : "") + (a.made ? " made" : ""));
      n.root.style.left = a.x + "%";
      n.root.style.top = a.y + "%";
      if (a.key !== "hub") {
        n.line = svg("line", { x1: hub.x, y1: hub.y, x2: a.x, y2: a.y, class: a.made ? "made" : "" });
        lines.append(n.line);
      }
      box.append(n.root);
      nodes[a.key] = Object.assign(n, a);
    });
    const dots = MSGS.map(function (m) { const d = el("span", "msg" + (m.tone ? " " + m.tone : "")); box.append(d); return d; });
    let W = 1, H = 1;
    function resize() { const r = box.getBoundingClientRect(); W = r.width || 1; H = r.height || 1; }

    // The technician: repairs, validates, then leaves the story at the end of the loop.
    function techState(s) {
      if (s < 5.3) return ["", ""];
      if (s < 6.4) return ["répare", "working"];
      if (s < 6.9) return ["valide", ""];
      return s < END ? ["a validé", ""] : ["", ""];
    }

    function stateOf(key, s, final) {
      if (final) {
        return { wa: ["surveille", ""], wb: ["règle reçue", "ab"], wc: ["règle reçue", "ab"], diag: ["cause trouvée", "dim"], anti: ["règle validée", ""], diff: ["envoyé", ""], tech: ["a validé", ""], hub: ["", ""] }[key];
      }
      switch (key) {
        case "wa": return s >= 0.8 && s < 6.9 ? ["alarme", "alarm"] : ["surveille", ""];
        case "wb": return s >= 11.05 && s < END + 0.8 ? ["règle reçue", "ab"] : ["surveille", ""];
        case "wc": return s >= 11.2 && s < END + 0.8 ? ["règle reçue", "ab"] : ["surveille", ""];
        case "diag": return madeState(s, 2.5, 4.0, "analyse…", ["cause trouvée", s >= 7.6 ? "dim" : ""]);
        case "anti": return madeState(s, 8.4, 8.9, "écrit la règle", ["règle validée", ""]);
        case "diff": return madeState(s, 10.0, 11.2, "envoi…", ["envoyé", ""]);
        case "tech": return techState(s);
        default: return ["", ""];
      }
    }

    function apply(s, final) {
      AG.forEach(function (a) {
        const n = nodes[a.key];
        let e = 1, alpha = 1;
        if (a.made && !final) {
          e = easeOut(clamp((s - a.made) / 0.8));
          alpha = clamp((s - a.made) / 0.25) * (1 - clamp((s - END) / 0.8));
        }
        const dx = (hub.x - a.x) / 100 * W * (1 - e);
        const dy = (hub.y - a.y) / 100 * H * (1 - e);
        if (a.made) {
          n.root.style.transform = "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(" + dy.toFixed(1) + "px - var(--r))) scale(" + (0.4 + 0.6 * e).toFixed(3) + ")";
          n.root.style.opacity = alpha.toFixed(3);
          n.line.setAttribute("x2", (hub.x + (a.x - hub.x) * e).toFixed(2));
          n.line.setAttribute("y2", (hub.y + (a.y - hub.y) * e).toFixed(2));
          n.line.style.opacity = alpha.toFixed(3);
        }
        const st = stateOf(a.key, s, final);
        setText(n.state, st[0]);
        setCls(n.root, "alarm", st[1] === "alarm");
        setCls(n.root, "on-ab", st[1] === "ab");
        setCls(n.root, "working", st[1] === "working");
        setCls(n.root, "dim", st[1] === "dim");
      });
      // The orchestrator glows when it receives a message or creates an agent.
      const busy = !final && (MSGS.some(function (m) { return m.to === "hub" && s >= m.b && s < m.b + 0.5; }) ||
        AG.some(function (a) { return a.made && s >= a.made && s < a.made + 0.6; }));
      setCls(nodes.hub.root, "busy", busy);
      // The wire of a message in flight lights up in the tone of the message.
      const live = {};
      MSGS.forEach(function (m, i) {
        const u = final ? -1 : (s - m.a) / (m.b - m.a);
        const d = dots[i];
        if (u <= 0 || u >= 1) { setCls(d, "on", false); return; }
        live[m.from === "hub" ? m.to : m.from] = m.tone || "plain";
        const A = nodes[m.from], B = nodes[m.to];
        const k = easeInOut(u);
        const x = (A.x + (B.x - A.x) * k) / 100 * W;
        const y = (A.y + (B.y - A.y) * k) / 100 * H;
        d.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
        setCls(d, "on", true);
      });
      AG.forEach(function (a) {
        const line = nodes[a.key].line;
        if (!line) return;
        ["plain", "alarm", "ab"].forEach(function (tone) { line.classList.toggle("live-" + tone, live[a.key] === tone); });
      });
      items.forEach(function (li, i) { setCls(li, "on", !final && s >= STEPS[i] && s < STEPS[i + 1]); });
    }

    const p = part({
      draw: function (clock) { apply(clock % LOOP, false); },
      rest: function () { apply(0, true); },
      resize: resize
    });
    resize();
    apply(0, false);
    watch(p, box);
    return p;
  }

  // ===== Vos données: raw data stays inside each site, only a small rule leaves =====
  // The point at u (0 to 1) on the way of a rule (quadratic curve p0, p1, p2).
  function wayPoint(r, u) {
    const v = 1 - u;
    return [v * v * r.p0[0] + 2 * u * v * r.p1[0] + u * u * r.p2[0], v * v * r.p0[1] + 2 * u * v * r.p1[1] + u * u * r.p2[1]];
  }

  function dataFlow() {
    const canvas = doc.querySelector(".data-canvas");
    if (!canvas || !canvas.getContext) return null;
    const ctx = canvas.getContext("2d");
    const box = canvas.parentNode;
    const glow = glowSprite("158,151,207", 0.8);
    const SITES = [
      { id: "A", f: [0.06, 0.16, 0.36, 0.68] },
      { id: "B", f: [0.6, 0.08, 0.34, 0.36] },
      { id: "C", f: [0.6, 0.56, 0.34, 0.36] }
    ];
    const CYCLE = 6.5;
    let W = 1, H = 1, dpr = 1;
    let sites = [];
    let rnd = 7;
    function random() { rnd = (rnd * 16807) % 2147483647; return (rnd - 1) / 2147483646; }

    function resize() {
      const r = box.getBoundingClientRect();
      const size = fit(canvas, r.width, r.height);
      W = size.W; H = size.H; dpr = size.dpr;
      rnd = 7;
      sites = SITES.map(function (s) {
        const rect = { x: s.f[0] * W, y: s.f[1] * H, w: s.f[2] * W, h: s.f[3] * H };
        // A narrow box puts « données brutes » on a second line: the dots start lower.
        const wide = rect.w >= 170;
        const top = wide ? 30 : 46;
        const n = Math.round(clamp(rect.w * rect.h / 700, 12, 48));
        const dots = [];
        for (let i = 0; i < n; i++) {
          const a = random() * Math.PI * 2, v = 10 + random() * 22;
          dots.push({ x: rect.x + 12 + random() * (rect.w - 24), y: rect.y + top + 4 + random() * (rect.h - top - 28), vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + random() * 0.9, a: 0.35 + random() * 0.55 });
        }
        return { id: s.id, rect: rect, wide: wide, top: top, dots: dots, hits: [] };
      });
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    // The way of a rule: from the wall of site A to the wall of site B or C
    function route(to) {
      const a = sites[0].rect, b = to.rect;
      const p0 = [a.x + a.w, a.y + a.h * 0.5], p2 = [b.x, b.y + b.h * 0.5];
      return { p0: p0, p1: [(p0[0] + p2[0]) / 2, p2[1]], p2: p2 };
    }
    function capsule(x, y, alpha, scale) {
      if (alpha <= 0.01) return;
      const w = 50 * scale, h = 22 * scale;
      ctx.globalAlpha = alpha * 0.9;
      ctx.drawImage(glow, x - w, y - w * 0.8, w * 2, w * 1.6);
      ctx.globalAlpha = alpha;
      roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      ctx.fillStyle = "#1a1733";
      ctx.fill();
      ctx.strokeStyle = "#9e97cf";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (scale > 0.6) {
        ctx.fillStyle = "#ece9ff";
        ctx.font = "500 " + Math.round(11 * scale) + "px Geist, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("règle", x, y + 0.5);
      }
    }

    function draw(clock, dt, final) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const c = final ? 4.6 : clock % CYCLE;
      // Ways of the rules (dashed): the only way out of a site
      const ways = [route(sites[1]), route(sites[2])];
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(158, 151, 207, .32)";
      ways.forEach(function (r) {
        ctx.beginPath();
        ctx.moveTo(r.p0[0], r.p0[1]);
        ctx.quadraticCurveTo(r.p1[0], r.p1[1], r.p2[0], r.p2[1]);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      sites.forEach(function (s, si) {
        const r = s.rect;
        // Raw data: dots that move and bounce on the walls. They never leave the site.
        const pad = 8;
        s.dots.forEach(function (d) {
          if (dt) {
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (d.x < r.x + pad) { d.x = r.x + pad; d.vx = Math.abs(d.vx); s.hits.push({ x: r.x, y: d.y, v: true, t: clock }); }
            if (d.x > r.x + r.w - pad) { d.x = r.x + r.w - pad; d.vx = -Math.abs(d.vx); s.hits.push({ x: r.x + r.w, y: d.y, v: true, t: clock }); }
            if (d.y < r.y + s.top) { d.y = r.y + s.top; d.vy = Math.abs(d.vy); }
            if (d.y > r.y + r.h - pad) { d.y = r.y + r.h - pad; d.vy = -Math.abs(d.vy); s.hits.push({ x: d.x, y: r.y + r.h, v: false, t: clock }); }
          }
        });
        // Protected: the site that received the rule has a violet edge for a while.
        let ab = 0;
        if (si === 0) ab = final ? 0.6 : 0.25 + 0.75 * (smooth(0, 0.6, c) * (1 - smooth(1.8, 2.6, c)));
        else ab = final ? 1 : smooth(3.4, 3.8, c) * (1 - smooth(5.6, 6.4, c));
        ctx.globalAlpha = 1;
        roundRect(r.x, r.y, r.w, r.h, Math.min(18, r.w * 0.12));
        ctx.fillStyle = "rgba(255, 255, 255, .03)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255, 255, 255, .16)";
        ctx.stroke();
        if (ab > 0.01) {
          ctx.globalAlpha = ab;
          ctx.strokeStyle = "#9e97cf";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        // A dot hits the wall: a short light, the wall holds.
        s.hits = s.hits.filter(function (h) { return clock - h.t < 0.6; });
        s.hits.forEach(function (h) {
          const e = (clock - h.t) / 0.6;
          ctx.globalAlpha = 0.5 * (1 - e);
          ctx.strokeStyle = "#f0edf8";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (h.v) { ctx.moveTo(h.x, h.y - 6); ctx.lineTo(h.x, h.y + 6); } else { ctx.moveTo(h.x - 6, h.y); ctx.lineTo(h.x + 6, h.y); }
          ctx.stroke();
        });
        ctx.fillStyle = "#e6e3f2";
        s.dots.forEach(function (d) {
          ctx.globalAlpha = d.a;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        });
        // Labels
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#f0edf8";
        ctx.font = "500 12px Geist, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText("Site " + s.id, r.x + 12, r.y + 20);
        ctx.fillStyle = "#9e9ab3";
        ctx.font = "400 11px Geist, system-ui, sans-serif";
        if (s.wide) {
          ctx.textAlign = "right";
          ctx.fillText("données brutes", r.x + r.w - 12, r.y + 20);
        } else ctx.fillText("données brutes", r.x + 12, r.y + 35);
      });

      // The rule: born inside site A, out through the wall, then to B and C.
      const A = sites[0].rect;
      const centerA = [A.x + A.w * 0.5, A.y + A.h * 0.55];
      if (final) {
        ways.forEach(function (r) { const q = wayPoint(r, 0.55); capsule(q[0], q[1], 1, 1); });
      } else if (c < 1.6) {
        const grow = smooth(0, 0.7, c);
        const u = smooth(0.8, 1.6, c);
        const x = centerA[0] + (A.x + A.w - centerA[0]) * u;
        const y = centerA[1] + (A.y + A.h * 0.5 - centerA[1]) * u;
        capsule(x, y, grow, 0.5 + 0.5 * grow);
      } else if (c < 3.4) {
        const u = easeInOut(clamp((c - 1.6) / 1.8));
        ways.forEach(function (r) { const q = wayPoint(r, u); capsule(q[0], q[1], 1, 1); });
      } else if (c < 4.2) {
        const u = clamp((c - 3.4) / 0.8);
        sites.slice(1).forEach(function (s) {
          const r = s.rect;
          const x = r.x + (r.w * 0.5) * easeOut(u);
          const y = r.y + r.h * 0.5 + (r.h * 0.08) * u;
          capsule(x, y, 1 - smooth(0.55, 1, u), 1 - 0.4 * u);
        });
      }
      ctx.globalAlpha = 1;
    }

    const p = part({
      draw: function (clock, dt) { draw(clock, dt, false); },
      rest: function () { draw(0, 0, true); },
      resize: resize
    });
    resize();
    watch(p, box);
    // The labels use Geist: draw again when the font is ready.
    if (doc.fonts) doc.fonts.ready.then(function () { if (!moving()) settle(p); }, function () { /* no web font: the first drawing stays */ });
    return p;
  }

  // ===== Closing: the particle wave of the home page (same shape as reseau.js wave()) =====
  // The color of a wave dot (index in COLORS): light on the top rows in the middle, else by place from left to right.
  function waveColor(u, j, env) {
    if (j < 2 && env > 0.7) return 4;
    if (u < 0.36) return 0;
    if (u < 0.58) return 1;
    return u < 0.74 ? 2 : 3;
  }

  function closingWave() {
    const canvas = doc.querySelector(".closing-wave");
    if (!canvas || !canvas.getContext) return null;
    const ctx = canvas.getContext("2d");
    const COLORS = ["#5fd0e8", "#9270d6", "#9e97cf", "#5852b2", "#f0edf8"];
    let W = 1, H = 1, dpr = 1, dots = [], scale = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      const size = fit(canvas, r.width, r.height);
      W = size.W; H = size.H; dpr = size.dpr;
      scale = clamp(W / 1048, 0.55, 1.5);
      const cols = Math.round(clamp(W / 9.5, 56, 180)), rows = 14;
      dots = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const u = i / (cols - 1);
          const env = Math.exp(-Math.pow((u - 0.5) / 0.24, 2));
          if (env < 0.08) continue;
          dots.push({ u: u, j: j, env: env, r: (0.5 + env * 1.2) * (1 - j / (rows * 2)), k: waveColor(u, j, env) });
        }
      }
    }
    function draw(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const breath = 1 + 0.06 * Math.sin(t * 0.7);
      COLORS.forEach(function (c, k) {
        ctx.fillStyle = c;
        ctx.beginPath();
        dots.forEach(function (d) {
          if (d.k !== k) return;
          const env = d.env * breath;
          const r = d.r * scale;
          const x = d.u * W + Math.sin(d.j * 0.5 + t * 0.5) * 10 * scale;
          const y = H * 0.86 - env * H * 0.62 - Math.sin(d.u * 15 + d.j * 0.34 - t) * H * 0.08 * env + d.j * H * 0.026 * env;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        });
        ctx.fill();
      });
    }
    const p = part({
      draw: function (clock) { draw(clock * 0.9); },
      rest: function () { draw(0); },
      resize: resize
    });
    resize();
    watch(p, canvas);
    return p;
  }

  // ===== Norms: a slow marquee (copies of the list, hidden from screen readers) =====
  function marquee() {
    const box = doc.querySelector(".marquee");
    const track = box && box.querySelector(".marquee-track");
    const first = track && track.querySelector(".chips");
    if (!first) return function () {};
    let copies = [];
    let width = -1;
    function setup(force) {
      // Same width and same mode: nothing to do (phones send resize events while scrolling).
      const mode = reduced() ? "still" : "run";
      if (force !== true && width === window.innerWidth && box.dataset.mode === mode) return;
      width = window.innerWidth;
      box.dataset.mode = mode;
      copies.forEach(function (c) { c.remove(); });
      copies = [];
      // Paused by the button: the marquee keeps its place and only stops (see .motion-paused).
      box.classList.toggle("run", !reduced());
      if (reduced()) return;
      // Enough copies to fill twice the width: the track then moves by half its width, seamless.
      const one = first.getBoundingClientRect().width || 1;
      const need = Math.max(1, Math.ceil(window.innerWidth / one)) * 2;
      for (let i = 1; i < need; i++) {
        const c = first.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        c.setAttribute("inert", "");
        track.append(c);
        copies.push(c);
      }
    }
    setup();
    return setup;
  }

  // ===== Pause button and motion changes =====
  const toggle = doc.querySelector(".motion-toggle");
  let all = [];
  let marqueeSetup = function () { /* the marquee section below sets the real function */ };
  let howPart = null;
  function applyMotion(fromUser) {
    root.classList.toggle("motion-paused", paused);
    if (toggle) {
      // The button names its action: pause, or play again.
      const label = paused ? "Relancer les animations" : "Mettre les animations en pause";
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
      toggle.classList.toggle("is-paused", paused);
    }
    if (howPart && howPart.relayout && !fromUser) howPart.relayout();
    if (!moving()) {
      all.forEach(function (p) {
        if (p === howPart) {
          if (fromUser && p.pause) {
            p.pause();
          } else {
            p.rest();
          }
          return;
        }
        if (fromUser && !reduced() && p.clock > 0) return; // pause: keep the frozen frame
        settle(p);
      });
    }
    kick();
  }
  if (toggle) {
    toggle.addEventListener("click", function () {
      paused = !paused;
      try { window.localStorage.setItem(PAUSE_KEY, paused ? "1" : ""); } catch (e) { /* memory only */ }
      applyMotion(true);
    });
  }
  still.addEventListener("change", function () {
    marqueeSetup();
    applyMotion(false);
    if (reduced()) doc.querySelectorAll("[data-reveal]").forEach(function (n) { n.classList.add("in"); });
  });

  // ===== Scroll and resize =====
  let scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(function () {
      scrollQueued = false;
      barFrame();
      if (howPart) howPart.scroll();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  function resizeAll() {
    all.forEach(function (p) {
      if (p.resize) p.resize();
      if (!moving()) settle(p);
    });
    barFrame();
  }
  let resizeQueued = false;
  function onResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    window.requestAnimationFrame(function () { resizeQueued = false; resizeAll(); });
  }

  // ===== Start =====
  buttons();
  reveals();
  statCount();
  const hero = heroNetwork();
  howPart = howSection() || null;
  const agents = agentsFigure();
  const data = dataFlow();
  const wave = closingWave();
  all = [hero, howPart, agents, data, wave].filter(Boolean);
  marqueeSetup = marquee();
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(onResize);
    [doc.querySelector(".hero"), doc.querySelector(".hero-text"), doc.querySelector(".agents-figure"), doc.querySelector(".data-figure"), doc.querySelector(".closing-wave")]
      .forEach(function (n) { if (n) ro.observe(n); });
  } else window.addEventListener("resize", onResize);
  window.addEventListener("resize", function () { marqueeSetup(); });
  if (doc.fonts) doc.fonts.ready.then(function () { onResize(); marqueeSetup(true); }, function () { /* no web font: the first layout stays */ });
  applyMotion(false);
  barFrame();

  return {
    // For checks in a console: is the page moving, which parts run now, and who serves the page.
    state: function () {
      return { moving: moving(), paused: paused, reduced: reduced(), running: parts.filter(function (p) { return p.visible; }).length, host: host, drawn: drawn };
    }
  };
})();
