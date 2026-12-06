// SYNESIS - random scenarios: checked variants of the demo story. All values are SYNTHETIC.
// The rules and their thresholds do not change (engine.js). The machines, the measures and the texts change.
// A scenario is { seed, pump, air, ph, silo }: one variant number per family. 0 = the battle story of data.js,
// which stays the default. pick(seed) chooses the numbers. The scenario is part of the shared state (store.js),
// so every screen of a network and the server engine (engine/src/index.js) use the same variant.
// Each variant was built once from physical ranges, then frozen here. Check: node engine/test/scenarios.test.mjs
// (alert step, correlations, knowledge base, forecast, every number of every text).
// Values and sources: docs/recherche/materiel-simule.md, section 9.
(function (root) {
  "use strict";
  const data = root.SYNESIS_DATA || require("./data.js");

  // The assets of each family. The ids (assets, tickets, antibodies) never change, only their content.
  const FAMILIES = { pump: ["P-104", "P-220"], air: ["C-12"], ph: ["PH-07"], silo: ["IM-03"] };
  const PARTS = ["signals", "tickets", "experience", "fallbackExplanations"];
  // The battle story, as written in data.js. apply(null) puts it back.
  const BATTLE = {};
  PARTS.forEach(function (p) { BATTLE[p] = Object.assign({}, data[p]); });

  function plain(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

  // Variant values over the battle values: objects merge, lists of measures merge by key, the rest is replaced.
  function merge(base, over) {
    if (over === undefined) return base;
    if (Array.isArray(over) && Array.isArray(base) && over.every(function (o) { return plain(o) && o.key; })) {
      return over.map(function (o) { return merge(base.find(function (b) { return plain(b) && b.key === o.key; }), o); });
    }
    if (!plain(over) || !plain(base)) return over;
    const out = Object.assign({}, base);
    Object.keys(over).forEach(function (k) { out[k] = merge(base[k], over[k]); });
    return out;
  }

  // Seeded generator (mulberry32): the same seed gives the same scenario on every screen.
  function random(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A clean scenario, or null. Only known variant numbers pass: the server gets the scenario from a screen.
  function valid(sc) {
    if (!plain(sc)) return null;
    const out = { seed: Number.isInteger(sc.seed) && sc.seed >= 0 && sc.seed <= 4294967295 ? sc.seed : 0 };
    const families = Object.keys(FAMILIES);
    for (let i = 0; i < families.length; i++) {
      const n = sc[families[i]];
      if (!Number.isInteger(n) || n < 0 || n > VARIANTS[families[i]].length) return null;
      out[families[i]] = n;
    }
    return out;
  }

  // One variant in each family, never the battle story. Same seed, same scenario.
  function pick(seed) {
    const s = Number(seed) >>> 0;
    const next = random(s);
    const out = { seed: s };
    Object.keys(FAMILIES).forEach(function (f) { out[f] = 1 + Math.floor(next() * VARIANTS[f].length); });
    return out;
  }

  // "" for the battle story, else the variant numbers ("2.1.1.1").
  function key(sc) {
    const v = valid(sc);
    if (!v) return "";
    const list = Object.keys(FAMILIES).map(function (f) { return v[f]; });
    return list.some(Boolean) ? list.join(".") : "";
  }

  // The demo data of a scenario. Pure: it does not change data.js. One copy per scenario.
  const views = {};
  function view(sc) {
    const k = key(sc);
    if (views[k]) return views[k];
    const v = { key: k, context: {} };
    PARTS.forEach(function (p) { v[p] = Object.assign({}, BATTLE[p]); });
    if (k) {
      const n = valid(sc);
      Object.keys(FAMILIES).forEach(function (f) {
        const x = n[f] ? VARIANTS[f][n[f] - 1] : null;
        if (!x) return;
        Object.keys(x.signals || {}).forEach(function (a) { v.signals[a] = merge(BATTLE.signals[a], x.signals[a]); });
        Object.keys(x.tickets || {}).forEach(function (a) { v.tickets[a] = merge(BATTLE.tickets[a], x.tickets[a]); });
        Object.keys(x.experience || {}).forEach(function (id) { v.experience[id] = merge(BATTLE.experience[id], x.experience[id]); });
        Object.assign(v.fallbackExplanations, x.fallback || {});
        Object.assign(v.context, x.context || {});
      });
      // A pump watches the network experience of its antibody, as learned in this scenario.
      Object.keys(v.signals).forEach(function (a) {
        const s = v.signals[a];
        if (s.watch && v.experience[s.watch.antibody] !== s.watch) v.signals[a] = Object.assign({}, s, { watch: v.experience[s.watch.antibody] });
      });
    }
    views[k] = v;
    return v;
  }

  // Put a scenario in the shared data object that the pages read (SYNESIS_DATA). null: the battle story.
  // Returns true when the data changed.
  let current = "";
  function apply(sc) {
    const k = key(sc);
    if (k === current) return false;
    const v = view(sc);
    PARTS.forEach(function (p) { Object.keys(v[p]).forEach(function (id) { data[p][id] = v[p][id]; }); });
    current = k;
    return true;
  }

  // Text for the AI about a ticket of a variant (server side). null for the battle story: the server keeps its own text.
  function context(ticketId, sc) { return view(sc).context[ticketId] || null; }

  // The machines of a scenario, for a tooltip or a log: "P-112 → P-236 · C-21 · pH-12 · IM-05".
  function machines(sc) {
    const v = view(sc);
    const name = function (a) { return v.signals[a].label.split(" ").pop(); };
    return name("P-104") + " → " + name("P-220") + " · " + name("C-12") + " · " + name("PH-07") + " · " + name("IM-03");
  }

  // <variants> Built once (offline, from physical ranges), then checked. Do not edit a number alone:
  // every text that cites it must change too. Run node engine/test/scenarios.test.mjs after a change.
  // Pumps: same pump model on sites A and B, same bearing as data.js (SKF 6309, C = 55,3 kN), ISO 10816-7 zones and
  // alarm unchanged. lifeRevs = counter of the site A pump at its alarm (4 digits); watchRevs = 85 % of it (3 digits).
  const SKF6309 = data.parts["6309"];
  const VARIANTS = {
    pump: [
      { // 1. P-112 (site A) -> P-236 (site B). 2 poles, 2 950 tr/min, 3,0 kN.
        signals: {
          "P-104": {
            label: "Pompe P-112", tag: "VT-1121A",
            nominal: [1.7, 1.8, 1.6, 1.7, 1.8, 1.7, 1.6, 1.7, 1.8, 1.7, 1.6, 1.7, 1.8, 1.7, 1.7, 1.6, 1.8, 1.7, 1.6, 1.7],
            drift: [1.7, 1.8, 1.7, 1.9, 2.0, 2.2, 2.4, 2.7, 3.1, 3.4, 3.9, 4.3, 4.8, 5.3, 5.6, 6.0, 6.3, 6.6, 6.8, 6.9],
            related: [{ key: "temp", tag: "TT-1122",
              nominal: [58, 59, 58, 58, 59, 58, 59, 58, 58, 59, 58, 59, 58, 58, 59, 58, 59, 58, 58, 59],
              drift: [58, 59, 58, 59, 59, 59, 60, 60, 61, 61, 62, 63, 64, 66, 68, 70, 72, 74, 76, 78] }],
            source: { sensor: "VT-1121A · transmetteur de vibration 4–20 mA HART, palier côté accouplement", address: "ns=3;s=\"DB_P112\".\"VT_1121A\".\"PV\"" },
            component: { part: SKF6309, rpm: 2950, load: 3.0, hours: 19800 }
          },
          "P-220": {
            label: "Pompe P-236", tag: "VT-2361A",
            nominal: [1.8, 1.9, 1.8, 1.8, 1.9, 1.8, 1.7, 1.8, 1.9, 1.8, 1.8, 1.9, 1.8, 1.7, 1.8, 1.9, 1.8, 1.8, 1.9, 1.8],
            drift: [1.8, 1.9, 1.8, 1.9, 2.0, 2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5],
            related: [{ key: "temp", tag: "TT-2362",
              nominal: [60, 60, 61, 60, 60, 61, 60, 60, 61, 60, 60, 61, 60, 60, 61, 60, 60, 61, 60, 60],
              drift: [60, 60, 61, 60, 61, 61, 61, 62, 62, 62, 63, 63, 63, 64, 64, 65, 65, 66, 66, 67] }],
            source: { sensor: "VT-2361A · transmetteur de vibration 4–20 mA, palier côté accouplement", address: "registre de maintien 1236 (float32)" },
            component: { part: SKF6309, rpm: 2950, load: 3.0, hours: 18300 }
          }
        },
        experience: { "AB-017": { lifeRevs: 3.51e9, watchRevs: 2.98e9 } },
        tickets: {
          "P-104": {
            headline: "La pompe P-112 vibre au-delà de l’alarme",
            title: "Pompe P-112 : vibration en zone C",
            proof: "4,8 mm/s : zone C de l’ISO 10816-7 (limite B/C 4,0). Roulement à 56 % de sa durée L10 (fiche) : fin de vie précoce. Palier TT-1122 encore à 64 °C : l’usure se voit en vibration avant la chaleur",
            measure: { suggested: "1,7" },
            antibody: {
              signal: "Roulement 6309 au-delà de 2,98 milliards de tours (seuil du réseau) : vibration +1,0 mm/s et palier +1 °C au-dessus de leur base, encore sous l’alarme",
              resultLabel: "Vibration ramenée de 6,9 à"
            }
          },
          "P-220": {
            title: "Pompe P-236 : roulement 6309 en fin de vie précoce",
            proof: "Roulement à 3,25 milliards de tours, au-delà du seuil du réseau (2,98). Palier TT-2362 +3,5 °C et vibration 3,0 mm/s (+1,1 sur sa base, zone B) : profil AB-017, avant l’alarme",
            measure: { suggested: "1,8" },
            antibody: { signal: "Profil AB-017 reconnu sur P-236 avant l’alarme", resultLabel: "Vibration ramenée de 3,5 à" }
          }
        },
        fallback: {
          "MT-0231": "La vibration de P-112 atteint 4,8 mm/s, en zone C de l’ISO 10816-7 (limite B/C 4,0 mm/s). La base de connaissance donne pour le roulement 6309 une durée L10 de 6,26 milliards de tours ; il en est à 3,51 milliards (56 %) : fin de vie précoce par rapport à la fiche. Le palier est encore à 64 °C : l’usure se voit en vibration avant la chaleur. Action conseillée : remplacer le roulement côté accouplement avant la zone D (6,6 mm/s).",
          "MT-0232": "Une autre usine du réseau a usé un roulement 6309 à 3,51 milliards de tours (données anonymisées, anticorps AB-017). Celui de P-236 en est à 3,25 milliards, au-delà du seuil de surveillance de 2,98. Son palier a pris +3,5 °C et la vibration +1,1 mm/s (3,0 mm/s, encore en zone B) : fin de vie précoce probable par rapport à la fiche (52 % de la L10). Action conseillée : remplacer le roulement au prochain arrêt, avant l’alarme."
        },
        context: {
          "MT-0231": "Site A, pompe centrifuge P-112 (2 pôles, 2 950 tr/min), transmetteur de vibration VT-1121A sur le palier côté accouplement, automate Siemens S7-1500 en OPC UA. La vibration monte et atteint 4,8 mm/s : zone C de l'ISO 10816-7 (limites A/B 2,5, B/C 4,0, C/D 6,6 mm/s), alarme à 4,5 mm/s. La température du palier TT-1122 est encore à 64 °C : l'usure d'un roulement se voit en vibration avant la chaleur. Cause probable : roulement usé côté accouplement. Action proposée : remplacer le roulement au prochain arrêt, avant la zone D.",
          "MT-0232": "Site B, pompe centrifuge P-236 (2 pôles, 2 950 tr/min), transmetteur VT-2361A, automate Schneider M580 en Modbus TCP. Vibration 3,0 mm/s, 1,1 mm/s au-dessus de sa base, encore en zone B de l'ISO 10816-7 et sous l'alarme de 4,5 mm/s. C'est le profil de l'anticorps AB-017 créé sur la pompe P-112 du site A : roulement côté accouplement usé. Action proposée : planifier le remplacement du roulement."
        }
      },
      { // 2. P-131 (site A) -> P-208 (site B). 4 poles, 1 480 tr/min, 4,0 kN.
        signals: {
          "P-104": {
            label: "Pompe P-131", tag: "VT-1311A",
            nominal: [2.3, 2.2, 2.4, 2.3, 2.2, 2.3, 2.4, 2.2, 2.3, 2.3, 2.2, 2.4, 2.3, 2.2, 2.3, 2.4, 2.3, 2.2, 2.3, 2.3],
            drift: [2.3, 2.2, 2.4, 2.3, 2.4, 2.4, 2.6, 2.7, 2.9, 3.0, 3.2, 3.4, 3.7, 4.0, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8],
            related: [{ key: "temp", tag: "TT-1312",
              nominal: [66, 67, 66, 66, 67, 66, 67, 66, 66, 67, 66, 67, 66, 66, 67, 66, 67, 66, 66, 67],
              drift: [66, 67, 66, 67, 67, 67, 68, 68, 69, 69, 70, 70, 71, 72, 73, 74, 75, 77, 79, 81] }],
            source: { sensor: "VT-1311A · transmetteur de vibration 4–20 mA HART, palier côté accouplement", address: "ns=3;s=\"DB_P131\".\"VT_1311A\".\"PV\"" },
            component: { part: SKF6309, rpm: 1480, load: 4.0, hours: 18000 }
          },
          "P-220": {
            label: "Pompe P-208", tag: "VT-2081A",
            nominal: [2.1, 2.0, 2.1, 2.2, 2.1, 2.0, 2.1, 2.1, 2.2, 2.0, 2.1, 2.1, 2.0, 2.2, 2.1, 2.1, 2.0, 2.1, 2.2, 2.1],
            drift: [2.1, 2.1, 2.2, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8, 2.9, 3.0, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.8, 3.9],
            related: [{ key: "temp", tag: "TT-2082",
              nominal: [63, 63, 64, 63, 63, 64, 63, 63, 64, 63, 63, 64, 63, 63, 64, 63, 63, 64, 63, 63],
              drift: [63, 63, 64, 64, 64, 65, 65, 65, 66, 66, 67, 67, 68, 68, 69, 69, 70, 70, 71, 71] }],
            source: { sensor: "VT-2081A · transmetteur de vibration 4–20 mA, palier côté accouplement", address: "registre de maintien 1208 (float32)" },
            component: { part: SKF6309, rpm: 1480, load: 4.0, hours: 16900 }
          }
        },
        experience: { "AB-017": { lifeRevs: 1.602e9, watchRevs: 1.36e9 } },
        tickets: {
          "P-104": {
            headline: "La pompe P-131 vibre au-delà de l’alarme",
            title: "Pompe P-131 : vibration en zone C",
            proof: "4,7 mm/s : zone C de l’ISO 10816-7 (limite B/C 4,0). Roulement à 61 % de sa durée L10 (fiche) : fin de vie précoce. Palier TT-1312 encore à 74 °C : l’usure se voit en vibration avant la chaleur",
            measure: { suggested: "2,3" },
            antibody: {
              signal: "Roulement 6309 au-delà de 1,36 milliard de tours (seuil du réseau) : vibration +1,0 mm/s et palier +1 °C au-dessus de leur base, encore sous l’alarme",
              resultLabel: "Vibration ramenée de 6,8 à"
            }
          },
          "P-220": {
            title: "Pompe P-208 : roulement 6309 en fin de vie précoce",
            proof: "Roulement à 1,50 milliard de tours, au-delà du seuil du réseau (1,36). Palier TT-2082 +3,9 °C et vibration 3,3 mm/s (+1,1 sur sa base, zone B) : profil AB-017, avant l’alarme",
            measure: { suggested: "2,1" },
            antibody: { signal: "Profil AB-017 reconnu sur P-208 avant l’alarme", resultLabel: "Vibration ramenée de 3,9 à" }
          }
        },
        fallback: {
          "MT-0231": "La vibration de P-131 atteint 4,7 mm/s, en zone C de l’ISO 10816-7 (limite B/C 4,0 mm/s). La base de connaissance donne pour le roulement 6309 une durée L10 de 2,64 milliards de tours ; il en est à 1,60 milliard (61 %) : fin de vie précoce par rapport à la fiche. Le palier est encore à 74 °C : l’usure se voit en vibration avant la chaleur. Action conseillée : remplacer le roulement côté accouplement avant la zone D (6,6 mm/s).",
          "MT-0232": "Une autre usine du réseau a usé un roulement 6309 à 1,60 milliard de tours (données anonymisées, anticorps AB-017). Celui de P-208 en est à 1,50 milliard, au-delà du seuil de surveillance de 1,36. Son palier a pris +3,9 °C et la vibration +1,1 mm/s (3,3 mm/s, encore en zone B) : fin de vie précoce probable par rapport à la fiche (57 % de la L10). Action conseillée : remplacer le roulement au prochain arrêt, avant l’alarme."
        },
        context: {
          "MT-0231": "Site A, pompe centrifuge P-131 (4 pôles, 1 480 tr/min), transmetteur de vibration VT-1311A sur le palier côté accouplement, automate Siemens S7-1500 en OPC UA. La vibration monte et atteint 4,7 mm/s : zone C de l'ISO 10816-7 (limites A/B 2,5, B/C 4,0, C/D 6,6 mm/s), alarme à 4,5 mm/s. La température du palier TT-1312 est encore à 74 °C : l'usure d'un roulement se voit en vibration avant la chaleur. Cause probable : roulement usé côté accouplement. Action proposée : remplacer le roulement au prochain arrêt, avant la zone D.",
          "MT-0232": "Site B, pompe centrifuge P-208 (4 pôles, 1 480 tr/min), transmetteur VT-2081A, automate Schneider M580 en Modbus TCP. Vibration 3,3 mm/s, 1,1 mm/s au-dessus de sa base, encore en zone B de l'ISO 10816-7 et sous l'alarme de 4,5 mm/s. C'est le profil de l'anticorps AB-017 créé sur la pompe P-131 du site A : roulement côté accouplement usé. Action proposée : planifier le remplacement du roulement."
        }
      },
      { // 3. P-108 (site A) -> P-251 (site B). 2 poles, 2 950 tr/min, 3,2 kN.
        signals: {
          "P-104": {
            label: "Pompe P-108", tag: "VT-1081A",
            nominal: [2.0, 1.9, 2.0, 2.1, 2.0, 1.9, 2.0, 2.0, 2.1, 1.9, 2.0, 2.0, 1.9, 2.1, 2.0, 2.0, 1.9, 2.0, 2.1, 2.0],
            drift: [2.0, 1.9, 2.0, 2.1, 2.0, 2.1, 2.1, 2.2, 2.3, 2.3, 2.5, 2.6, 2.8, 3.0, 3.3, 3.6, 4.0, 4.4, 4.7, 5.3],
            related: [{ key: "temp", tag: "TT-1082",
              nominal: [62, 61, 62, 62, 61, 62, 62, 61, 62, 62, 61, 62, 62, 61, 62, 62, 61, 62, 62, 61],
              drift: [62, 61, 62, 62, 62, 62, 62, 63, 63, 63, 64, 64, 65, 66, 67, 68, 69, 70, 72, 74] }],
            source: { sensor: "VT-1081A · transmetteur de vibration 4–20 mA HART, palier côté accouplement", address: "ns=3;s=\"DB_P108\".\"VT_1081A\".\"PV\"" },
            component: { part: SKF6309, rpm: 2950, load: 3.2, hours: 14600 }
          },
          "P-220": {
            label: "Pompe P-251", tag: "VT-2511A",
            nominal: [1.6, 1.7, 1.6, 1.6, 1.7, 1.5, 1.6, 1.7, 1.6, 1.6, 1.5, 1.6, 1.7, 1.6, 1.6, 1.7, 1.6, 1.5, 1.6, 1.6],
            drift: [1.6, 1.7, 1.6, 1.7, 1.7, 1.8, 1.8, 1.9, 2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1],
            related: [{ key: "temp", tag: "TT-2512",
              nominal: [59, 59, 60, 59, 59, 60, 59, 59, 60, 59, 59, 60, 59, 59, 60, 59, 59, 60, 59, 59],
              drift: [59, 59, 60, 60, 60, 60, 61, 61, 61, 62, 62, 62, 63, 63, 63, 64, 64, 65, 65, 66] }],
            source: { sensor: "VT-2511A · transmetteur de vibration 4–20 mA, palier côté accouplement", address: "registre de maintien 1251 (float32)" },
            component: { part: SKF6309, rpm: 2950, load: 3.2, hours: 13900 }
          }
        },
        experience: { "AB-017": { lifeRevs: 2.592e9, watchRevs: 2.2e9 } },
        tickets: {
          "P-104": {
            headline: "La pompe P-108 vibre au-delà de l’alarme",
            title: "Pompe P-108 : vibration en zone C",
            proof: "4,7 mm/s : zone C de l’ISO 10816-7 (limite B/C 4,0). Roulement à 50 % de sa durée L10 (fiche) : fin de vie précoce. Palier TT-1082 encore à 72 °C : l’usure se voit en vibration avant la chaleur",
            measure: { suggested: "2,0" },
            antibody: {
              signal: "Roulement 6309 au-delà de 2,20 milliards de tours (seuil du réseau) : vibration +1,0 mm/s et palier +1 °C au-dessus de leur base, encore sous l’alarme",
              resultLabel: "Vibration ramenée de 5,3 à"
            }
          },
          "P-220": {
            title: "Pompe P-251 : roulement 6309 en fin de vie précoce",
            proof: "Roulement à 2,47 milliards de tours, au-delà du seuil du réseau (2,20). Palier TT-2512 +4,1 °C et vibration 2,7 mm/s (+1,0 sur sa base, zone B) : profil AB-017, avant l’alarme",
            measure: { suggested: "1,6" },
            antibody: { signal: "Profil AB-017 reconnu sur P-251 avant l’alarme", resultLabel: "Vibration ramenée de 3,1 à" }
          }
        },
        fallback: {
          "MT-0231": "La vibration de P-108 atteint 4,7 mm/s, en zone C de l’ISO 10816-7 (limite B/C 4,0 mm/s). La base de connaissance donne pour le roulement 6309 une durée L10 de 5,16 milliards de tours ; il en est à 2,59 milliards (50 %) : fin de vie précoce par rapport à la fiche. Le palier est encore à 72 °C : l’usure se voit en vibration avant la chaleur. Action conseillée : remplacer le roulement côté accouplement avant la zone D (6,6 mm/s).",
          "MT-0232": "Une autre usine du réseau a usé un roulement 6309 à 2,59 milliards de tours (données anonymisées, anticorps AB-017). Celui de P-251 en est à 2,47 milliards, au-delà du seuil de surveillance de 2,20. Son palier a pris +4,1 °C et la vibration +1,0 mm/s (2,7 mm/s, encore en zone B) : fin de vie précoce probable par rapport à la fiche (48 % de la L10). Action conseillée : remplacer le roulement au prochain arrêt, avant l’alarme."
        },
        context: {
          "MT-0231": "Site A, pompe centrifuge P-108 (2 pôles, 2 950 tr/min), transmetteur de vibration VT-1081A sur le palier côté accouplement, automate Siemens S7-1500 en OPC UA. La vibration monte et atteint 4,7 mm/s : zone C de l'ISO 10816-7 (limites A/B 2,5, B/C 4,0, C/D 6,6 mm/s), alarme à 4,5 mm/s. La température du palier TT-1082 est encore à 72 °C : l'usure d'un roulement se voit en vibration avant la chaleur. Cause probable : roulement usé côté accouplement. Action proposée : remplacer le roulement au prochain arrêt, avant la zone D.",
          "MT-0232": "Site B, pompe centrifuge P-251 (2 pôles, 2 950 tr/min), transmetteur VT-2511A, automate Schneider M580 en Modbus TCP. Vibration 2,7 mm/s, 1,0 mm/s au-dessus de sa base, encore en zone B de l'ISO 10816-7 et sous l'alarme de 4,5 mm/s. C'est le profil de l'anticorps AB-017 créé sur la pompe P-108 du site A : roulement côté accouplement usé. Action proposée : planifier le remplacement du roulement."
        }
      }
    ],
    air: [
      { // 1. C-21: screw compressor 75 kW, variable speed, about 6,9 kW per m3/min.
        signals: {
          "C-12": {
            label: "Compresseur C-21", tag: "FT-2102", min: 7, max: 11, threshold: 9.7, thresholdLabel: "référence + 15 % : 9,7 m³/min",
            nominal: [8.4, 8.3, 8.5, 8.4, 8.4, 8.3, 8.4, 8.5, 8.4, 8.3, 8.4, 8.4, 8.5, 8.4, 8.3, 8.4, 8.5, 8.4, 8.3, 8.4],
            drift: [8.4, 8.3, 8.5, 8.4, 8.5, 8.6, 8.8, 8.9, 9.1, 9.3, 9.4, 9.6, 9.8, 9.9, 10.1, 10.2, 10.3, 10.3, 10.4, 10.3],
            related: [
              { key: "power", tag: "JT-2101", min: 45, max: 80,
                nominal: [58, 57, 59, 58, 58, 57, 58, 59, 58, 57, 58, 58, 59, 58, 57, 58, 59, 58, 57, 58],
                drift: [58, 57, 59, 58, 59, 59, 61, 61, 63, 64, 65, 66, 68, 68, 70, 70, 71, 71, 72, 71] },
              { key: "production",
                nominal: [100, 101, 99, 100, 100, 101, 100, 99, 100, 101, 100, 100, 99, 100, 101, 100, 99, 100, 101, 100],
                drift: [100, 101, 99, 100, 100, 101, 100, 99, 100, 101, 100, 100, 99, 100, 101, 100, 99, 100, 101, 100] }
            ],
            source: { sensor: "FT-2102 · débitmètre d’air en sortie de sécheur", address: "registres d’entrée 3020 et 3022 (float32)" }
          }
        },
        tickets: {
          "C-12": {
            title: "Compresseur C-21 : fuite d’air probable",
            proof: "Débit FT-2102 +15 % à production égale. Puissance spécifique stable (6,9 kW par m³/min) : la demande monte, le compresseur n’est pas usé",
            measure: { suggested: "8,4", max: 8.8 },
            antibody: { title: "Fuite d’air confirmée sur C-21" }
          }
        },
        fallback: {
          "MT-0230": "Le débit d’air FT-2102 monte de 15 % alors que la production ne change pas. La puissance spécifique reste à 6,9 kW par m³/min : le compresseur n’est pas en cause, l’air part dans des fuites. Action conseillée : ronde ultrason, réparer les fuites, puis contrôler le débit de nuit."
        },
        context: {
          "MT-0230": "Site C, compresseur à vis C-21 à vitesse variable (75 kW), lu en Modbus TCP. Le débit d'air FT-2102 passe de 8,3 à 9,9 m³/min sur 48 h à production égale : +15 % (moyenne des 4 dernières mesures contre les 5 premières). La puissance JT-2101 passe de 57 à 68 kW : la puissance spécifique reste stable à 6,9 kW par m³/min, donc le compresseur n'est pas usé. Cause probable : fuites sur le réseau d'air comprimé. Action proposée : ronde ultrason, réparer les fuites, contrôler le débit de nuit."
        }
      }
    ],
    ph: [
      { // 1. pH-12: caustic scrubber, set point pH 11,0.
        signals: {
          "PH-07": {
            label: "Sonde pH-12", tag: "AT-1201",
            nominal: [11.0, 10.9, 11.1, 11.0, 11.0, 10.9, 11.1, 11.0, 10.9, 11.0, 11.1, 11.0, 10.9, 11.0, 11.0, 11.1, 11.0, 10.9, 11.0, 11.0],
            drift: [11.0, 10.9, 11.1, 11.0, 10.9, 10.8, 10.9, 10.6, 10.7, 10.2, 10.4, 9.5, 9.8, 8.7, 8.0, 7.6, 7.4, 7.3, 7.3, 7.2],
            related: [{ key: "impedance", tag: "AT-1201", max: 300,
              nominal: [241, 240, 241, 239, 240, 240, 239, 240, 239, 239, 238, 239, 238, 238, 237, 238, 237, 237, 236, 237],
              drift: [240, 238, 236, 231, 222, 208, 190, 165, 138, 104, 77, 52, 33, 18, 11, 8, 7, 6, 6, 6] }],
            source: { sensor: "AT-1201 · électrode pH en verre, laveur de gaz à la soude (consigne pH 11,0)", address: "ns=3;s=\"DB_LAV12\".\"AT_1201\".\"PV\"" }
          }
        },
        tickets: {
          "PH-07": {
            title: "Sonde pH-12 : électrode fissurée probable",
            proof: "Impédance du verre 18 MΩ (normale : 20–500) et mesure qui glisse de pH 11,0 vers 7. La régulation dose la soude au maximum"
          }
        },
        fallback: {
          "MT-0229": "L’impédance du verre de l’électrode AT-1201 est tombée à 18 MΩ, sous la plage normale de 20 à 500 MΩ, et la mesure glisse de pH 11,0 vers 7. Une membrane fissurée lit environ pH 7 : la régulation croit le laveur trop acide et dose la soude au maximum. Action conseillée : remplacer l’électrode par un verre adapté à la soude chaude, puis comparer avec un pH labo."
        },
        context: {
          "MT-0229": "Site C, laveur de gaz à la soude, électrode pH AT-1201 (consigne pH 11,0), lue par un automate Siemens S7-1500 en OPC UA. Le transmetteur mesure une impédance du verre de 18 MΩ (normale : 20 à 500 MΩ) et la mesure glisse de pH 11,0 vers 7 (pH 8,7 à l'alerte). Une membrane fissurée lit environ pH 7. La régulation dose donc la soude au maximum. Cause probable : verre fissuré par la soude chaude. Action proposée : remplacer l'électrode par un verre pour milieu alcalin chaud, puis comparer avec un pH labo."
        }
      }
    ],
    silo: [
      { // 1. IM-05: polypropylene lids, 4 800 parts per hour. Hall at 17 C, humidity 40 -> 55 %.
        signals: {
          "IM-03": {
            label: "Presse IM-05", tag: "IM05 rebuts",
            nominal: [1.2, 1.1, 1.3, 1.2, 1.2, 1.3, 1.1, 1.2, 1.2, 1.3, 1.2, 1.1, 1.2, 1.3, 1.2, 1.2, 1.1, 1.3, 1.2, 1.2],
            drift: [1.2, 1.1, 1.3, 1.2, 1.2, 1.3, 1.2, 1.2, 1.3, 1.4, 1.7, 2.2, 2.8, 3.4, 4.0, 4.5, 4.9, 5.2, 5.3, 5.4],
            related: [
              { key: "margin", tag: "Calcul : TT-0511 − point de rosée",
                nominal: [3.5, 3.1, 3.6, 3.5, 3.1, 3.5, 3.6, 3.1, 3.5, 3.4, 3.2, 3.6, 3.4, 3.2, 3.4, 3.5, 3.3, 3.5, 3.4, 3.2],
                drift: [3.5, 3.4, 2.9, 2.6, 1.8, 1.1, 0.4, -0.4, -1.1, -2.1, -2.7, -3.3, -3.8, -4.3, -4.6, -5.0, -5.1, -5.5, -5.5, -5.5] },
              { key: "pellet", tag: "TT-0511",
                nominal: [6.8, 6.7, 6.9, 6.8, 6.7, 6.8, 6.9, 6.7, 6.8, 6.7, 6.8, 6.9, 6.7, 6.8, 6.7, 6.8, 6.9, 6.8, 6.7, 6.8],
                drift: [6.8, 6.7, 6.5, 6.2, 5.8, 5.4, 5.0, 4.6, 4.2, 3.8, 3.5, 3.2, 3.0, 2.8, 2.7, 2.6, 2.5, 2.4, 2.4, 2.4] }
            ],
            source: { sensor: "Caméra de contrôle en sortie de presse · granulés du silo extérieur SILO-4", plc: "Siemens S7-1500 (cellule IM-05)", address: "ns=4;s=IM05.Admin.ProdDefectiveCount[1].Count" }
          }
        },
        tickets: {
          "IM-03": {
            title: "Presse IM-05 : rebuts en hausse",
            proof: "Rebuts caméra 3,4 % (base 1,2 %). Granulés à 2,8 °C sous le point de rosée du hall (7,1 °C) depuis environ 14 h",
            measure: { suggested: "1,4" }
          }
        },
        fallback: {
          "MT-0233": "La caméra de la presse IM-05 rejette 3,4 % des pièces au lieu de 1,2 %. Depuis environ 14 h, les granulés du silo extérieur (2,8 °C) sont sous le point de rosée du hall (7,1 °C) : l’eau condense sur les granulés et marque les pièces. Action conseillée : réchauffer les granulés en trémie et trier le lot bloqué."
        },
        context: {
          "MT-0233": "Site C, presse à injecter IM-05, couvercles en polypropylène (4 800 pièces par heure). La caméra de contrôle rejette 3,4 % des pièces (base 1,2 %), compteur ProdDefectiveCount lu en OPC UA ; le rebut est déclaré dans l'ERP (SAP CO11N) et un avis qualité Q3 est ouvert au-delà de 3 %. Redoux humide en hiver : les granulés du silo extérieur sont à 2,8 °C, sous le point de rosée de l'air du hall (7,1 °C) depuis environ 14 h. Cause probable : condensation sur les granulés froids. Action proposée : réchauffer les granulés en trémie et trier le lot bloqué."
        }
      }
    ]
  };
  // </variants>

  const scenarios = { FAMILIES: FAMILIES, VARIANTS: VARIANTS, valid: valid, pick: pick, key: key, view: view, apply: apply, context: context, machines: machines, merge: merge };
  root.SynesisScenarios = scenarios;
  if (typeof module !== "undefined" && module.exports) module.exports = scenarios;
})(typeof window !== "undefined" ? window : globalThis);
