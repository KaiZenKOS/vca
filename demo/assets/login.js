// Login page: three ways in.
// 1. Clerk: an e-mail code, no password. The Worker gives the public Clerk key (GET /auth/config). This file
//    loads clerk-js from the Frontend API host of that key (no inline script; the Worker relaxes the CSP of
//    this page only), mounts the SignIn box, then sends the Clerk session token once to POST /auth/clerk.
//    The Worker checks it and sets OUR session cookie. Clerk tokens are not used after that.
// 2. « Tester sans compte »: a plain form, POST /auth/guest (a private demo network for 2 h).
// 3. « Accès équipe »: the team e-mail and password, a plain form, POST /auth/login.
// The Worker answers GET /login itself: a person with a session goes on to "next" (303), and the page
// gets <body data-auth="on"> when sign-in is ready ("off" when it is not configured).
// Also: the message of the URL (?error=), "next", the password button, a calm field of dots behind the card.
(function () {
  "use strict";
  const params = new URLSearchParams(window.location.search);
  const msg = document.getElementById("msg");
  const fields = document.getElementById("fields");
  const team = document.getElementById("team");
  const teamMsg = document.getElementById("team-msg");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const submit = document.getElementById("submit");
  const reveal = document.getElementById("reveal");
  const guestForm = document.getElementById("guest");
  const guestGo = document.getElementById("guest-go");
  const clerkBlock = document.getElementById("clerk");
  const clerkBox = document.getElementById("clerk-box");
  const clerkWait = document.getElementById("clerk-wait");
  const or = document.getElementById("or");
  const SVG = "http://www.w3.org/2000/svg";
  const ERRORS = {
    1: "E-mail ou mot de passe incorrect.",
    2: "Trop d’essais. Attendez une minute.",
    3: "Ce QR code n’est plus valable. Demandez-en un nouveau.",
    4: "Accès équipe indisponible : les comptes ne sont pas configurés."
  };
  const OFF = "Connexion indisponible : les comptes ne sont pas configurés.";
  const CLERK_FAIL = "La connexion par e-mail n’a pas marché. Réessayez, ou testez sans compte.";
  const ready = document.body.dataset.auth === "on";
  // Static host (no Worker): gate.js keeps a browser pass. No server checks it: see gate.js.
  const gate = !ready && window.SynesisGate;
  const here = window.location.pathname;

  // A local path only, same rule as the server (safeNext in engine/src/auth.js).
  function safeNext(next) {
    if (typeof next !== "string" || next.length > 512 || !next.startsWith("/")) return "/";
    // Backslash, white space, control characters. \s already has \x09-\x0d, so the ranges skip them.
    if (/^\/[/\\]/.test(next) || /[\\\s\x00-\x08\x0e-\x1f\x7f]/.test(next) || /^\/auth(\/|$)/.test(next)) return "/";
    try {
      if (new URL(next, window.location.origin).origin !== window.location.origin) return "/";
    } catch (e) { return "/"; }
    return next;
  }
  const next = safeNext(params.get("next"));
  document.getElementById("next").value = next === "/" ? "" : next;

  // A round icon and a short text. "alarm" = red (an error), else neutral.
  function show(text, tone, box) {
    const target = box || msg;
    const icon = document.createElement("span");
    icon.className = "pill-icon";
    icon.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", tone === "alarm" ? "M12 7v6M12 16.6v.1" : "M12 11v6M12 7.4v.1");
    svg.append(path);
    icon.append(svg);
    const words = document.createElement("span");
    words.textContent = text;
    target.replaceChildren(icon, words);
    target.className = "login-msg" + (tone ? " " + tone : "");
    target.hidden = false;
  }

  const error = params.get("error");
  if (Object.prototype.hasOwnProperty.call(ERRORS, error)) {
    show(ERRORS[error], "alarm");
    if (error === "1" || error === "4") team.open = true;
    if (error === "1") {
      [email, password].forEach(function (input) {
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", "msg");
        input.addEventListener("input", function () { input.removeAttribute("aria-invalid"); }, { once: true });
      });
    }
  } else if (params.get("out") === "1") {
    show("Vous êtes déconnecté.", "");
  }

  // No sign-in service: "off" (SESSION_SECRET missing), or no mark at all (static host without the Worker).
  // On a static host with gate.js, Clerk and the guest button work in the browser (see gate.js); team accounts do not.
  if (!ready && !gate) {
    show(OFF, "");
    fields.disabled = true;
    guestGo.disabled = true;
  } else if (!ready) {
    fields.disabled = true;
  }

  // The team form gets the focus when it opens.
  team.addEventListener("toggle", function () { if (team.open && !fields.disabled) email.focus(); });

  // Show or hide the password. The field is hidden again before it is sent.
  reveal.hidden = false;
  reveal.addEventListener("click", function () {
    const shown = password.type === "text";
    password.type = shown ? "password" : "text";
    reveal.setAttribute("aria-pressed", shown ? "false" : "true");
    password.focus();
  });

  // After the browser has taken the form: no second click.
  function busy(button, text) {
    button.textContent = text;
    setTimeout(function () { button.disabled = true; }, 0);
  }
  document.getElementById("form").addEventListener("submit", function () {
    password.type = "password";
    reveal.setAttribute("aria-pressed", "false");
    busy(submit, "Connexion…");
  });
  guestForm.addEventListener("submit", function (e) {
    busy(guestGo, "Création du réseau…");
    if (!gate) return; // the Worker takes the form
    e.preventDefault();
    gate.grant("guest", "Testeur invité", 2);
    window.location.replace(next !== "/" ? next : "index.html?tour=1");
  });
  // Back to this page from the history: the buttons work again.
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    submit.disabled = false;
    submit.textContent = "Se connecter";
    guestGo.disabled = false;
    guestGo.textContent = "Tester sans compte";
  });

  // ----- What the Worker offers: Clerk key, team accounts -----
  if (ready && window.fetch) {
    fetch("/auth/config", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (cfg) {
        if (!cfg) return;
        if (cfg.team === false) {
          show(ERRORS[4], "", teamMsg);
          [email, password, submit].forEach(function (input) { input.disabled = true; });
        }
        if (typeof cfg.clerkPublishableKey === "string") startClerk(cfg.clerkPublishableKey);
      }, function () { /* the guest and team forms still work */ });
  }

  // ----- Static host: Clerk key from GET /api/config (Vercel environment variable, demo/api/config.js),
  // else from assets/config.js (a host without functions). No team accounts (they need the server). -----
  if (gate) {
    team.hidden = true;
    if (params.get("out") === "1") gate.clear();
    const local = window.SYNESIS_CONFIG && window.SYNESIS_CONFIG.clerkPublishableKey;
    fetch("/api/config", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (cfg) {
        const key = cfg && typeof cfg.clerkPublishableKey === "string" ? cfg.clerkPublishableKey : local;
        if (typeof key === "string" && key) startClerk(key);
      }, function () { /* no key: the Clerk box stays hidden */ });
  }

  // ----- Clerk (e-mail code) -----
  // The Frontend API host is in the publishable key: "pk_test_" + base64(host + "$").
  function clerkHost(key) {
    const m = /^pk_(test|live)_([A-Za-z0-9+/_-]+={0,2})$/.exec(key);
    if (!m) return null;
    let text = "";
    try { text = window.atob(m[2].replace(/-/g, "+").replace(/_/g, "/")); } catch (e) { return null; }
    const host = text.slice(0, -1);
    return text.endsWith("$") && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) ? host : null;
  }

  function loadScript(src, attrs) {
    return new Promise(function (resolve, reject) {
      const tag = document.createElement("script");
      tag.src = src;
      tag.async = false; // keep the order: the UI first, then clerk-js
      tag.crossOrigin = "anonymous";
      Object.keys(attrs || {}).forEach(function (k) { tag.setAttribute(k, attrs[k]); });
      tag.onload = resolve;
      tag.onerror = function () { reject(new Error("script " + src)); };
      document.head.append(tag);
    });
  }

  // Same tokens as styles.css (dark glass, violet accent, Geist).
  const APPEARANCE = {
    variables: {
      colorPrimary: "#f0edf8",
      colorPrimaryForeground: "#060507",
      colorTextOnPrimaryBackground: "#060507",
      colorBackground: "#0d0c12",
      colorForeground: "#f0edf8",
      colorText: "#f0edf8",
      colorMutedForeground: "#a19db0",
      colorTextSecondary: "#a19db0",
      colorInput: "#0b0a10",
      colorInputBackground: "#0b0a10",
      colorInputForeground: "#f0edf8",
      colorInputText: "#f0edf8",
      colorNeutral: "#f0edf8",
      colorDanger: "#fb7185",
      colorSuccess: "#9e97cf",
      colorRing: "#9e97cf",
      borderRadius: "16px",
      fontFamily: "Geist, system-ui, sans-serif",
      fontSize: "14px"
    },
    elements: {
      rootBox: { width: "100%" },
      // A small inner margin: the focus ring and the label are not cut at the edges.
      cardBox: { width: "calc(100% + 8px)", maxWidth: "none", margin: "0 -4px", overflow: "visible", boxShadow: "none", border: "0", background: "transparent" },
      card: { width: "100%", padding: "4px", boxShadow: "none", border: "0", background: "transparent", overflow: "visible" },
      header: { alignItems: "flex-start", textAlign: "left" },
      headerTitle: { fontSize: "15px", fontWeight: "500", textAlign: "left" },
      headerSubtitle: { color: "#a19db0", textAlign: "left" },
      footer: { background: "transparent" },
      formButtonPrimary: { minHeight: "48px", borderRadius: "99px", fontSize: "14px", fontWeight: "500", boxShadow: "0 0 32px rgba(158, 151, 207, .35)" },
      formFieldInput: { minHeight: "48px", fontSize: "16px", borderColor: "rgba(255, 255, 255, .16)" }
    }
  };

  // French words for the e-mail code steps (the Clerk French pack needs a bundler; unknown keys are ignored).
  const FRENCH = {
    locale: "fr-FR",
    formButtonPrimary: "Continuer",
    formFieldLabel__emailAddress: "E-mail",
    formFieldLabel__emailAddress_username: "E-mail",
    formFieldInputPlaceholder__emailAddress: "vous@exemple.fr",
    formFieldInputPlaceholder__emailAddress_username: "vous@exemple.fr",
    formFieldLabel__code: "Code",
    backButton: "Retour",
    signIn: {
      start: { title: "Recevoir un code", titleCombined: "Recevoir un code", subtitle: "Un code arrive dans votre boîte. Pas de mot de passe.", subtitleCombined: "Un code arrive dans votre boîte. Pas de mot de passe." },
      emailCode: { title: "Regardez vos e-mails", subtitle: "Entrez le code reçu.", formTitle: "Code de vérification", resendButton: "Pas de code ? Renvoyer" }
    },
    signUp: {
      start: { title: "Recevoir un code", subtitle: "Un code arrive dans votre boîte. Pas de mot de passe.", actionText: "Déjà un compte ?", actionLink: "Se connecter" },
      emailCode: { title: "Regardez vos e-mails", subtitle: "Entrez le code reçu.", formTitle: "Code de vérification", formSubtitle: "Entrez le code reçu par e-mail.", resendButton: "Pas de code ? Renvoyer" },
      continue: { title: "Encore une étape", subtitle: "Complétez puis continuez.", actionText: "Déjà un compte ?", actionLink: "Se connecter" }
    },
    unstable__errors: {
      form_identifier_not_found: "Aucun compte avec cet e-mail.",
      form_code_incorrect: "Code incorrect.",
      form_param_format_invalid__email_address: "Cet e-mail n’est pas valide."
    }
  };

  let exchanging = false;

  // Clerk session -> our session: POST /auth/clerk with the short Clerk token, then go to "next".
  function exchange(clerk) {
    if (exchanging || !clerk.session) return;
    exchanging = true;
    // The SignIn box gives its place to a short wait line.
    try { clerk.unmountSignIn(clerkBox); } catch (e) { /* not mounted */ }
    clerkWait.textContent = "Connexion…";
    clerkBox.replaceChildren(clerkWait);
    clerkBox.setAttribute("aria-busy", "true");
    const user = clerk.user;
    const mail = user && user.primaryEmailAddress ? user.primaryEmailAddress.emailAddress : "";
    if (gate) {
      // Static host: no server to check the Clerk token. A browser pass for 12 h, then the app.
      gate.grant("clerk", mail, 12);
      window.location.replace(next !== "/" ? next : "index.html");
      return;
    }
    clerk.session.getToken()
      .then(function (token) {
        if (!token) throw new Error("no token");
        return fetch("/auth/clerk", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ token: token, email: mail, next: next })
        });
      })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (out) {
        if (!out || !out.ok) throw new Error("refused");
        window.location.replace(safeNext(out.next));
      })
      .catch(function () {
        exchanging = false;
        show(CLERK_FAIL, "alarm");
        // End the Clerk session, so the box asks for the e-mail again.
        clerk.signOut().then(function () { mount(clerk); }, function () { /* the guest form still works */ });
      });
  }

  function mount(clerk) {
    try { clerk.unmountSignIn(clerkBox); } catch (e) { /* not mounted */ }
    clerkBox.replaceChildren();
    clerkBox.setAttribute("aria-busy", "false");
    clerk.mountSignIn(clerkBox, { routing: "virtual", withSignUp: true, forceRedirectUrl: here, appearance: APPEARANCE, localization: FRENCH });
  }

  function clerkFailed() {
    clerkBlock.hidden = true;
    or.hidden = true;
    guestGo.className = "btn";
  }

  function startClerk(key) {
    const host = clerkHost(key);
    if (!host) return;
    clerkBlock.hidden = false;
    or.hidden = false;
    guestGo.className = "btn-ghost";
    const base = "https://" + host + "/npm/";
    Promise.all([
      loadScript(base + "@clerk/ui@1/dist/ui.browser.js"),
      loadScript(base + "@clerk/clerk-js@6/dist/clerk.browser.js", { "data-clerk-publishable-key": key })
    ]).then(function () {
      const clerk = window.Clerk;
      if (!clerk) throw new Error("no Clerk");
      // Navigation asked by Clerk after the sign-in: we open our session instead (no page change).
      const go = function () { if (clerk.session) exchange(clerk); };
      // telemetry: false: no call to Clerk telemetry (privacy, and our CSP allows only the hosts of the CSP guide).
      return clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor }, routerPush: go, routerReplace: go, appearance: APPEARANCE, localization: FRENCH, telemetry: false })
        .then(function () {
          // After « Se déconnecter » of a Clerk user: end the Clerk session too.
          if (params.get("out") === "1" && clerk.session) return clerk.signOut().then(function () { return clerk; });
          return clerk;
        });
    }).then(function (clerk) {
      if (params.get("out") === "1") window.history.replaceState(null, "", here + (next !== "/" ? "?next=" + encodeURIComponent(next) : ""));
      clerk.addListener(function (e) { if (e.session) exchange(clerk); });
      if (clerk.session) exchange(clerk); // still signed in at Clerk: no new code needed
      else mount(clerk);
    }).catch(function () { clerkFailed(); });
  }

  // ----- Field of dots: the same wave as the home page, low behind the card. -----
  // It moves slowly. With reduced motion it is drawn once and stays still.
  const canvas = document.getElementById("field");
  const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!ctx) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = ["#5fd0e8", "#9270d6", "#9e97cf", "#5852b2", "#f0edf8"];
  const ROWS = 14;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let dots = [];
  let running = false;
  let shownAt = 0;

  // Color of a dot (index in COLORS): bright top rows in the middle, else by place from left to right.
  function colorIndex(u, j, env) {
    if (j < 2 && env > 0.7) return 4;
    if (u < 0.36) return 0;
    if (u < 0.58) return 1;
    return u < 0.74 ? 2 : 3;
  }

  function build() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const cols = Math.max(40, Math.min(160, Math.round(w / 11)));
    dots = [];
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const env = Math.exp(-Math.pow((u - 0.5) / 0.26, 2));
        if (env < 0.06) continue;
        dots.push({ u: u, j: j, env: env, r: (0.5 + env * 1.2) * (1 - j / (ROWS * 2)), k: colorIndex(u, j, env) });
      }
    }
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const band = Math.min(h * 0.42, 360);
    const base = h + band * 0.02;
    const breath = 1 + 0.06 * Math.sin(t * 0.7);
    ctx.globalAlpha = 0.8;
    COLORS.forEach(function (color, k) {
      ctx.fillStyle = color;
      ctx.beginPath();
      dots.forEach(function (d) {
        if (d.k !== k) return;
        const env = d.env * breath;
        const x = d.u * w + Math.sin(d.j * 0.5 + t * 0.5) * 10;
        const y = base - env * band * 0.62 - Math.sin(d.u * 15 + d.j * 0.34 - t) * band * 0.08 * env + d.j * band * 0.03 * env;
        ctx.moveTo(x + d.r, y);
        ctx.arc(x, y, d.r, 0, Math.PI * 2);
      });
      ctx.fill();
    });
  }

  function loop(now) {
    if (!running) return;
    shownAt = now / 1000 * 0.6;
    draw(shownAt);
    requestAnimationFrame(loop);
  }

  function start() {
    if (running || still.matches || document.hidden) return;
    running = true;
    requestAnimationFrame(loop);
  }

  function stop() { running = false; }

  build();
  draw(0);
  start();
  let resizing = false;
  window.addEventListener("resize", function () {
    if (resizing) return;
    resizing = true;
    requestAnimationFrame(function () {
      resizing = false;
      build();
      draw(still.matches ? 0 : shownAt);
    });
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  still.addEventListener("change", function () {
    if (still.matches) { stop(); draw(0); } else start();
  });
})();
