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
    void node.offsetWidth;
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

  function pill(text, tone) {
    const p = el("span", "pill" + (tone ? " " + tone : ""));
    if (tone) p.append(el("span", "dot " + tone));
    p.append(document.createTextNode(text));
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
    let lo = Math.min.apply(null, series), hi = Math.max.apply(null, series);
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
    box.append(el("span", "fact-label", "Sources · format réel, valeurs synthétiques"));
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

  // POST /api/explain { ticketId }. If the API fails or is not configured,
  // the page shows the pre-written text and labels it as such (never as live AI).
  async function explain(ticketId, redraw) {
    explanations.set(ticketId, { state: "loading" });
    redraw();
    let result;
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 12000);
    // With the server engine, the diagnostic agent of this ticket answers (see engine/).
    const link = window.SynesisLink;
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(link && link.status.mode === "online" ? { ticketId: ticketId, net: link.net } : { ticketId: ticketId }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      if (!json || typeof json.text !== "string") throw new Error("bad payload");
      result = { state: "ok", text: json.text, source: "Agent Diagnostic · IA " + (json.model || "souveraine") + (json.instance ? " · instance " + json.instance : "") };
    } catch (err) {
      // No AI answer: the agent gives the explanation written for this detection rule.
      // The label says where the text comes from, and never claims it is AI.
      const fb = data.fallbackExplanations[ticketId];
      result = fb
        ? { state: "ok", text: fb, source: "Agent Diagnostic · explication de la règle" }
        : { state: "error", text: "Explication indisponible.", source: "" };
    } finally {
      clearTimeout(timer);
    }
    explanations.set(ticketId, result);
    redraw();
  }

  function explanation(ticketId) {
    const ex = explanations.get(ticketId);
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
    const b = button("Expliquer la cause", cls || "btn-ghost", function () { explain(ticketId, redraw); });
    const ex = explanations.get(ticketId);
    b.disabled = !!ex && ex.state === "loading";
    return b;
  }

  return { reduced: reduced, count: count, reading: reading, rise: rise, enter: enter, flash: flash, el: el, svg: svg, button: button, num: num, euro: euro, value: value, pill: pill, ticketPill: ticketPill, fact: fact, card: card, who: who, gauge: gauge, track: track, chart: chart, spark: spark, sources: sources, explanation: explanation, explainButton: explainButton };
})();
