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
      return knows && vibrationTrend(s, signal.zones[1]) ? "anticorps" : null;
    }
    if (signal.kind === "air") return airLeak(s, c("power"), c("production")) ? "fuite" : null;
    if (signal.kind === "sensor") return sensorFault(s, c("impedance"), signal.neutral) ? "capteur" : null;
    if (signal.kind === "quality") {
      if (rejectRate(s, signal.threshold)) return "rebuts";
      return knows && dewPointMargin(c("margin")) ? "rosee" : null;
    }
    return null;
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
    detect: detect, series: series, channel: channel, firstAlert: firstAlert
  };
  root.SynesisEngine = engine;
  if (typeof module !== "undefined" && module.exports) module.exports = engine;
})(typeof window !== "undefined" ? window : globalThis);
