// Detection rules. Pure functions: same input, same output. No DOM, no storage.
// The signals are synthetic, but the rules really run on them.
(function (root) {
  "use strict";

  function mean(list) {
    return list.reduce(function (a, b) { return a + b; }, 0) / list.length;
  }

  // Base rule, known by every site: vibration above the reference threshold.
  function vibrationThreshold(series, threshold) {
    return series[series.length - 1] > threshold;
  }

  // Rule carried by antibody AB-017: steady rise, before the threshold.
  function vibrationTrend(series) {
    const base = mean(series.slice(0, 5));
    const last = series[series.length - 1];
    const before = series[series.length - 10];
    return last >= base * 1.4 && last - before >= 0.8;
  }

  // Compressed-air leak: more power for the same production.
  function airLeak(power, production) {
    const powerRise = mean(power.slice(-4)) / mean(power.slice(0, 5)) - 1;
    const productionChange = Math.abs(mean(production.slice(-4)) / mean(production.slice(0, 5)) - 1);
    return powerRise >= 0.15 && productionChange < 0.05;
  }

  // Damaged sensor: a jump that the process cannot make.
  function sensorFault(series) {
    return series.some(function (v, i) { return i > 0 && Math.abs(v - series[i - 1]) > 2; });
  }

  // Returns the name of the rule that fires, or null.
  function detect(signal, series, hasTrendAntibody) {
    if (signal.kind === "vibration") {
      if (vibrationThreshold(series, signal.threshold)) return "seuil";
      return hasTrendAntibody && vibrationTrend(series) ? "anticorps" : null;
    }
    if (signal.kind === "air") return airLeak(series, signal.production) ? "fuite" : null;
    return sensorFault(series) ? "capteur" : null;
  }

  // Signal as the site sees it: the last 20 measures (48 h).
  // "progress" = number of drift measures already received (0 = normal, 20 or true = full drift).
  // The window slides: old normal measures leave on the left, drift measures arrive on the right.
  // A repaired asset shows the measure given by the technician.
  function series(signal, progress, measure) {
    const n = signal.nominal.length;
    const k = progress === true ? n : Math.max(0, Math.min(n, progress || 0));
    if (!k) return signal.nominal.slice();
    if (measure !== undefined && measure !== null) {
      if (signal.kind === "sensor") return signal.nominal.slice();
      return signal.drift.slice(6).concat([measure, measure, measure, measure, measure, measure]);
    }
    return signal.nominal.slice(k).concat(signal.drift.slice(0, k));
  }

  // A live drift, planned ahead: the first measure (1 to 20) where a rule fires, or null.
  // A site agent on the server uses it to wake up at the right time, without polling.
  function firstAlert(signal, hasTrendAntibody) {
    for (let k = 1; k <= signal.nominal.length; k++) {
      const s = series(signal, k);
      const rule = detect(signal, s, hasTrendAntibody);
      if (rule) return { step: k, rule: rule, value: s[s.length - 1] };
    }
    return null;
  }

  const engine = { vibrationThreshold: vibrationThreshold, vibrationTrend: vibrationTrend, airLeak: airLeak, sensorFault: sensorFault, detect: detect, series: series, firstAlert: firstAlert };
  root.SynesisEngine = engine;
  if (typeof module !== "undefined" && module.exports) module.exports = engine;
})(typeof window !== "undefined" ? window : globalThis);
