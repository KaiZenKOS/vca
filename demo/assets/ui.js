// Shared UI helpers: DOM, formats, cards, sensor charts, AI explanation.
window.SynesisUI = (function () {
  "use strict";
  const data = window.SYNESIS_DATA;
  const SVG = "http://www.w3.org/2000/svg";
  const explanations = new Map(); // ticketId -> { state, text, source }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  function reduced() { return still.matches; }

  // Count a number up (or down) to its new value. A running count follows the latest target.
  // "step" is the smallest change worth animating (default 1, for euros).
  function count(node, target, format, ms, step) {
    node._to = target;
    if (node._running) return;
    const from = node._shown === undefined ? 0 : node._shown;
    if (reduced() || Math.abs(target - from) < (step === undefined ? 1 : step)) {
      node._shown = target;
      node.textContent = format(target);
      return;
    }
    node._running = true;
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / (ms || 1400));
      const v = from + (node._to - from) * (1 - Math.pow(1 - p, 3));
      node._shown = p < 1 ? v : node._to;
      node.textContent = format(node._shown);
      if (p < 1 && node.isConnected) requestAnimationFrame(frame);
      else node._running = false;
    }
    requestAnimationFrame(frame);
  }

  // A sensor reading that counts from its value 48 h ago to the value now.
  function reading(signal, series, animate) {
    const node = el("strong", "", value(signal, series[series.length - 1]));
    if (animate) {
      node._shown = series[0];
      node.textContent = value(signal, series[0]);
      count(node, series[series.length - 1], function (v) { return value(signal, v); }, 1800, 0);
    }
    return node;
  }

  // Mark nodes for the entrance animation, one after the other.
  // They move only inside a container with the class "enter".
  function rise(nodes, from) {
    nodes.forEach(function (n, i) {
      if (!n) return;
      n.classList.add("rise");
      n.style.setProperty("--i", (from || 0) + i);
    });
    return nodes;
  }

  function enter(node, on) { node.classList.toggle("enter", !!on); }

  // Play a one-time CSS animation again.
  function flash(node, cls) {
    node.classList.remove(cls);
    node.getBoundingClientRect(); // the reflow starts the CSS animation again
    node.classList.add(cls);
  }

  // Soft light under the pointer on glass cards (mouse and pen only).
  if (window.matchMedia("(hover: hover)").matches) {
    document.addEventListener("pointermove", function (e) {
      const c = e.target.closest && e.target.closest(".card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", (e.clientX - r.left) + "px");
      c.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      const c = e.target.closest && e.target.closest(".card");
      if (c && !c.contains(e.relatedTarget)) c.style.removeProperty("--mx");
    }, { passive: true });
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function svg(tag, attrs) {
    const e = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function button(label, cls, onClick) {
    const b = el("button", cls, label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  function num(v, digits) {
    return v.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function euro(v) { return num(Math.round(v), 0) + " €"; }

  function digits(signal) { return signal.digits === undefined ? 1 : signal.digits; }

  function value(signal, v) { return num(v, digits(signal)) + " " + signal.unit; }

  // A state: a round icon, then its text. No badge box. Color keeps its meaning:
  // red = alarm, violet = antibody (preventive), neutral = normal or to check.
  const STATE_ICONS = {
    alarm: "M12 7v6M12 16.6v.1",
    ab: "M11 20v-5.6L7.2 10.6M13 20v-5.6l3.8-3.8M3.7 8.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0M16.9 8.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0",
    ok: "M7.5 12.5l3 3 6-6.5",
    check: "M3 12.5h3.6l2-4.6 3.2 9 2.2-6.4 1.6 2H21"
  };

  function stateIcon(tone) {
    const box = el("span", "pill-icon");
    const s = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    s.append(svg("path", { d: STATE_ICONS[tone] || STATE_ICONS.check }));
    box.append(s);
    return box;
  }

  function pill(text, tone) {
    const p = el("span", "pill" + (tone ? " " + tone : ""));
    p.append(stateIcon(tone), el("span", "pill-text", text));
    return p;
  }

  function ticketPill(t) {
    if (t.status === "done") return pill("Résolu", "ok");
    if (t.severity === "prev") return pill("Préventif", "ab");
    if (t.severity === "check") return pill("À vérifier", "");
    return pill("Alarme", "alarm");
  }

  function fact(label, text) {
    const f = el("div", "fact");
    f.append(el("span", "fact-label", label), el("span", "", text));
    return f;
  }

  function card(cls) { return el("div", "card" + (cls ? " " + cls : "")); }

  // Round letter badge, then a name and one line under it.
  function who(letter, name, sub, big) {
    const box = el("span", "who");
    const text = el("span");
    text.append(el("strong", "", name), el("small", "", sub));
    box.append(el("span", "avatar" + (big ? " big" : ""), letter), text);
    return box;
  }

  function track(percent) {
    const t = el("div", "track");
    const bar = el("span");
    bar.style.width = percent + "%";
    t.append(bar);
    return t;
  }

  function gauge(label, percent) {
    const box = el("div", "gauge");
    const head = el("div", "gauge-head");
    head.append(el("span", "", label), el("strong", "", percent + " %"));
    box.append(head, track(percent));
    return box;
  }

  let gradients = 0;
  // Fade under a curve. Each SVG needs its own gradient id.
  function area(root, line, width, height) {
    const id = "fill" + (++gradients);
    const defs = svg("defs");
    const grad = svg("linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.append(svg("stop", { offset: 0, "stop-color": "#f0edf8", "stop-opacity": 0.36 }), svg("stop", { offset: 1, "stop-color": "#f0edf8", "stop-opacity": 0 }));
    defs.append(grad);
    root.append(defs, svg("path", { d: line + " L " + width + " " + height + " L 0 " + height + " Z", fill: "url(#" + id + ")", class: "area" }));
  }

  // Sensor curve over 48 h, with the threshold line when the signal has one.
  function chart(signal, series, draw) {
    const w = 600, h = 220, pad = 8;
    const x = function (i) { return i * w / (series.length - 1); };
    const y = function (v) { return h - pad - (v - signal.min) / (signal.max - signal.min) * (h - 2 * pad); };
    const box = el("figure", "chart");
    const root = svg("svg", { viewBox: "0 0 " + w + " " + h, role: "img", class: draw ? "drawing" : "", "aria-label": signal.label + " sur 48 heures, dernière valeur " + value(signal, series[series.length - 1]) });
    const d = series.map(function (v, i) { return (i ? "L " : "M ") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
    area(root, d, w, h);
    // ISO 10816-7 zones (A to D), letters just right of the chart, for the vibration signals.
    if (signal.zones) {
      const edges = [signal.min].concat(signal.zones, [signal.max]);
      signal.zones.forEach(function (z) { root.append(svg("line", { x1: 0, x2: w, y1: y(z), y2: y(z), class: "zone" })); });
      edges.slice(1).forEach(function (top, i) {
        const letter = svg("text", { x: w + 10, y: (y(edges[i]) + y(top)) / 2 + 4, class: "zone-label" });
        letter.textContent = "ABCD"[i];
        root.append(letter);
      });
    }
    if (signal.threshold !== null) {
      root.append(svg("line", { x1: 0, x2: w, y1: y(signal.threshold), y2: y(signal.threshold), class: "threshold" }));
      const label = svg("text", { x: 0, y: y(signal.threshold) - 8, class: "threshold-label" });
      label.textContent = signal.thresholdLabel || "seuil " + value(signal, signal.threshold);
      root.append(label);
    }
    root.append(svg("path", { d: d, class: "curve" + (draw ? " draw" : ""), pathLength: 1 }));
    // The last measure: a point and a slow ring, to show the sensor is live.
    root.append(svg("circle", { cx: w, cy: y(series[series.length - 1]), r: 6, class: "pulse" }));
    root.append(svg("circle", { cx: w, cy: y(series[series.length - 1]), r: 6, class: "point" }));
    const axis = el("figcaption", "chart-axis");
    axis.append(el("span", "", "− 48 h"), el("span", "", "maintenant"));
    box.append(root, axis);
    return box;
  }

  // Small curve without axis. The scale never zooms under 12 % of the sensor range,
  // so a normal signal stays calm. A damaged sensor keeps its sharp jumps.
  function spark(signal, series) {
    const w = 200, h = 48;
    let lo = Math.min(...series), hi = Math.max(...series);
    const floor = (signal.max - signal.min) * 0.12;
    if (hi - lo < floor) { const mid = (hi + lo) / 2; lo = mid - floor / 2; hi = mid + floor / 2; }
    const pts = series.map(function (v, i) { return [i * w / (series.length - 1), h - 4 - (v - lo) / (hi - lo) * (h - 12)]; });
    const d = pts.map(function (p, i) {
      const end = p[0].toFixed(1) + " " + p[1].toFixed(1);
      if (!i) return "M " + end;
      if (signal.kind === "sensor") return "L " + end;
      const q = pts[i - 1], m = ((q[0] + p[0]) / 2).toFixed(1);
      return "C " + m + " " + q[1].toFixed(1) + " " + m + " " + p[1].toFixed(1) + " " + end;
    }).join(" ");
    const root = svg("svg", { viewBox: "0 0 " + w + " " + h, preserveAspectRatio: "none", class: "spark", "aria-hidden": "true" });
    area(root, d, w, h);
    root.append(svg("path", { d: d, class: "curve" }));
    return root;
  }

  // Where the measure comes from: tag, PLC, protocol, address, ISA-95 levels, reference values.
  // The format is real, the values are synthetic. "related": other measures of the asset, now.
  function sources(signal, related) {
    const box = card("sources");
    box.append(el("span", "fact-label", "Sources"));
    const s = signal.source;
    const dl = el("dl", "source-list");
    [["Capteur", s.sensor], ["Automate", s.plc + " · " + s.link], ["Adresse", s.address], ["Niveaux ISA-95", s.levels], ["Référence", s.norm]].forEach(function (x) {
      dl.append(el("dt", "", x[0]), el("dd", x[0] === "Adresse" ? "mono" : "", x[1]));
    });
    box.append(dl);
    (related || []).forEach(function (r) {
      const row = el("div", "related");
      const name = el("span", "related-name");
      name.append(el("span", "small muted", r.tag), el("span", "", r.label));
      row.append(name, el("strong", "", value(r, r.series[r.series.length - 1])), spark(r, r.series));
      box.append(row);
    });
    return box;
  }

  // Field hardware icons: PLC chip, thermometer, gauge, sensor, watch agent.
  const HW_ICONS = {
    plc: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
    temp: "M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0zM12 10v6",
    gauge: "M4.5 16a7.5 7.5 0 1 1 15 0M12 16l3.5-4.5",
    sensor: "M12 13.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 1 0 0 3zM8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8",
    watch: "M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5z",
    bearing: "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 5.6v.1M18.4 12h-.1M12 18.4v-.1M5.6 12h.1"
  };

  function hwIcon(kind) {
    const box = el("span", "hw-icon");
    const s = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    s.append(svg("path", { d: HW_ICONS[kind] }));
    box.append(s);
    return box;
  }

  // Knowledge base card (no AI): machine → part, datasheet life (ISO 281), run counter,
  // anonymized network experience, trend forecast. Every number comes from engine.knowledge().
  // Where the network knowledge of a bearing comes from (knowledge card).
  function networkSource(x, ownLesson) {
    if (!x) return "aucun retour pour ce roulement";
    if (ownLesson) return "leçon de ce site, partagée en " + x.antibody + " sans données brutes";
    return "données anonymisées de " + x.plants + " autre usine, même roulement (" + x.antibody + ")";
  }

  function knowledge(signal, kb) {
    const E = window.SynesisEngine;
    const c = kb.component, l = kb.life, x = kb.experience;
    const box = card("knowledge");
    const head = el("div", "corr-head");
    head.append(el("span", "fact-label", "Base de connaissance · sans IA"), el("span", "small muted", "fiche, compteur, réseau"));
    const path = el("div", "kb-path");
    path.append(hwIcon("bearing"), el("span", "", signal.label + " → " + c.location.toLowerCase() + " → "), el("strong", "", c.part.label.replace("Roulement rigide à billes", "roulement")), el("span", "small muted", c.part.ref));
    // Life bar: 0 → datasheet L10. Marks: watch count and end of life seen on the network.
    const life = el("div", "life");
    const track = el("div", "life-track");
    const pct = function (r) { return Math.min(100, r / l.l10 * 100).toFixed(1) + "%"; };
    const fill = el("span", "life-fill" + (kb.open ? " open" : ""));
    fill.style.width = pct(l.revs);
    track.append(fill);
    if (x) {
      [["watch", x.watchRevs], ["end", x.lifeRevs]].forEach(function (m) {
        const mark = el("span", "life-mark " + m[0]);
        mark.style.left = pct(m[1]);
        track.append(mark);
      });
    }
    const now = el("span", "life-now");
    now.style.left = pct(l.revs);
    track.append(now);
    const scale = el("div", "life-scale");
    scale.append(el("span", "", "0"), el("span", "", "L10 de la fiche · " + E.revsText(l.l10) + " " + E.hoursText(l.l10h)));
    const legend = el("ul", "life-legend");
    const item = function (cls, text) { const li = el("li", ""); li.append(el("span", "life-key " + cls), el("span", "", text)); return li; };
    legend.append(item("now", kb.renewed ? "Roulement neuf · compteur à 0" : "Ce roulement · " + E.revsText(l.revs) + " (" + Math.round(l.used * 100) + " %)"));
    if (x) {
      legend.append(item("watch", "Surveiller dès " + E.revsText(x.watchRevs)), item("end", "Fin de vie vue sur le réseau · " + E.revsText(x.lifeRevs)));
    }
    life.append(track, scale, legend);
    const dl = el("dl", "source-list");
    const row = function (k, v) { dl.append(el("dt", "", k), el("dd", "", v)); };
    row("Fiche", "C = " + E.fr(c.part.C, 1) + " kN, charge " + E.fr(c.load, 1) + " kN, " + E.group(c.rpm) + " tr/min → L10 (ISO 281)");
    row("Compteur", kb.renewed ? "remis à 0 h après le changement du roulement" : E.group(l.hours) + " h de marche depuis le dernier changement");
    row("Réseau", networkSource(x, kb.ownLesson));
    const next = kb.forecast.filter(function (f) { return f.hours !== null && f.hours > 0; }).slice(0, 2);
    const reached = kb.forecast.filter(function (f) { return f.hours === 0; }).pop();
    if (kb.open && (next.length || reached)) {
      const said = { "alarme": "alarme dépassée", "zone D": "zone D atteinte", "arrêt conseillé": "seuil d’arrêt atteint" };
      const parts = (reached ? [said[reached.label]] : []).concat(next.map(function (f) { return f.label + " (" + E.fr(f.level, 1) + " " + signal.unit + ") dans " + E.hoursText(f.hours); }));
      row("Prévision", parts.join(" · ") + " — tendance des 8 dernières mesures, prolongée");
      row("Durée restante", E.hoursText(kb.leftDatasheet) + " selon la fiche" + (kb.leftNetwork !== null ? ", " + E.hoursText(kb.leftNetwork) + " selon le réseau" : ""));
    }
    box.append(head, path, life, dl);
    if (kb.open) {
      const tone = x && !kb.ownLesson ? "ab" : "alarm";
      const verdict = el("p", "kb-verdict " + tone);
      verdict.append(stateIcon(tone), el("span", "", "Palier possiblement en fin de vie précoce par rapport à la fiche technique : " + Math.round(l.used * 100) + " % de la durée L10" +
        (tone === "ab" && kb.tempRise !== null ? ", palier +" + E.fr(kb.tempRise, 1) + " °C sur sa base" : "")));
      box.append(verdict);
    }
    return box;
  }

  // The data path: sensors → PLC → site agent. Only the alert leaves the site.
  function chain(signal, related) {
    const box = el("div", "chain");
    box.setAttribute("aria-label", "Chemin de la mesure : capteurs, automate, agent de veille du site " + signal.site);
    // Sensor tags only: computed values ("Calcul : ...") and MES data are not field sensors.
    const tags = [signal.tag];
    (related || []).forEach(function (r) { if (/^[A-Z]{2}-\d+$/.test(r.tag) && tags.indexOf(r.tag) === -1) tags.push(r.tag); });
    [["sensor", "Capteurs", tags.join(" · ")], ["plc", "Automate", signal.source.short], ["watch", "Agent", "Veille " + signal.site]].forEach(function (n, i) {
      if (i) box.append(el("span", "chain-arrow", "→"));
      const node = el("div", "chain-node");
      const text = el("span", "chain-text");
      text.append(el("span", "chain-label", n[1]), el("span", "", n[2]));
      node.append(hwIcon(n[0]), text);
      box.append(node);
    });
    return box;
  }

  // Scale of a series for the overlay: its own range, never zoomed under 12 % of the sensor range.
  function scale(s, min, max) {
    let lo = Math.min(...s), hi = Math.max(...s);
    const floor = (max - min) * 0.12;
    if (hi - lo < floor) { const mid = (hi + lo) / 2; lo = mid - floor / 2; hi = mid + floor / 2; }
    return function (v) { return (v - lo) / (hi - lo); };
  }

  // Correlation card of the diagnostic agent: the signal and its related measures on one chart
  // (each on its own scale), r for each measure, and what it means. All numbers are computed.
  function correlation(signal, corr) {
    const box = card("correlation");
    const head = el("div", "corr-head");
    head.append(el("span", "fact-label", "Corrélations · Agent Diagnostic"), el("span", "small muted", "20 mesures, 48 h"));
    const w = 600, h = 150, pad = 10;
    const root = svg("svg", { viewBox: "0 0 " + w + " " + h, preserveAspectRatio: "none", class: "overlay", role: "img",
      "aria-label": signal.label + " et " + corr.pairs.map(function (p) { return p.label; }).join(", ") + " sur 48 heures" });
    const lines = [{ s: corr.series, min: signal.min, max: signal.max, cls: "curve" }].concat(corr.pairs.map(function (p, i) {
      return { s: p.series, min: p.min, max: p.max, cls: "curve-" + (i + 2) };
    }));
    lines.slice().reverse().forEach(function (l) {
      const f = scale(l.s, l.min, l.max);
      const d = l.s.map(function (v, i) { return (i ? "L " : "M ") + (i * w / (l.s.length - 1)).toFixed(1) + " " + (h - pad - f(v) * (h - 2 * pad)).toFixed(1); }).join(" ");
      root.append(svg("path", { d: d, class: l.cls }));
    });
    const legend = el("ul", "corr-legend");
    const row = function (cls, tag, label, text, r) {
      const li = el("li", "");
      const name = el("span", "corr-name");
      name.append(el("span", "corr-key " + cls), el("span", "", label), el("span", "small muted", tag));
      li.append(name, el("span", "small muted", text), r === null ? el("span", "corr-r", "") : el("strong", "corr-r", "r = " + fr(r, 2)));
      return li;
    };
    const fr = window.SynesisEngine.fr;
    const fmt = function (x, s) { return fr(s[0], digits(x)) + " → " + fr(s[s.length - 1], digits(x)) + " " + x.unit; };
    legend.append(row("curve", signal.tag, signal.label, fmt(signal, corr.series), null));
    corr.pairs.forEach(function (p, i) { legend.append(row("curve-" + (i + 2), p.tag.replace(/^Calcul : /, ""), p.label, fmt(p, p.series), p.r)); });
    box.append(head, root, legend);
    if (corr.text) {
      const out = el("p", "corr-text");
      out.append(el("span", "fact-label", "Déduction"), el("span", "", corr.text));
      box.append(out);
    }
    return box;
  }

  // POST /api/explain { ticketId }. If the API fails or is not configured,
  // the page shows the pre-written text and labels it as such (never as live AI).
  // A random scenario changes the numbers of a ticket: one explanation per ticket and scenario.
  function scenario() { const st = window.SynesisStore; return st && st.scenario ? st.scenario() : null; }
  function cacheKey(ticketId) { const sc = window.SynesisScenarios; return ticketId + (sc ? "|" + sc.key(scenario()) : ""); }

  async function explain(ticketId, redraw) {
    const key = cacheKey(ticketId);
    explanations.set(key, { state: "loading" });
    redraw();
    let result;
    let refused = ""; // the server got an AI answer but did not keep it (veracity check, demo/assets/facts.js)
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 12000);
    // With the server engine, the diagnostic agent of this ticket answers (see engine/).
    const link = window.SynesisLink;
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The scenario is only variant numbers: the server writes the context from its own texts.
        body: JSON.stringify(link && link.status.mode === "online" ? { ticketId: ticketId, net: link.net } : { ticketId: ticketId, scenario: scenario() }),
        signal: controller.signal
      });
      if (res.status === 422) {
        let why = null;
        try { why = await res.json(); } catch (e) { why = null; }
        refused = why && why.reason === "link" ? "réponse IA écartée : elle contenait un lien" : "réponse IA écartée : chiffre absent des données du ticket";
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      if (!json || typeof json.text !== "string") throw new Error("bad payload");
      result = { state: "ok", text: json.text, source: "Agent Diagnostic · IA " + (json.model || "souveraine") + (json.instance ? " · instance " + json.instance : "") };
    } catch (err) {
      // No AI answer: the agent gives the explanation written for this detection rule.
      // The label says where the text comes from, and never claims it is AI.
      const fb = data.fallbackExplanations[ticketId];
      result = fb
        ? { state: "ok", text: fb, source: "Agent Diagnostic · explication de la règle" + (refused ? " · " + refused : "") }
        : { state: "error", text: "Explication indisponible.", source: "" };
    } finally {
      clearTimeout(timer);
    }
    explanations.set(key, result);
    redraw();
  }

  function explanation(ticketId) {
    const ex = explanations.get(cacheKey(ticketId));
    if (!ex) return null;
    const box = el("div", "explain" + (ex.state === "error" ? " error" : ""));
    box.setAttribute("role", "status");
    if (ex.state === "loading") box.append(el("span", "loading", "Analyse en cours"));
    else {
      if (ex.source) box.append(el("span", "source", ex.source));
      box.append(el("span", "", ex.text));
    }
    return box;
  }

  function explainButton(ticketId, redraw, cls) {
    const b = button("Expliquer la cause", cls || "btn-ghost", function () { explain(ticketId, redraw).catch(function () { /* explain() shows its own error state */ }); });
    const ex = explanations.get(cacheKey(ticketId));
    b.disabled = !!ex && ex.state === "loading";
    return b;
  }

  return { reduced: reduced, count: count, reading: reading, rise: rise, enter: enter, flash: flash, el: el, svg: svg, button: button, num: num, euro: euro, value: value, pill: pill, stateIcon: stateIcon, ticketPill: ticketPill, fact: fact, card: card, who: who, gauge: gauge, track: track, chart: chart, spark: spark, sources: sources, knowledge: knowledge, chain: chain, correlation: correlation, hwIcon: hwIcon, explanation: explanation, explainButton: explainButton };
})();
