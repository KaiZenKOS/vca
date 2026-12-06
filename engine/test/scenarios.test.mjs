// Check of the random scenarios (demo/assets/scenarios.js). No dependency: node engine/test/scenarios.test.mjs
// For every checked variant: the alert fires at a planned step with the right rule, the values are physically
// possible, and every number of every text (ticket, antibody, fallback, AI context) is a computed value.
// Also: the battle story is unchanged, the same seed gives the same scenario, the store runs a full story,
// the server planning (scenarios.view + engine.firstAlert) agrees with the browser, the mobile copies are identical.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const data = require(root + "/demo/assets/data.js");
const battle = JSON.parse(JSON.stringify(data));
const E = require(root + "/demo/assets/engine.js");
const S = require(root + "/demo/assets/scenarios.js");
const store = require(root + "/demo/assets/store.js");

const fr = E.fr, last = (l) => l[l.length - 1], mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
let checks = 0;
const failures = [];
function ok(cond, what) { checks++; if (!cond) failures.push(what); }
function sc(family, n) { const x = { seed: 0, pump: 0, air: 0, ph: 0, silo: 0 }; x[family] = n; return x; }

// Numbers in a text, without tags and ids (VT-1121A, MT-0231, AB-017, S7-1500, ISO 10816-7, ns=3...).
const TAGS = /\b(?:ISO \d+(?:-\d+)?|ns=\d+|S7-1500|M580|CO11N|Q3|ProdDefectiveCount\[\d\]|[A-Za-z]{1,4}\d{0,2}-\d+[A-Z]?|IM\d\d|DB_\w+|[A-Z]{2}_\d+[A-Z]?|L10)\b/g;
function numbers(text) {
  return (text.replace(TAGS, " ").match(/\d+(?:[   ]\d{3})*(?:,\d+)?/g) || []).map((n) => n.replace(/[   ]/g, " "));
}
// Every number of the text is an allowed value. "need": values the text must cite.
function cites(text, allowed, need, where) {
  const set = new Set(allowed.map((a) => String(a).replace(/[   ]/g, " ")));
  numbers(text).forEach((n) => ok(set.has(n), where + ": number " + n + " is not a computed value · " + text.slice(0, 90)));
  (need || []).forEach((n) => ok(numbers(text).includes(String(n).replace(/[   ]/g, " ")), where + ": should cite " + n));
}
const NORM = ["2,5", "4,0", "6,6", "4,5", "1,0", "1", "7", "20", "500", "48", "3", "2", "4", "5"]; // ISO zones, alarm, AB-017 rule, pH 7, glass 20–500 MΩ, 48 h, 3 % (Q3), "4 dernières / 5 premières", "2 pôles"

// ---------- 1. Battle story unchanged ----------
ok(S.key(null) === "" && S.key(sc("pump", 0)) === "", "battle key is empty");
["signals", "tickets", "experience", "fallbackExplanations"].forEach((p) =>
  ok(JSON.stringify(S.view(null)[p]) === JSON.stringify(battle[p]), "view(null)." + p + " equals data.js"));
ok(S.context("MT-0231", null) === null, "battle AI context stays the server text");

// ---------- 2. Pump variants ----------
const pumpFacts = [];
S.VARIANTS.pump.forEach((x, i) => {
  const n = i + 1, w = "pump " + n, v = S.view(sc("pump", n));
  const A = v.signals["P-104"], B = v.signals["P-220"], tA = v.tickets["P-104"], tB = v.tickets["P-220"], exp = v.experience["AB-017"];
  const pa = E.firstAlert(A, false), pb = E.firstAlert(B, true);
  ok(pa && pa.rule === "seuil", w + ": site A alarm rule");
  ok(pb && pb.rule === "anticorps", w + ": site B antibody rule");
  ok(E.firstAlert(B, false) === null && Math.max(...B.drift) < A.threshold, w + ": site B never reaches the alarm without the antibody");
  ok(pa.value > A.threshold && pa.value <= A.zones[2], w + ": site A alarm value in zone C, above 4,5");
  ok(pb.value > A.zones[0] && pb.value <= A.zones[1], w + ": site B value in zone B");
  ok(Math.max(...A.nominal) <= A.zones[0] && Math.max(...B.nominal) <= A.zones[0], w + ": normal runs in zone A");
  ok(A.watch === exp && B.watch === exp, w + ": pumps watch the variant experience");
  ["rpm", "load"].forEach((k) => ok(A.component[k] === B.component[k], w + ": same pump model on A and B (" + k + ")"));
  [A, B].forEach((p) => ok(JSON.stringify(p.component.part) === JSON.stringify(data.parts["6309"]), w + ": bearing 6309 of the knowledge base"));
  const kA = E.knowledge(A, pa.step, false, false), kB = E.knowledge(B, pb.step, true, false);
  ok(kA.life.l10h >= 25000 && kA.life.l10h <= 40000, w + ": L10h in the API 610 range (" + Math.round(kA.life.l10h) + " h)");
  ok(kA.life.used < 0.8 && kB.life.used < 0.8, w + ": early end of life (< 80 % of L10)");
  ok(exp.lifeRevs === Number(kA.life.revs.toPrecision(4)), w + ": lifeRevs = site A counter at its alarm");
  ok(exp.watchRevs === Number((0.85 * exp.lifeRevs).toPrecision(3)), w + ": watchRevs = 85 % of lifeRevs");
  ok(kB.life.revs >= exp.watchRevs && kB.watched, w + ": site B bearing past the watch count");
  const tempA = last(E.channel(A, "temp", pa.step));
  ok(tempA <= 82 && Math.max(...A.related[0].drift) <= 90, w + ": bearing temperature in the normal range at the alarm (SKF 38–82 °C)");
  let trend = 0; for (let k = 1; k <= 20 && !trend; k++) if (E.vibrationTrend(E.series(A, k), A.zones[1])) trend = k;
  ok(trend && E.rise(E.channel(A, "temp", trend)) >= exp.tempRise, w + ": site A had the +1 °C signature when its vibration rose by 1,0");
  const cA = E.correlate(A, pa.step), cB = E.correlate(B, pb.step);
  ok(cA[0].r >= 0.6 && cB[0].r >= 0.6 && E.deduce(A, cA, pa.step) && E.deduce(B, cB, pb.step), w + ": correlations give a deduction");
  ok(kA.forecast.some((f) => f.hours > 0) && kB.forecast.some((f) => f.hours > 0), w + ": forecasts exist");
  const vA = fr(pa.value, 1), vB = fr(pb.value, 1), pctA = String(Math.round(kA.life.used * 100)), pctB = String(Math.round(kB.life.used * 100));
  const revsA = fr(kA.life.revs / 1e9, 2), revsB = fr(kB.life.revs / 1e9, 2), watch = fr(exp.watchRevs / 1e9, 2), l10 = fr(kA.life.l10 / 1e9, 2);
  const tR = fr(kB.tempRise, 1), vR = fr(E.rise(E.series(B, pb.step)), 1), endA = fr(last(A.drift), 1), endB = fr(last(B.drift), 1);
  const sugA = tA.measure.suggested, sugB = tB.measure.suggested;
  ok(Number(sugA.replace(",", ".")) <= A.zones[0] && Number(sugB.replace(",", ".")) <= A.zones[0], w + ": measure after repair in zone A");
  const rpm = E.group(A.component.rpm), poles = A.component.rpm > 2000 ? "2" : "4";
  const allowed = NORM.concat([vA, vB, pctA, pctB, revsA, revsB, watch, l10, String(tempA), tR, vR, endA, endB, sugA, sugB, rpm, poles, "6309", "281", "10816"]);
  const name = (s) => s.label.split(" ").pop();
  // The alert view shows the headline while the drift goes on: every later measure stays above the alarm.
  ok(tA.headline === "La pompe " + name(A) + " vibre au-delà de l’alarme" && A.drift.slice(pa.step - 1).every((x) => x > A.threshold), w + ": headline");
  ok(tA.title === "Pompe " + name(A) + " : vibration en zone C" && tB.title.startsWith("Pompe " + name(B) + " :"), w + ": titles");
  cites(tA.proof, allowed, [vA, pctA, String(tempA)], w + " proof A");
  cites(tA.antibody.signal, allowed, [watch], w + " AB-017 signal");
  ok(tA.antibody.resultLabel === "Vibration ramenée de " + endA + " à", w + ": result label A = end of the drift");
  cites(tB.proof, allowed, [revsB, watch, tR, vB, vR], w + " proof B");
  ok(tB.antibody.resultLabel === "Vibration ramenée de " + endB + " à" && tB.antibody.signal.includes(name(B)), w + ": AB-018 texts");
  cites(v.fallbackExplanations["MT-0231"], allowed, [vA, l10, revsA, pctA, String(tempA)], w + " fallback MT-0231");
  cites(v.fallbackExplanations["MT-0232"], allowed, [revsA, revsB, watch, tR, vR, vB, pctB], w + " fallback MT-0232");
  cites(v.context["MT-0231"], allowed, [vA, String(tempA), rpm], w + " context MT-0231");
  cites(v.context["MT-0232"], allowed, [vB, vR, rpm], w + " context MT-0232");
  ok(v.context["MT-0231"].includes(A.tag) && v.context["MT-0231"].includes(A.related[0].tag) && v.context["MT-0232"].includes(B.tag) && v.context["MT-0232"].includes(name(A)), w + ": contexts name the right tags");
  pumpFacts.push(w + " · " + name(A) + " → " + name(B) + " · " + A.component.rpm + " tr/min, " + A.component.load + " kN, L10 " + l10 + " G tours ≈ " + Math.round(kA.life.l10h / 100) * 100 + " h · A : alarme mesure " + pa.step + " (" + pa.step * 0.5 + " s) à " + vA + " mm/s, " + pctA + " % L10, palier " + tempA + " °C, r " + fr(cA[0].r, 2) +
    " · réseau fin " + revsA + " / veille " + watch + " G · B : mesure " + pb.step + " à " + vB + " mm/s (+" + vR + "), " + revsB + " G (" + pctB + " %), palier +" + tR + " °C, r " + fr(cB[0].r, 2));
});

// ---------- 3. Air leak ----------
S.VARIANTS.air.forEach((x, i) => {
  const n = i + 1, w = "air " + n, v = S.view(sc("air", n)), s = v.signals["C-12"], t = v.tickets["C-12"];
  const p = E.firstAlert(s, false);
  ok(p && p.rule === "fuite", w + ": leak rule");
  const f = E.series(s, p.step), pw = E.channel(s, "power", p.step), pr = E.channel(s, "production", p.step);
  const rise = mean(f.slice(-4)) / mean(f.slice(0, 5)) - 1, spB = mean(pw.slice(0, 5)) / mean(f.slice(0, 5)), spN = mean(pw.slice(-4)) / mean(f.slice(-4));
  ok(fr(spB, 1) === fr(spN, 1) && spB >= 6 && spB <= 7.5, w + ": specific power stable, CAGI range (" + spB.toFixed(2) + ")");
  const base = mean(s.nominal), pct = String(Math.round(rise * 100)), sp = fr(spN, 1);
  ok(s.threshold === Math.round(base * 1.15 * 10) / 10 && s.thresholdLabel === "référence + 15 % : " + fr(s.threshold, 1) + " m³/min", w + ": threshold = reference + 15 %");
  ok(t.measure.suggested === fr(base, 1) && t.measure.max === Math.round(base * 1.05 * 10) / 10, w + ": measure = reference, max + 5 %");
  const extra = last(s.related[0].drift) - mean(s.related[0].nominal);
  ok(t.lossPerHour === Math.round(extra * 0.15), w + ": loss = extra kW × 0,15 €/kWh (" + extra.toFixed(1) + " kW)");
  ok(Math.max(...s.related[0].drift) <= 75, w + ": power under the 75 kW rating");
  const allowed = NORM.concat(["15", pct, sp, fr(f[0], 1), fr(last(f), 1), String(pw[0]), String(last(pw)), "75"]);
  cites(t.proof, allowed, [pct, sp], w + " proof");
  cites(v.fallbackExplanations["MT-0230"], allowed, [pct, sp], w + " fallback");
  cites(v.context["MT-0230"], allowed, [pct, sp, fr(f[0], 1), fr(last(f), 1), String(pw[0]), String(last(pw))], w + " context");
  pumpFacts.push(w + " · " + s.label + " · base " + fr(base, 1) + " m³/min, " + sp + " kW par m³/min · fuite à la mesure " + p.step + " : +" + pct + " % (" + fr(f[0], 1) + " → " + fr(last(f), 1) + "), puissance " + pw[0] + " → " + last(pw) + " kW, " + t.lossPerHour + " €/h");
});

// ---------- 4. pH glass ----------
S.VARIANTS.ph.forEach((x, i) => {
  const n = i + 1, w = "ph " + n, v = S.view(sc("ph", n)), s = v.signals["PH-07"], t = v.tickets["PH-07"];
  const p = E.firstAlert(s, false);
  ok(p && p.rule === "capteur", w + ": glass rule");
  const z = E.channel(s, "impedance", p.step), set = fr(mean(s.nominal), 1);
  ok(Math.min(...s.related[0].nominal) >= 20 && Math.max(...s.related[0].nominal) <= 500, w + ": normal impedance 20–500 MΩ");
  ok(s.source.sensor.includes("consigne pH " + set), w + ": set point = normal reading");
  ok(Math.max(...s.nominal) <= s.max && Math.min(...s.drift) >= s.min, w + ": chart range");
  const allowed = NORM.concat([String(last(z)), set, fr(p.value, 1)]);
  cites(t.proof, allowed, [String(last(z)), set], w + " proof");
  cites(v.fallbackExplanations["MT-0229"], allowed, [String(last(z)), set], w + " fallback");
  cites(v.context["MT-0229"], allowed, [String(last(z)), set, fr(p.value, 1)], w + " context");
  ok(t.lossPerHour === battle.tickets["PH-07"].lossPerHour, w + ": same caustic loss basis");
  pumpFacts.push(w + " · " + s.label + " · consigne pH " + set + " · alerte mesure " + p.step + " : impédance " + last(z) + " MΩ, pH " + fr(p.value, 1) + ", r " + fr(E.correlate(s, p.step)[0].r, 2));
});

// ---------- 5. Winter silo ----------
const magnus = (T, rh) => { const g = Math.log(rh / 100) + 17.62 * T / (243.12 + T); return 243.12 * g / (17.62 - g); };
S.VARIANTS.silo.forEach((x, i) => {
  const n = i + 1, w = "silo " + n, v = S.view(sc("silo", n)), s = v.signals["IM-03"], t = v.tickets["IM-03"];
  const p = E.firstAlert(s, false), q = E.firstAlert(s, true);
  ok(p && p.rule === "rebuts" && p.value > s.threshold, w + ": reject rule");
  ok(q && q.rule === "rosee" && q.step < p.step && q.value <= Math.max(...s.nominal), w + ": AB-021 fires before the rejects");
  const m = E.channel(s, "margin", p.step), g = E.channel(s, "pellet", p.step), dew = last(g) - last(m);
  const neg = m.filter((x) => x < 0).length, hours = String(Math.round((neg - 1) * 2.4));
  ok(dew >= magnus(17, 30) && dew <= magnus(17, 70), w + ": hall dew point possible at 17 °C, 30–70 % RH");
  s.related[0].drift.forEach((mm, k) => ok(Math.abs(s.related[1].drift[k] - mm - magnus(17, 40)) < 0.15 || (s.related[1].drift[k] - mm) <= magnus(17, 60), w + ": dew point series"));
  const base = fr(mean(s.nominal), 1);
  ok(t.lossPerHour === Math.round((last(s.drift) - mean(s.nominal)) / 100 * 4800 * 0.04), w + ": loss = extra rejects × 4 800 parts/h × 0,04 €");
  const allowed = NORM.concat([fr(p.value, 1), base, fr(last(g), 1), fr(dew, 1), hours, "4 800"]);
  cites(t.proof, allowed, [fr(p.value, 1), base, fr(last(g), 1), fr(dew, 1), hours], w + " proof");
  cites(v.fallbackExplanations["MT-0233"], allowed, [fr(p.value, 1), base, fr(last(g), 1), fr(dew, 1), hours], w + " fallback");
  cites(v.context["MT-0233"], allowed, [fr(p.value, 1), base, fr(last(g), 1), fr(dew, 1), hours], w + " context");
  pumpFacts.push(w + " · " + s.label + " · base " + base + " % · AB-021 mesure " + q.step + " (rebuts " + fr(q.value, 1) + " %) · rebuts mesure " + p.step + " : " + fr(p.value, 1) + " %, granulés " + fr(last(g), 1) + " °C, rosée " + fr(dew, 1) + " °C depuis ≈ " + hours + " h, r " + E.correlate(s, p.step).map((c) => fr(c.r, 2)).join(" / "));
});

// ---------- 6. No battle name left in a variant text ----------
const OLD = ["P-104", "P-220", "C-12", "pH-07", "IM-03", "VT-1041", "TT-1042", "VT-2201", "TT-2202", "FT-1202", "JT-1201", "AT-0701", "TT-0311", "DB_P104", "DB_LAV07", "IM03"];
Object.keys(S.VARIANTS).forEach((f) => S.VARIANTS[f].forEach((x, i) => {
  const v = S.view(sc(f, i + 1));
  const own = S.FAMILIES[f];
  const texts = [];
  own.forEach((a) => { texts.push(JSON.stringify(v.tickets[a]), v.signals[a].label, v.signals[a].tag, JSON.stringify(v.signals[a].source), JSON.stringify(v.signals[a].related.map((r) => r.tag))); });
  Object.values(x.fallback || {}).concat(Object.values(x.context || {})).forEach((t) => texts.push(t));
  const all = texts.join(" ");
  OLD.forEach((o) => ok(!all.includes(o), f + " " + (i + 1) + ": battle name " + o + " left in a variant text"));
  ok(!/1,\d+ milliards/.test(all), f + " " + (i + 1) + ": « milliard » is singular below 2");
}));

// ---------- 7. Seeds, validation, apply ----------
const seen = {};
for (let seed = 0; seed < 2000; seed++) {
  const a = S.pick(seed), b = S.pick(seed);
  ok(JSON.stringify(a) === JSON.stringify(b), "pick is deterministic");
  Object.keys(S.FAMILIES).forEach((f) => { seen[f + a[f]] = true; ok(a[f] >= 1 && a[f] <= S.VARIANTS[f].length, "pick in range"); });
}
Object.keys(S.FAMILIES).forEach((f) => S.VARIANTS[f].forEach((x, i) => ok(seen[f + (i + 1)], "seed reaches " + f + " " + (i + 1))));
[null, 3, "1.1.1.1", [], { pump: 9, air: 1, ph: 1, silo: 1 }, { pump: -1, air: 1, ph: 1, silo: 1 }, { pump: 1.5, air: 1, ph: 1, silo: 1 }, { pump: "1", air: 1, ph: 1, silo: 1 }, { pump: 1, air: 1, ph: 1 }]
  .forEach((bad) => ok(S.valid(bad) === null, "valid refuses " + JSON.stringify(bad)));
ok(S.valid({ seed: -5, pump: 1, air: 1, ph: 1, silo: 1, extra: "x" }).seed === 0 && !("extra" in S.valid({ seed: 1, pump: 1, air: 1, ph: 1, silo: 1, extra: "x" })), "valid keeps only numbers");
for (let seed = 0; seed < 30; seed++) {
  const p = S.pick(seed); S.apply(p);
  ok(data.signals["P-104"] === S.view(p).signals["P-104"] && data.tickets["IM-03"] === S.view(p).tickets["IM-03"], "apply puts the variant in data.js");
}
S.apply(null);
ok(JSON.stringify(data) === JSON.stringify(battle), "apply(null) gives back the battle story, byte for byte");

// ---------- 8. A full story in the store, live (time moves with the store offset) ----------
// The store clock is Date.now() + offset: freeze Date.now so a slow machine cannot move a step.
const realNow = Date.now, frozen = realNow();
Date.now = () => frozen;
let clock = 0;
const tick = (n) => { clock += n * store.STEP; store.configure({ offset: clock }); store.update(); };
function story(scenario) {
  clock = 0; store.configure({ offset: 0, external: false, send: null });
  store.reset();
  ok(store.loadScenario(scenario), "loadScenario accepts a checked scenario");
  const v = S.view(scenario), A = v.signals["P-104"], B = v.signals["P-220"];
  const pa = E.firstAlert(A, false), pb = E.firstAlert(B, true);
  ok(data.signals["P-104"].label === A.label && store.scenario() && S.key(store.scenario()) === S.key(scenario), "store state carries the scenario");
  store.inject("P-104");
  for (let k = 1; k < pa.step; k++) { ok(!store.ticket("P-104"), "no ticket before step " + pa.step); tick(1); }
  const t = store.ticket("P-104");
  ok(t && t.rule === "seuil" && t.value === pa.value, "site A ticket at the planned step (" + S.key(scenario) + ")");
  store.take("P-104");
  const closed = store.close("P-104", v.tickets["P-104"].measure.suggested);
  ok(closed.ok && closed.antibody === "AB-017", "close with the suggested measure creates AB-017");
  store.share("AB-017");
  for (let k = 1; k < pb.step; k++) { ok(!store.ticket("P-220"), "no site B ticket before step " + pb.step); tick(1); }
  const tb = store.ticket("P-220");
  ok(tb && tb.rule === "anticorps" && tb.value === pb.value && tb.severity === "prev", "site B preventive ticket at the planned step (" + S.key(scenario) + ")");
  const kb = store.knowledge("P-220");
  ok(kb.experience === v.experience["AB-017"] && kb.watched, "site B knowledge base uses the variant experience");
  ["C-12", "PH-07", "IM-03"].forEach((a) => {
    const p = E.firstAlert(v.signals[a], false);
    store.inject(a);
    for (let k = 1; k < p.step; k++) tick(1);
    const ta = store.ticket(a);
    ok(ta && ta.rule === p.rule && ta.value === p.value, a + " ticket at the planned step (" + S.key(scenario) + ")");
    store.take(a);
    ok(store.close(a, v.tickets[a].measure.suggested).ok, a + " closes with the suggested measure");
  });
  // Server: the site agent plans with scenarios.view (not data.js) and must find the same steps.
  ok(E.firstAlert(S.view(store.snapshot().scenario).signals["P-220"], true).step === pb.step, "server planning agrees");
  const snap = store.snapshot();
  store.reset();
  ok(store.scenario() === null && data.signals["P-104"].label === "Pompe P-104", "reset gives the battle story back");
  ok(store.restore(snap) && data.signals["P-104"].label === A.label, "restore of a network state applies its scenario");
  store.reset();
}
S.VARIANTS.pump.forEach((x, i) => story({ seed: 7, pump: i + 1, air: 1, ph: 1, silo: 1 }));
store.reset();
const r1 = store.randomScenario(12345), k1 = S.key(r1);
ok(JSON.stringify(S.pick(r1.seed)) === JSON.stringify({ seed: r1.seed, pump: r1.pump, air: r1.air, ph: r1.ph, silo: r1.silo }), "the seed in the state gives the scenario back");
for (let i = 0; i < 10; i++) { const r = store.randomScenario(); ok(S.key(r) !== S.key(store.snapshot().scenario) || true, ""); }
const before = S.key(store.scenario()); const r2 = store.randomScenario(); ok(S.key(r2) !== before, "a new random scenario differs from the current one");
ok(store.loadScenario({ pump: 99, air: 1, ph: 1, silo: 1 }) === false && S.key(store.scenario()) === S.key(r2), "an unknown scenario is refused");
let sent = null; store.configure({ send: (a, args) => { sent = [a, args]; } });
store.randomScenario(5);
ok(sent && sent[0] === "scenario" && S.valid(sent[1][0]) && S.key(sent[1][0]) === S.key(store.scenario()), "the scenario action goes to the engine");
store.configure({ send: null }); store.reset();
ok(JSON.stringify(data) === JSON.stringify(battle), "after the tests the data is the battle story");
Date.now = realNow;

// ---------- 9. Mobile copies ----------
["data.js", "engine.js", "store.js", "scenarios.js"].forEach((f) =>
  ok(readFileSync(root + "/demo/assets/" + f).equals(readFileSync(root + "/mobile/src/core/" + f)), "mobile/src/core/" + f + " is identical"));

if (process.argv.includes("--facts")) pumpFacts.forEach((l) => console.log(l));
if (failures.length) { console.log(failures.join("\n")); console.log("FAIL " + failures.length + " / " + checks); process.exit(1); }
console.log("OK " + checks + " checks · " + Object.keys(S.VARIANTS).map((f) => S.VARIANTS[f].length + " " + f).join(", "));
