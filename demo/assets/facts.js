// SYNESIS - veracity check of an AI answer (pure functions, no network).
// Rule: the AI may only repeat the numbers of the ticket context. A number of the answer that is not in the
// context (an invented or a computed value), a link or code makes the answer unsafe: the page then shows the
// explanation written for the rule, labelled as such. Used by the Worker (engine/src/index.js) and by the
// Vercel function (demo/api/explain.js). Checked by engine/test/integrity.test.mjs.
(function (root) {
  "use strict";
  // Small counts are often words of the sentence ("3 actions", "1 roulement"), not measures.
  const SMALL = ["0", "1", "2", "3"];

  // "4,9" "4.90" "+16" "0231" -> "4.9" "4.9" "16" "231". Groups like "4 800" give "4" and "800" on both sides.
  function numbers(text) {
    return (String(text || "").match(/\d+(?:[.,]\d+)?/g) || []).map(function (n) { return String(Number(n.replace(",", "."))); });
  }

  // Markdown marks are not useful in a plain text box. Spaces are made simple.
  function clean(text) {
    return String(text || "").replace(/[*#`_>]/g, "").replace(/\s+/g, " ").trim();
  }

  // { ok, text, unknown: [numbers not in the context], reason: "" | "number" | "link" | "empty" }
  function check(text, context) {
    const t = clean(text);
    if (!t) return { ok: false, text: "", unknown: [], reason: "empty" };
    if (/https?:|www\.|<\/?[a-z]/i.test(t)) return { ok: false, text: t, unknown: [], reason: "link" };
    const known = {};
    numbers(context).concat(SMALL).forEach(function (n) { known[n] = true; });
    const unknown = numbers(t).filter(function (n, i, all) { return !known[n] && all.indexOf(n) === i; });
    return { ok: unknown.length === 0, text: t, unknown: unknown, reason: unknown.length ? "number" : "" };
  }

  const facts = { numbers: numbers, clean: clean, check: check };
  root.SynesisFacts = facts;
  if (typeof module !== "undefined" && module.exports) module.exports = facts;
})(typeof window !== "undefined" ? window : globalThis);
