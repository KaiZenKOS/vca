// Detection rules. Pure functions: same input, same output. No DOM, no storage.
// The signals are synthetic, but the rules really run on them.
// Thresholds and their sources: docs/recherche/materiel-simule.md.
(function (root) {
  "use strict";

  function mean(list) {
    return list.reduce(function (a, b) { return a + b; }, 0) / list.length;
  }

  function last(list) { return list[list.length - 1]; }

  // Base rule, known by every site: vibration above the alarm (zone C of ISO 10816-7).
  function vibrationThreshold(series, threshold) {
    return last(series) > threshold;
  }

  // Rule carried by antibody AB-017: the pump moved away from its own base by 25 % of the
  // B/C limit (ISO 10816, criterion II), before the alarm.
  function vibrationTrend(series, limitBC) {
    return mean(series.slice(-3)) - mean(series.slice(0, 5)) >= 0.25 * limitBC;
  }

  // Compressed-air leak: more air for the same production, and the compressor is not the cause
  // (its specific power, kW per m³/min, stays the same).
  function airLeak(flow, power, production) {
    const flowRise = mean(flow.slice(-4)) / mean(flow.slice(0, 5)) - 1;
    const productionChange = Math.abs(mean(production.slice(-4)) / mean(production.slice(0, 5)) - 1);
    const before = mean(power.slice(0, 5)) / mean(flow.slice(0, 5));
    const now = mean(power.slice(-4)) / mean(flow.slice(-4));
    return flowRise >= 0.15 && productionChange < 0.05 && Math.abs(now / before - 1) < 0.05;
  }

  // Cracked pH glass: the transmitter sees a low glass impedance, and the reading slides
  // towards the neutral value (about pH 7) by more than 2 pH.
  function sensorFault(ph, impedance, neutral) {
    const moved = Math.abs(mean(ph.slice(0, 5)) - neutral) - Math.abs(last(ph) - neutral);
    return last(impedance) < 20 && moved > 2;
  }

  // Base quality rule: the camera rejects more parts than the quality threshold (notification Q3).
  function rejectRate(series, threshold) {
    return last(series) > threshold;
  }

  // Rule carried by antibody AB-021: the pellets are less than 2 K above the dew point of the
  // hall air for two measures in a row (more than 30 min). Condensation comes next.
  function dewPointMargin(margin) {
    return margin.slice(-2).every(function (m) { return m < 2; });
  }

  // How serious a ticket is, by rule.
  const severity = { seuil: "alarm", anticorps: "prev", fuite: "check", capteur: "alarm", rebuts: "alarm", rosee: "prev" };

  // Window of 20 measures: old normal measures leave on the left, drift measures arrive on the right.
  function slide(nominal, drift, k) {
    if (!k) return nominal.slice();
    return nominal.slice(k).concat(drift.slice(0, k));
  }

  function steps(signal, progress) {
    const n = signal.nominal.length;
    return progress === true ? n : Math.max(0, Math.min(n, progress || 0));
  }

  // Signal as the site sees it: the last 20 measures (48 h).
  // "progress" = number of drift measures already received (0 = normal, 20 or true = full drift).
  // A repaired asset shows the measure given by the technician.
  function series(signal, progress, measure) {
    const k = steps(signal, progress);
    if (k && measure !== undefined && measure !== null) {
      if (signal.kind === "sensor") return signal.nominal.slice();
      return signal.drift.slice(6).concat([measure, measure, measure, measure, measure, measure]);
    }
    return slide(signal.nominal, signal.drift, k);
  }

  // A related measure of the same asset (bearing temperature, power, glass impedance...),
  // on the same window. A repaired asset shows its normal values.
  function channel(signal, key, progress, repaired) {
    const c = (signal.related || []).find(function (r) { return r.key === key; });
    if (!c) return null;
    return slide(c.nominal, c.drift, repaired ? 0 : steps(signal, progress));
  }

  // Returns the name of the rule that fires at this point of the drift, or null.
  // "knows": the site knows the antibody of this signal (signal.learn).
  function detect(signal, progress, knows) {
    const s = series(signal, progress);
    const c = function (key) { return channel(signal, key, progress); };
    if (signal.kind === "vibration") {
      if (vibrationThreshold(s, signal.threshold)) return "seuil";
      return knows && bearingWatch(signal, s, c("temp"), progress) ? "anticorps" : null;
    }
    if (signal.kind === "air") return airLeak(s, c("power"), c("production")) ? "fuite" : null;
    if (signal.kind === "sensor") return sensorFault(s, c("impedance"), signal.neutral) ? "capteur" : null;
    if (signal.kind === "quality") {
      if (rejectRate(s, signal.threshold)) return "rebuts";
      return knows && dewPointMargin(c("margin")) ? "rosee" : null;
    }
    return null;
  }

  // Pearson correlation of two series of the same length, from −1 to 1. 0 when one series is flat.
  function pearson(a, b) {
    const ma = mean(a), mb = mean(b);
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i] - ma, y = b[i] - mb;
      ab += x * y; aa += x * x; bb += y * y;
    }
    return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
  }

  // French number: comma, true minus sign.
  function fr(v, digits) {
    const text = Math.abs(v).toFixed(digits).replace(".", ",");
    return (v < 0 && Number(Math.abs(v).toFixed(digits)) !== 0 ? "−" : "") + text;
  }

  function change(list, digits, unit) {
    const d = last(list) - list[0];
    if (Number(Math.abs(d).toFixed(digits)) === 0) return "stable";
    return (d < 0 ? "−" : "+") + fr(Math.abs(d), digits) + " " + unit;
  }

  // The diagnostic agent compares the signal with the other measures of the asset,
  // on the same 48 h window (20 measures): correlation r for each measure.
  function correlate(signal, progress) {
    const s = series(signal, progress);
    return (signal.related || []).map(function (c) {
      const ch = channel(signal, c.key, progress);
      return { key: c.key, tag: c.tag, label: c.label, unit: c.unit, digits: c.digits, min: c.min, max: c.max, r: pearson(s, ch), series: ch };
    });
  }

  // Text helpers of deduce(): the r of a pair, and how much its measure moved.
  function rText(p) { return "r = " + fr(p.r, 2); }
  function movedText(p) { return change(p.series, p.digits, p.unit); }

  // What the correlations show, in two sentences. Every number comes from correlate().
  // Empty text when no measure follows the signal (|r| < 0.6).
  function deduce(signal, pairs, progress) {
    const s = series(signal, progress);
    const by = function (key) { return pairs.find(function (p) { return p.key === key; }); };
    if (signal.kind === "vibration") {
      const t = by("temp");
      if (!t || t.r < 0.6) return "";
      return "La température du palier suit la vibration (" + rText(t) + ") : vibration " + change(s, signal.digits, signal.unit) + ", palier " + movedText(t) +
        ". Les deux montent sur le même palier : usure mécanique du roulement.";
    }
    if (signal.kind === "air") {
      const p = by("power"), q = by("production");
      if (!p || !q || p.r < 0.6) return "";
      return "Débit et puissance montent ensemble (" + rText(p) + "), la cadence des lignes ne suit pas (" + rText(q) + ", " + movedText(q) +
        "). L’air en plus ne sert pas la production : il part dans des fuites.";
    }
    if (signal.kind === "sensor") {
      const z = by("impedance");
      if (!z || z.r < 0.6) return "";
      return "Le pH et l’impédance du verre chutent ensemble (" + rText(z) + ", impédance " + movedText(z) +
        "). Une vraie baisse du pH ne change pas l’impédance du verre : l’électrode est fissurée.";
    }
    if (signal.kind === "quality") {
      const m = by("margin"), g = by("pellet");
      if (!m || !g) return "";
      // Antibody AB-021 fires before the rejects: they do not follow yet, the margin already falls.
      if (m.r > -0.6) {
        return last(m.series) < 2 ? "Les rebuts ne suivent pas encore (" + rText(m) + "), mais les granulés refroidissent (" + movedText(g) + ") et la marge au point de rosée tombe à " +
          fr(last(m.series), 1) + " K. L’eau va condenser : les rebuts vont monter." : "";
      }
      return "Les rebuts montent quand les granulés refroidissent (" + rText(g) + ", " + movedText(g) + ") et passent sous le point de rosée du hall (" + rText(m) +
        "). L’eau condense sur les granulés froids.";
    }
    return "";
  }

  // ---- Knowledge base (no AI): part datasheet, run counter, network experience, trend ----
  const HOURS_PER_POINT = 2.4; // one measure = 2.4 plant hours (20 measures = 48 h)

  // Bearing life from its datasheet (ISO 281, ball bearing: L10 = (C/P)^3 million revolutions)
  // and the run counter (hours since the last bearing change, plus the plant hours of the drift).
  function bearingLife(component, extraHours) {
    const perHour = 60 * component.rpm;
    const hours = component.hours + (extraHours || 0);
    const l10 = Math.pow(component.part.C / component.load, 3) * 1e6;
    return { hours: hours, revs: hours * perHour, l10: l10, l10h: l10 / perHour, used: hours * perHour / l10, perHour: perHour };
  }

  // Rise of a measure over its own base: mean of the last 3 measures minus mean of the first 5.
  function rise(list) { return mean(list.slice(-3)) - mean(list.slice(0, 5)); }

  // Rule carried by antibody AB-017 (network experience, anonymized): the same bearing type is past the
  // watch count of the network, its location gets warmer and the vibration leaves its base.
  function bearingWatch(signal, s, temp, progress) {
    const w = signal.watch;
    if (!vibrationTrend(s, signal.zones[1])) return false;
    if (!w || !signal.component || !temp) return true;
    const life = bearingLife(signal.component, steps(signal, progress) * HOURS_PER_POINT);
    return life.revs >= w.watchRevs && rise(temp) >= w.tempRise;
  }

  // Least-squares slope of the last 8 measures, in units per plant hour.
  function slope(list) {
    const pts = list.slice(-8);
    const mx = (pts.length - 1) / 2, my = mean(pts);
    let num = 0, den = 0;
    pts.forEach(function (v, i) { num += (i - mx) * (v - my); den += (i - mx) * (i - mx); });
    return den ? num / den / HOURS_PER_POINT : 0;
  }

  // Plant hours from value v to a level, at slope k (units per plant hour).
  function hoursTo(level, v, k) {
    if (v >= level) return 0;
    return k > 0 ? (level - v) / k : null;
  }

  // Plant hours until each level if the trend goes on (linear extrapolation).
  // hours 0: level already reached; null: the measure does not go up.
  function forecast(list, levels) {
    const k = slope(list), v = last(list);
    return levels.map(function (l) {
      return { label: l.label, level: l.level, hours: hoursTo(l.level, v, k) };
    });
  }

  // Levels of a vibration signal: alarm, zone D, trip advised (1,25 × C/D, Europump guideline).
  function levels(signal) {
    if (!signal.zones) return [];
    return [{ label: "alarme", level: signal.threshold }, { label: "zone D", level: signal.zones[2] },
      { label: "arrêt conseillé", level: Math.round(signal.zones[2] * 12.5) / 10 }];
  }

  // What the knowledge base says about an asset at this point of the drift.
  // knows: the site has the network experience of signal.watch. renewed: the part was replaced.
  function knowledge(signal, progress, knows, renewed) {
    const c = signal.component;
    if (!c) return null;
    const k = steps(signal, progress);
    const life = renewed ? bearingLife({ ...c, hours: 0 }, 0) : bearingLife(c, k * HOURS_PER_POINT);
    const exp = knows && signal.watch ? signal.watch : null;
    const temp = channel(signal, "temp", k);
    return {
      component: c, life: life, experience: exp,
      watched: !!exp && life.revs >= exp.watchRevs,
      leftDatasheet: Math.max(0, (life.l10 - life.revs) / life.perHour),
      leftNetwork: exp ? Math.max(0, (exp.lifeRevs - life.revs) / life.perHour) : null,
      tempRise: temp && k && !renewed ? rise(temp) : null,
      forecast: k && !renewed ? forecast(series(signal, k), levels(signal)) : []
    };
  }

  // Number with thin spaces between thousands: 16 238.
  function group(v) { return String(Math.round(v)).replace(/\d+/g, groupDigits); }

  // One run of digits, with THIN before each group of 3 digits, from the right: "1234567" gives "1 234 567".
  // A loop, not a regex with nested quantifiers: linear time.
  function groupDigits(run) {
    let out = "";
    for (let i = 0; i < run.length; i++) {
      if (i > 0 && (run.length - i) % 3 === 0) out += THIN;
      out += run.charAt(i);
    }
    return out;
  }

  // Narrow no-break space (U+202F), between groups of 3 digits.
  const THIN = " ";

  function revsText(r) {
    if (r >= 1e9) return fr(r / 1e9, 2) + (r < 2e9 ? " milliard de tours" : " milliards de tours");
    return group(r / 1e6) + " millions de tours";
  }
  function hoursText(h) {
    if (h < 48) return "≈ " + Math.max(1, Math.round(h)) + " h";
    if (h < 1000) return "≈ " + group(Math.round(h / 10) * 10) + " h";
    return "≈ " + group(Math.round(h / 100) * 100) + " h";
  }

  // The knowledge base in sentences (AI context and fallback). Every number comes from knowledge().
  function knowledgeText(signal, kb) {
    if (!kb) return "";
    const c = kb.component, l = kb.life;
    let text = "Base de connaissance (sans IA) : " + signal.label + ", " + c.location.toLowerCase() + ", " + c.part.label.toLowerCase() + " (" + c.part.ref + ", C = " + fr(c.part.C, 1) + " kN). " +
      "Fiche : durée L10 de " + revsText(l.l10) + ", soit " + hoursText(l.l10h) + " à " + group(c.rpm) + " tr/min sous " + fr(c.load, 1) + " kN (ISO 281). " +
      "Compteur : " + group(l.hours) + " h depuis le dernier changement, soit " + revsText(l.revs) + " (" + Math.round(l.used * 100) + " % de la L10)." +
      (kb.tempRise !== null && kb.tempRise !== undefined ? " Palier : +" + fr(kb.tempRise, 1) + " °C au-dessus de sa base." : "");
    if (kb.experience) {
      text += " Retour réseau (données anonymisées d’une autre usine, même roulement) : fin de vie à " + revsText(kb.experience.lifeRevs) +
        ", surveiller dès " + revsText(kb.experience.watchRevs) + (kb.watched ? " : ce roulement est au-delà, sous surveillance." : ".");
    }
    const next = kb.forecast.filter(function (f) { return f.hours !== null && f.hours > 0; }).slice(0, 2);
    if (next.length) text += " Tendance : " + next.map(function (f) { return f.label + " (" + fr(f.level, 1) + " " + signal.unit + ") dans " + hoursText(f.hours); }).join(", ") + ".";
    return text;
  }

  // A live drift, planned ahead: the first measure (1 to 20) where a rule fires, or null.
  // A site agent on the server uses it to wake up at the right time, without polling.
  function firstAlert(signal, knows) {
    for (let k = 1; k <= signal.nominal.length; k++) {
      const rule = detect(signal, k, knows);
      if (rule) return { step: k, rule: rule, value: last(series(signal, k)) };
    }
    return null;
  }

  const engine = {
    vibrationThreshold: vibrationThreshold, vibrationTrend: vibrationTrend, airLeak: airLeak, sensorFault: sensorFault,
    rejectRate: rejectRate, dewPointMargin: dewPointMargin, severity: severity,
    detect: detect, series: series, channel: channel, firstAlert: firstAlert,
    pearson: pearson, correlate: correlate, deduce: deduce, fr: fr,
    HOURS_PER_POINT: HOURS_PER_POINT, bearingLife: bearingLife, rise: rise, slope: slope, forecast: forecast, levels: levels,
    knowledge: knowledge, knowledgeText: knowledgeText, revsText: revsText, hoursText: hoursText, group: group
  };
  root.SynesisEngine = engine;
  if (typeof module !== "undefined" && module.exports) module.exports = engine;
})(typeof window !== "undefined" ? window : globalThis);
