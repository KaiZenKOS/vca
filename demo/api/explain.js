// Vercel serverless function: POST /api/explain  { "ticketId": "MT-0232" }
// Returns { text, model } or an error status. The browser shows a pre-written
// fallback when this fails, labelled as such.
//
// Ship Clean rules applied here:
// - The API key stays on the server (env var AI_API_KEY). Never in the client.
// - The client sends only a ticket id. The server builds the prompt from its own
//   whitelist below, so a user cannot inject text into the prompt.
// - Input is validated, the upstream call has a timeout, errors do not leak details.
//
// Environment variables (Vercel > Project > Settings > Environment Variables):
//   AI_API_URL  full URL of an OpenAI-compatible chat/completions endpoint
//               (Infomaniak AI Tools or Mistral). See CLAUDE.md.
//   AI_API_KEY  the API token
//   AI_MODEL    model name, for example a Mistral Small model offered by the provider

const TICKETS = {
  "MT-0229": "Site C, capteur de pH. La valeur saute de plus de 2 unités entre deux mesures. Cause probable : sonde abîmée par le produit chimique. Action proposée : remplacer la sonde et vérifier sa compatibilité chimique.",
  "MT-0230": "Site C, compresseur C-12. La consommation monte de plus de 15 % à production égale. Cause probable : fuite sur le réseau d'air comprimé. Action proposée : ronde ultrason et remplacement des raccords.",
  "MT-0231": "Site A, pompe centrifuge P-104. Vibration 7,1 mm/s, seuil 4,5 mm/s, hausse sur 48 h. Cause probable : roulement usé côté accouplement. Action proposée : remplacer le roulement.",
  "MT-0232": "Site B, pompe centrifuge P-220. Vibration 3,4 mm/s en hausse, encore sous le seuil de 4,5 mm/s. Profil identique à l'anticorps AB-017 créé sur la pompe P-104 du site A : roulement côté accouplement usé. Action proposée : planifier le remplacement du roulement."
};

const SYSTEM_PROMPT =
  "Tu es l'assistant de maintenance de SYNESIS. Les données sont synthétiques. " +
  "Explique en français simple, en 3 phrases courtes maximum : la cause probable, la preuve, l'action conseillée. " +
  "N'invente aucun chiffre qui n'est pas dans le contexte.";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  const ticketId = body && body.ticketId;
  if (typeof ticketId !== "string" || !Object.prototype.hasOwnProperty.call(TICKETS, ticketId)) {
    return res.status(400).json({ error: "unknown_ticket" });
  }

  const url = process.env.AI_API_URL;
  const key = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!url || !key || !model) {
    return res.status(503).json({ error: "ai_not_configured" });
  }

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 8000);
  try {
    const upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        model: model,
        temperature: 0.2,
        max_tokens: 220,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: "Contexte du ticket " + ticketId + " : " + TICKETS[ticketId] }
        ]
      }),
      signal: controller.signal
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: "ai_upstream_error" });
    }
    const json = await upstream.json();
    const text = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
    if (typeof text !== "string" || text.trim() === "") {
      return res.status(502).json({ error: "ai_empty_answer" });
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ text: text.trim().slice(0, 1200), model: model });
  } catch (err) {
    return res.status(504).json({ error: "ai_timeout_or_network" });
  } finally {
    clearTimeout(timer);
  }
};

function safeParse(s) {
  try { return JSON.parse(s); } catch (e) { return null; }
}
