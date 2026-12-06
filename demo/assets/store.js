// Shared demo state between pages: drifts, tickets, shared antibodies.
// Uses localStorage when the browser allows it; otherwise the state lives in memory
// for the current page only. Never stores personal data.
(function (root) {
  "use strict";
  const data = root.SYNESIS_DATA || require("./data.js");
  const engine = root.SynesisEngine || require("./engine.js");
  // Random scenarios (scenarios.js): the state says which checked variant of the story runs. No scenario = the battle story.
  const scenarios = root.SynesisScenarios || (typeof require === "function" ? require("./scenarios.js") : null);
  const KEY = "synesis-demo-v2";
  const assets = Object.keys(data.tickets);
  // Live demo: one new measure every STEP ms. 20 measures = 48 h, so 1 s is about 5 h (accelerated time).
  const STEP = 500;

  // A 32-bit seed for a random scenario: the crypto random source when it exists (browser, Worker, Node),
  // else the clock (React Native without crypto). Not a secret: it only chooses a demo variant.
  function randomSeed() {
    const c = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    if (c && typeof c.getRandomValues === "function") return c.getRandomValues(new Uint32Array(1))[0];
    return (Date.now() * 2654435761) >>> 0;
  }
  const POINTS = 20;
  // Plant time: 20 measures = 48 h. A loss runs for at most 48 h of plant time (the window on screen).
  const HOURS = 48;
  const HOURS_PER_MS = HOURS / (POINTS * STEP);
  let memory = null;
  // Link to the server engine (optional, see link.js and engine/).
  // offset: server clock minus this clock (ms). external: site agents on the server run the detection,
  // so this store does not open tickets itself. send: called after each human action.
  const link = { offset: 0, external: false, send: null };
  function now() { return Date.now() + link.offset; }
  function tell(action, args) { if (link.send) link.send(action, args); }

  function initial() { return { drifts: {}, tickets: {}, shared: {} }; }

  // Put the data of the state's scenario in SYNESIS_DATA (the battle story when there is none).
  function useScenario(state) {
    if (scenarios) scenarios.apply(state && state.scenario ? state.scenario : null);
    return state;
  }

  function load() {
    if (memory) return memory;
    try {
      const parsed = JSON.parse(root.localStorage.getItem(KEY));
      if (parsed && parsed.drifts && parsed.tickets && parsed.shared) {
        memory = useScenario(parsed);
        return memory;
      }
    } catch (e) { /* storage blocked or empty: use memory */ }
    memory = useScenario(initial());
    return memory;
  }

  function save() {
    try { root.localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* ignore */ }
  }

  function formatMeasure(asset, v) {
    const digits = data.signals[asset].digits === undefined ? 1 : data.signals[asset].digits;
    return v.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + " " + data.tickets[asset].measure.unit;
  }

  // drifts[asset] = time the drift started (ms). Old saved states used "true": full drift.
  function progress(asset) {
    const start = load().drifts[asset];
    if (!start) return 0;
    if (start === true) return POINTS;
    return Math.max(1, Math.min(POINTS, Math.floor((now() - start) / STEP) + 1));
  }

  function series(asset) {
    const t = load().tickets[asset];
    return engine.series(data.signals[asset], progress(asset), t && t.status === "done" ? t.measure : null);
  }

  // Other measures of the asset on the same window (bearing temperature, power...).
  function related(asset) {
    const signal = data.signals[asset];
    const t = load().tickets[asset];
    return (signal.related || []).map(function (r) {
      return Object.assign({}, r, { series: engine.channel(signal, r.key, progress(asset), !!(t && t.status === "done")) });
    });
  }

  // Correlations of the asset measures on the same window, while a drift is open (diagnostic agent).
  function correlations(asset) {
    const signal = data.signals[asset];
    const t = load().tickets[asset];
    const p = progress(asset);
    if (!p || !signal.related || (t && t.status === "done")) return null;
    const pairs = engine.correlate(signal, p);
    return { pairs: pairs, text: engine.deduce(signal, pairs, p), series: engine.series(signal, p) };
  }

  // Knowledge base (no AI) of an asset: part datasheet life, run counter, network experience known by
  // its site, trend forecast while a drift is open. A replaced part (ticket closed and confirmed) restarts at 0 h.
  function knowledge(asset) {
    const signal = data.signals[asset];
    if (!signal.component) return null;
    const t = load().tickets[asset];
    const renewed = !!t && t.status === "done" && !t.rejected;
    const kb = engine.knowledge(signal, progress(asset), knowsRule(signal), renewed);
    kb.renewed = renewed;
    kb.open = !!t && t.status !== "done";
    // The experience comes from another plant, except on the site that learned it.
    kb.ownLesson = !!kb.experience && data.tickets[asset].antibody.id === kb.experience.antibody;
    return kb;
  }

  // The site of this signal can use the antibody rule of this signal.
  function knowsRule(signal) {
    return !!signal.learn && knows(signal.site, signal.learn);
  }

  // All antibodies: the base ones, plus one for each ticket closed with a confirmed cause.
  function antibodies() {
    const s = load();
    const created = assets.filter(function (a) {
      const t = s.tickets[a];
      return t && t.status === "done" && !t.rejected;
    }).sort(function (a, b) { return s.tickets[b].closedAt - s.tickets[a].closedAt; }).map(function (a) {
      const tpl = data.tickets[a];
      const ab = tpl.antibody;
      const site = data.signals[a].site;
      const shared = !!s.shared[ab.id];
      return {
        id: ab.id, origin: site, title: ab.title, signal: ab.signal, action: ab.action,
        result: ab.resultLabel + " " + formatMeasure(a, s.tickets[a].measure),
        validatedBy: "technicien, site " + site, isNew: true, shared: shared,
        sharedTo: shared ? data.sites.map(function (x) { return x.id; }).filter(function (x) { return x !== site; }) : []
      };
    });
    return created.concat(data.baseAntibodies.map(function (a) { return Object.assign({ shared: true }, a); }));
  }

  function knows(site, antibodyId) {
    return antibodies().some(function (a) {
      return a.id === antibodyId && (a.origin === site || a.sharedTo.indexOf(site) !== -1);
    });
  }

  // Run the detection rules on every signal. A rule that fires opens a ticket once.
  // Returns true when a new ticket was opened.
  function sync() {
    if (link.external) return false;
    const s = load();
    let opened = false;
    assets.forEach(function (a) {
      if (s.tickets[a] || !s.drifts[a]) return;
      const signal = data.signals[a];
      const rule = engine.detect(signal, progress(a), knowsRule(signal));
      if (rule) {
        const last = series(a);
        s.tickets[a] = { status: "new", rule: rule, openedAt: now(), value: last[last.length - 1] };
        opened = true;
      }
    });
    return opened;
  }

  function tickets() {
    const s = load();
    return assets.filter(function (a) { return s.tickets[a]; }).map(function (a) {
      const tpl = data.tickets[a];
      const t = s.tickets[a];
      const signal = data.signals[a];
      return Object.assign({}, tpl, t, {
        asset: a, site: signal.site, signal: signal,
        severity: engine.severity[t.rule] || "alarm"
      });
    }).sort(function (x, y) {
      return (x.status === "done") - (y.status === "done") || y.lossPerHour - x.lossPerHour;
    });
  }

  function ticket(asset) {
    return tickets().find(function (t) { return t.asset === asset; }) || null;
  }

  // Timestamped facts, rebuilt from the state (drift, ticket opened, taken, rejected, closed, shared).
  // The agent dock reads them. Old saved states without a time are placed at 0.
  function history() {
    const s = load();
    const list = [];
    assets.forEach(function (a) {
      const d = s.drifts[a];
      if (typeof d === "number") list.push({ at: d, type: "drift", asset: a });
      const t = s.tickets[a];
      if (!t) return;
      list.push({ at: t.openedAt, type: "open", asset: a, rule: t.rule, value: t.value });
      if (t.takenAt) list.push({ at: t.takenAt, type: "take", asset: a });
      if (t.rejectedAt) list.push({ at: t.rejectedAt, type: "reject", asset: a });
      if (t.status === "done") list.push({ at: t.closedAt, type: "close", asset: a, measure: t.measure, antibody: t.rejected ? null : data.tickets[a].antibody.id });
    });
    Object.keys(s.shared).forEach(function (id) {
      list.push({ at: typeof s.shared[id] === "number" ? s.shared[id] : 0, type: "share", id: id });
    });
    const order = { share: 0, drift: 1, open: 2, take: 3, reject: 4, close: 5 };
    return list.sort(function (x, y) { return x.at - y.at || order[x.type] - order[y.type]; });
  }

  // Plant hours between two times (accelerated time), at most 48 h.
  function plantHours(from, to) {
    return Math.min(HOURS, Math.max(0, to - from) * HOURS_PER_MS);
  }

  // Losses grow while a ticket stays open, in plant time. All amounts are synthetic.
  // rate: euros per plant hour of the losses that still grow.
  // avoided: euros of the avoided-loss ledger with the demo costs (see avoided() and worth() below).
  function losses(when) {
    const at = when || now();
    const byType = Object.assign({}, data.baseLosses);
    let rate = 0;
    tickets().forEach(function (t) {
      const hours = plantHours(t.openedAt, t.status === "done" ? t.closedAt : at);
      byType[t.signal.kind] = (byType[t.signal.kind] || 0) + t.lossPerHour * hours;
      if (t.status !== "done") { if (hours < HOURS) rate += t.lossPerHour; }
    });
    const total = Object.keys(byType).reduce(function (sum, k) { return sum + byType[k]; }, 0);
    const saved = avoided().reduce(function (sum, e) { return sum + worth(e); }, 0);
    return { byType: byType, total: total, avoided: saved, rate: rate };
  }

  // ----- Avoided-loss ledger (data: data.avoidedBefore, data.costs, tickets[asset].avoided) -----
  // One entry per avoided event, in physical terms (no money): what, where, thanks to what, when.
  // 1. The demo tickets closed with a confirmed cause whose template has an "avoided" block
  //    (P-220 protected by antibody AB-017). A rejected cause counts nothing.
  // 2. The events of the 30 days before the demo (synthetic, data.avoidedBefore).
  // Entry: { id, kind, site, machine, title, detail, antibody | rule, from (site of the antibody), days, at, live,
  // and the quantities stop, repair, kwh, soda, parts }. Most recent first.
  function avoided() {
    const s = load();
    const known = antibodies();
    const origin = function (id) { const a = known.find(function (x) { return x.id === id; }); return a ? a.origin : null; };
    const live = assets.filter(function (a) {
      const t = s.tickets[a];
      const block = data.tickets[a].avoided;
      return t && t.status === "done" && !t.rejected && !!block && typeof block === "object";
    }).sort(function (a, b) { return s.tickets[b].closedAt - s.tickets[a].closedAt; }).map(function (a) {
      const signal = data.signals[a];
      const t = s.tickets[a];
      // A rule of severity "prev" is an antibody rule: the site learned it from another site.
      const learned = engine.severity[t.rule] === "prev" && signal.learn ? signal.learn : null;
      return Object.assign({ kind: signal.kind }, data.tickets[a].avoided, {
        id: data.tickets[a].id, site: signal.site, machine: signal.label,
        antibody: learned, rule: learned ? null : t.rule, from: learned ? origin(learned) : null,
        days: 0, at: t.closedAt, live: true
      });
    });
    const before = data.avoidedBefore.map(function (e) {
      return Object.assign({ at: null, live: false, from: e.antibody ? origin(e.antibody) : null }, e);
    });
    return live.concat(before);
  }

  // Money of one avoided event, in whole euros: each quantity times its cost.
  // costs: { stop, repair, kwh, soda, parts } in euros per unit. A missing cost uses the demo value (data.costs).
  // Whole euros per line, so the lines on screen add up to the total.
  function worth(entry, costs) {
    return Math.round(data.costs.reduce(function (sum, c) {
      const price = costs && typeof costs[c.key] === "number" && isFinite(costs[c.key]) ? costs[c.key] : c.value;
      return sum + (entry[c.key] || 0) * price;
    }, 0));
  }
  // ----- End of the avoided-loss ledger -----

  // Server side: a site agent found a drift. Same ticket fields as sync().
  function open(asset, rule, value, at) {
    const s = load();
    if (s.tickets[asset] || !s.drifts[asset]) return false;
    s.tickets[asset] = { status: "new", rule: rule, openedAt: at || now(), value: value };
    save();
    return true;
  }

  const store = {
    STEP: STEP,
    now: now,
    open: open,
    knows: knows,
    // link options: { offset, external, send }
    configure: function (options) { Object.keys(options).forEach(function (k) { link[k] = options[k]; }); },
    // Server agents (instances, times), when the engine runs. Empty in the browser-only mode.
    agents: function () { return load().agents || {}; },
    snapshot: function () { return JSON.parse(JSON.stringify(load())); },
    // Take a full state from the server. Returns false if it is not a valid state.
    restore: function (state) {
      if (!state || typeof state !== "object" || !state.drifts || !state.tickets || !state.shared) return false;
      memory = useScenario(state);
      save();
      return true;
    },
    series: series,
    related: related,
    correlations: correlations,
    knowledge: knowledge,
    formatMeasure: formatMeasure,
    tickets: tickets,
    ticket: ticket,
    antibodies: antibodies,
    losses: losses,
    avoided: avoided,
    worth: worth,
    progress: progress,
    history: history,
    isDrifting: function (asset) { return !!load().drifts[asset]; },
    // Drift measures are still arriving for this asset.
    isLive: function (asset) { const t = load().tickets[asset]; return progress(asset) > 0 && progress(asset) < POINTS && !(t && t.status === "done"); },
    // Start a drift. "instant" skips the live part (tests).
    inject: function (asset, instant) {
      const s = load();
      if (s.drifts[asset]) return;
      s.drifts[asset] = instant ? true : now();
      sync();
      save();
      tell("inject", [asset, !!instant]);
    },
    // Call often (pages do it every 500 ms): new measures arrive, the rules run.
    update: function () {
      const opened = sync();
      if (opened) save();
      return opened;
    },
    take: function (asset) {
      const t = load().tickets[asset];
      if (t && t.status === "new") { t.status = "doing"; t.takenAt = now(); save(); tell("take", [asset]); }
    },
    reject: function (asset) {
      const t = load().tickets[asset];
      if (t && t.status === "doing") { t.rejected = true; t.rejectedAt = now(); save(); tell("reject", [asset]); }
    },
    // The technician gives the measure. A bad measure keeps the ticket open.
    close: function (asset, input) {
      const t = load().tickets[asset];
      if (!t || t.status !== "doing") return { ok: false, error: "Ce ticket n’est pas en cours." };
      const text = String(input).trim().replace(",", ".");
      const value = Number(text);
      const rules = data.tickets[asset].measure;
      if (text === "" || !isFinite(value) || value < 0) return { ok: false, error: "Entrez une mesure, par exemple " + rules.suggested + "." };
      if (value > rules.max) return { ok: false, error: "Mesure encore anormale (limite " + String(rules.max).replace(".", ",") + " " + rules.unit + "). Le ticket reste ouvert." };
      t.status = "done";
      t.measure = value;
      t.closedAt = now();
      save();
      tell("close", [asset, text]);
      return { ok: true, antibody: t.rejected ? null : data.tickets[asset].antibody.id };
    },
    // A human shares an antibody. The receiving sites then apply its rule to their own data.
    share: function (antibodyId) {
      const s = load();
      if (!antibodies().some(function (a) { return a.id === antibodyId && !a.shared; })) return;
      s.shared[antibodyId] = now(); // a time, for the agent log (old states used true)
      // Demo script: P-220 on site B starts the same drift as P-104, live.
      if (antibodyId === "AB-017" && !s.drifts["P-220"]) s.drifts["P-220"] = now();
      sync();
      save();
      tell("share", [antibodyId]);
    },
    // The scenario of this network: { seed, pump, air, ph, silo } (variant numbers), or null for the battle story.
    scenario: function () { return load().scenario || null; },
    // Start a new story with a checked variant picked from the seed (a random seed if none), never the same
    // variants as now when another one exists. The seed and the variant go in the shared state: every screen
    // and the server engine run the same scenario. Returns the scenario.
    // The seed of a new scenario: the crypto random source when it exists (browser, Worker, Node), else the clock.
    randomScenario: function (seed) {
      if (!scenarios) return null;
      let s = seed === undefined || seed === null ? randomSeed() : Number(seed) >>> 0;
      const before = scenarios.key(load().scenario);
      let sc = scenarios.pick(s);
      for (let i = 0; i < 16 && scenarios.key(sc) === before; i++) sc = scenarios.pick(s = (s + 1) >>> 0);
      store.loadScenario(sc);
      return sc;
    },
    // Start a new story with this scenario (null: the battle story). Unknown variants are refused.
    loadScenario: function (sc) {
      const clean = scenarios && sc ? scenarios.valid(sc) : null;
      if (sc && !clean) return false;
      memory = initial();
      if (clean && scenarios.key(clean)) { clean.at = now(); memory.scenario = clean; }
      useScenario(memory);
      save();
      tell("scenario", [memory.scenario || null]);
      return true;
    },
    reset: function () {
      memory = useScenario(initial());
      try { root.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      tell("reset", []);
    },
    // Another tab changed the state: read it again.
    refresh: function () { memory = null; }
  };

  root.SynesisStore = store;
  if (typeof module !== "undefined" && module.exports) module.exports = store;
})(typeof window !== "undefined" ? window : globalThis);
