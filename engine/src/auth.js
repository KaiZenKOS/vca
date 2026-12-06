// Company accounts and sessions for SYNESIS. WebCrypto only, no dependency.
// - The accounts come from the secret ACCOUNTS: a JSON array of {email, name, company, role, password}.
//   password = "pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>" (see scripts/account.mjs).
// - A token = base64url(JSON payload) + "." + base64url(HMAC-SHA256 of the payload part).
//   The key is the secret SESSION_SECRET. Two kinds: "session" (in the cookie) and "join" (in the QR code link).
//   A session token is never accepted as a join token, and the reverse ("typ" is checked).
// - If SESSION_SECRET is missing or invalid, nothing is valid: all sign-in ways are off (fail closed).
//   If only ACCOUNTS is missing or invalid, the team login is off; the guest and Clerk ways still work.
// - Other ways in: a guest session (2 h, a private demo network), and Clerk (e-mail code). For Clerk, the
//   page sends the Clerk session token once; we check it here (RS256, JWKS of the instance) and then
//   only our own cookie counts. The Clerk key is public (CLERK_PUBLISHABLE_KEY). No Clerk secret key.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const ROLES = ["manager", "technicien"];
export const GUEST = "invite"; // "sub" of a technician who joined with the QR code
export const PROVIDERS = ["team", "clerk", "guest", "join"];
export const SESSION_HOURS = 12;
export const GUEST_HOURS = 8; // technician who joined with the QR code
export const TRIAL_HOURS = 2; // « Tester sans compte »
export const CLERK_HOURS = 12;
const NET = /^[a-z0-9]{4,12}$/; // same pattern as the demo network id in index.js and link.js
const NET_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
export const JOIN_MINUTES = 15;
const MIN_SECRET = 32;
const MAX_ITERATIONS = 100000; // the highest PBKDF2 count that Workers accept
const COOKIE_HTTPS = "__Host-synesis";
const COOKIE_HTTP = "synesis";
const HASH = /^pbkdf2-sha256\$(\d{1,6})\$([A-Za-z0-9+/]+={0,2})\$([A-Za-z0-9+/]+={0,2})$/;
const B64URL = /^[A-Za-z0-9_-]+$/;

function seconds() { return Math.floor(Date.now() / 1000); }

// ----- base64 and base64url -----
function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromB64(text) {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// Remove the "=" padding at the end. A loop, not the regex /=+$/ (slow on a long run of "=").
function trimPad(text) {
  let end = text.length;
  while (end > 0 && text.charAt(end - 1) === "=") end--;
  return text.slice(0, end);
}

function toB64url(bytes) { return trimPad(toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_")); }

// Throws on a bad length: the caller treats it as an invalid token.
function fromB64url(text) {
  const s = text.replace(/-/g, "+").replace(/_/g, "/");
  return fromB64(s + "===".slice((s.length + 3) % 4));
}

// ----- Configuration (read once per secret value) -----
// Memo of the checked configuration. It holds only values of env, never data of a request.
const cache = { secret: undefined, accounts: undefined, clerk: undefined, value: null };

function field(value, max) {
  return typeof value === "string" && value.trim() && value.length <= max ? value.trim() : null;
}

function readAccount(a) {
  if (!a || typeof a !== "object") return null;
  const email = field(a.email, 254);
  const name = field(a.name, 80);
  const company = field(a.company, 80);
  const m = typeof a.password === "string" ? HASH.exec(a.password) : null;
  if (!email || email.indexOf("@") < 1 || !name || !company || ROLES.indexOf(a.role) === -1 || !m) return null;
  const iterations = Number(m[1]);
  if (iterations < 1 || iterations > MAX_ITERATIONS) return null;
  const salt = fromB64(m[2]);
  const hash = fromB64(m[3]);
  if (salt.length < 16 || hash.length !== 32) return null;
  return { email: email.toLowerCase(), name: name, company: company, role: a.role, iterations: iterations, salt: salt, hash: hash };
}

// The team accounts as a Map (e-mail -> account), or null when ACCOUNTS is missing or invalid.
function readAccounts(raw) {
  let list;
  try { list = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return null; }
  if (!Array.isArray(list) || list.length === 0) return null;
  const accounts = new Map();
  for (const item of list) {
    let account = null;
    try { account = readAccount(item); } catch (e) { account = null; }
    if (!account || accounts.has(account.email)) return null; // one bad or double entry: all off
    accounts.set(account.email, account);
  }
  return accounts;
}

// Clerk publishable key: "pk_test_" or "pk_live_" + base64(<Frontend API host> + "$").
// Returns {key, host}, or null when the key is missing or not valid.
export function clerkKey(pk) {
  if (typeof pk !== "string") return null;
  const m = /^pk_(test|live)_([A-Za-z0-9+/_-]+={0,2})$/.exec(pk.trim());
  if (!m) return null;
  let text;
  try { text = new TextDecoder().decode(fromB64url(trimPad(m[2]))); } catch (e) { return null; }
  if (!text.endsWith("$")) return null;
  const host = text.slice(0, -1).toLowerCase();
  if (host.length > 200 || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return null;
  return { key: pk.trim(), host: host };
}

function build(secret, raw, pk) {
  if (typeof secret !== "string" || secret.length < MIN_SECRET) return null;
  const accounts = readAccounts(raw);
  const first = accounts ? accounts.values().next().value : null;
  return {
    secret: secret,
    key: null, // the HMAC key, imported on first use (see hmacKey)
    accounts: accounts, // null: the team login is off
    // Unknown e-mail: one PBKDF2 run on this dummy, so the answer takes the same time.
    dummy: { iterations: first ? first.iterations : MAX_ITERATIONS, salt: new Uint8Array(16), hash: new Uint8Array(32) },
    clerk: clerkKey(pk) // null: no Clerk sign-in
  };
}

// The checked configuration, or null (SESSION_SECRET missing: every sign-in way is off).
export function config(env) {
  const secret = env ? env.SESSION_SECRET : undefined;
  const raw = env ? env.ACCOUNTS : undefined;
  const pk = env ? env.CLERK_PUBLISHABLE_KEY : undefined;
  if (cache.secret === secret && cache.accounts === raw && cache.clerk === pk) return cache.value;
  let value = null;
  try { value = build(secret, raw, pk); } catch (e) { value = null; }
  if (!value) console.warn(JSON.stringify({ level: "warn", source: "auth", message: "SESSION_SECRET (32 characters or more) is missing or invalid. Login is off." }));
  else if (!value.accounts) console.warn(JSON.stringify({ level: "warn", source: "auth", message: "ACCOUNTS is missing or invalid. The team login is off." }));
  if (value && pk && !value.clerk) console.warn(JSON.stringify({ level: "warn", source: "auth", message: "CLERK_PUBLISHABLE_KEY is not valid. Clerk sign-in is off." }));
  Object.assign(cache, { secret: secret, accounts: raw, clerk: pk, value: value });
  return value;
}

// ----- Passwords -----
async function pbkdf2(password, salt, iterations, bytes) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iterations }, key, bytes * 8));
}

// Constant-time compare (Cloudflare Workers best practices): both values are hashed with SHA-256 first, so the
// compare always works on 32 bytes and never stops early on a length difference.
async function same(a, b) {
  const x = new Uint8Array(await crypto.subtle.digest("SHA-256", a));
  const y = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(x, y);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// The account if the e-mail (any case) and the password match, else null.
// Always one PBKDF2 run, also for an unknown e-mail or an empty password.
export async function checkPassword(cfg, email, password) {
  if (!cfg.accounts) return null;
  const account = cfg.accounts.get(String(email || "").trim().toLowerCase()) || null;
  const target = account && password ? account : cfg.dummy;
  const got = await pbkdf2(password || "-", target.salt, target.iterations, target.hash.length);
  const ok = await same(got, target.hash);
  return ok && account && target === account ? account : null;
}

// ----- Tokens -----
// The key object is kept, not a pending promise: a request must not wait on work started by another request.
async function hmacKey(cfg) {
  if (!cfg.key) cfg.key = await crypto.subtle.importKey("raw", enc.encode(cfg.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return cfg.key;
}

async function sign(cfg, payload) {
  const body = toB64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(cfg), enc.encode(body)));
  return body + "." + toB64url(sig);
}

// The payload if the signature is good (constant-time check), the kind is "typ" and it is not expired.
async function open(cfg, token, typ) {
  if (typeof token !== "string" || token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !B64URL.test(parts[0]) || !B64URL.test(parts[1])) return null;
  let sig;
  try { sig = fromB64url(parts[1]); } catch (e) { return null; }
  if (sig.length !== 32) return null;
  if (!(await crypto.subtle.verify("HMAC", await hmacKey(cfg), sig, enc.encode(parts[0])))) return null;
  let payload;
  try { payload = JSON.parse(dec.decode(fromB64url(parts[0]))); } catch (e) { return null; }
  if (!payload || typeof payload !== "object" || payload.v !== 1 || payload.typ !== typ) return null;
  if (typeof payload.exp !== "number" || payload.exp <= seconds()) return null;
  return payload;
}

// user = {sub, name, company, role, prov, net?, guest?}. prov: "team" | "clerk" | "guest" | "join".
// net: the demo network of this session (guest and Clerk: their own network; join: the network of the QR code).
export function sessionToken(cfg, user, hours) {
  const iat = seconds();
  const payload = { v: 1, typ: "session", sub: user.sub, name: user.name, company: user.company, role: user.role, prov: user.prov, iat: iat, exp: iat + hours * 3600 };
  if (user.net) payload.net = user.net;
  if (user.guest) payload.guest = true;
  return sign(cfg, payload);
}

export async function readSession(cfg, token) {
  const p = await open(cfg, token, "session");
  if (!p || typeof p.sub !== "string" || typeof p.name !== "string" || typeof p.company !== "string" || ROLES.indexOf(p.role) === -1) return null;
  if (p.net !== undefined && (typeof p.net !== "string" || !NET.test(p.net))) return null;
  if (p.guest !== undefined && p.guest !== true) return null;
  if (p.prov === undefined) p.prov = p.sub === GUEST ? "join" : "team"; // token made before "prov" existed
  if (PROVIDERS.indexOf(p.prov) === -1) return null;
  return p;
}

// ----- Demo networks of a session -----
// A new random network (a guest): 10 characters, about 50 bits.
export function randomNet() {
  let net = "";
  while (net.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && net.length < 10) net += NET_CHARS[b % NET_CHARS.length]; // 248 = 8 x 31: no bias
    }
  }
  return net;
}

// The network of a Clerk user: the same on every device, and nobody can compute it without SESSION_SECRET.
export async function clerkNet(cfg, sub) {
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(cfg), enc.encode("clerk-net:" + sub)));
  let net = "";
  for (let i = 0; i < 10; i++) net += NET_CHARS[mac[i] % NET_CHARS.length];
  return net;
}

// A short random id (the "sub" of a guest).
export function randomId() { return toB64url(crypto.getRandomValues(new Uint8Array(12))); }

// Join link of the QR code: one demo network, one company, valid 15 min. Returns {token, exp} (exp in seconds).
export async function joinToken(cfg, net, company) {
  const exp = seconds() + JOIN_MINUTES * 60;
  return { token: await sign(cfg, { v: 1, typ: "join", net: net, company: company, exp: exp }), exp: exp };
}

export async function readJoin(cfg, token) {
  const p = await open(cfg, token, "join");
  if (!p || typeof p.net !== "string" || typeof p.company !== "string") return null;
  return p;
}

// ----- Cookies -----
// https: "__Host-synesis" with Secure. http (local test only): "synesis". On https only the "__Host-" name
// is read: a cookie without the prefix can be set by a sub-domain or by plain http.
function tokens(request) {
  const https = new URL(request.url).protocol === "https:";
  const found = {};
  (request.headers.get("Cookie") || "").split(";").forEach(function (part) {
    const i = part.indexOf("=");
    if (i < 0) return;
    const name = part.slice(0, i).trim();
    if ((name === COOKIE_HTTPS || name === COOKIE_HTTP) && !found[name]) found[name] = part.slice(i + 1).trim();
  });
  return (https ? [found[COOKIE_HTTPS]] : [found[COOKIE_HTTPS], found[COOKIE_HTTP]]).filter(Boolean);
}

// The session of the request ({sub, name, company, role, ...}), or null.
export async function session(request, env) {
  const cfg = config(env);
  if (!cfg) return null;
  for (const token of tokens(request)) {
    const user = await readSession(cfg, token);
    if (user) return user;
  }
  return null;
}

export function cookie(url, token, maxAge) {
  const https = url.protocol === "https:";
  return (https ? COOKIE_HTTPS : COOKIE_HTTP) + "=" + token + "; Max-Age=" + maxAge + "; Path=/; HttpOnly; SameSite=Lax" + (https ? "; Secure" : "");
}

export function clearCookies() {
  return [
    COOKIE_HTTPS + "=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure",
    COOKIE_HTTP + "=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax"
  ];
}

// ----- Request checks -----
// A form or a fetch from a page of this site. No Origin and no Sec-Fetch-Site: refused.
export function sameOrigin(request, url) {
  const origin = request.headers.get("Origin");
  if (origin) return origin === url.origin;
  return request.headers.get("Sec-Fetch-Site") === "same-origin";
}

// The page to open after the login: a local path only, else "/".
// Refused: "//host", "/\host", a scheme, spaces and control characters (a browser removes tabs and new lines,
// so "/\t/host" would become "//host"), and the /auth/ endpoints.
export function safeNext(next) {
  if (typeof next !== "string" || next.length > 512 || !next.startsWith("/")) return "/";
  // \s already holds \x09-\x0d: the class lists the other control characters only (same set as before).
  if (/^\/[/\\]/.test(next) || /[\\\s\x00-\x08\x0e-\x1f\x7f]/.test(next) || /^\/auth(\/|$)/.test(next)) return "/";
  try {
    if (new URL(next, "https://synesis.invalid").host !== "synesis.invalid") return "/";
  } catch (e) { return "/"; }
  return next;
}

// Rate limits (Workers Rate Limiting bindings), per IP. No binding: no limit.
// LOGIN_LIMIT: team login, 10 tries per minute. GUEST_LIMIT: guest sessions and Clerk sign-ins, 30 per minute
// (many people of one event can share one IP address).
async function allow(limiter, kind, request) {
  if (!limiter || typeof limiter.limit !== "function") return true;
  try {
    const out = await limiter.limit({ key: kind + ":" + (request.headers.get("CF-Connecting-IP") || "local") });
    return !out || out.success !== false;
  } catch (e) {
    return true;
  }
}

export function allowLogin(env, request) { return allow(env.LOGIN_LIMIT, "login", request); }
export function allowGuest(env, request, kind) { return allow(env.GUEST_LIMIT, kind || "guest", request); }

// ----- Clerk session token (RS256 JWT), checked once, then replaced by our own cookie -----
// Docs: clerk.com/docs/guides/sessions/manual-jwt-verification. Checks: alg RS256, signature with the
// key of the instance JWKS (by "kid"), iss, exp and nbf (5 s skew), azp when present, sts not "pending".
const SKEW = 5;
const JWKS_TTL = 10 * 60 * 1000;
const JWKS_RETRY = 60 * 1000; // an unknown "kid": fetch the JWKS again at most once a minute
const jwksCache = new Map(); // url -> {at, keys: Map(kid -> CryptoKey)}

async function fetchJwks(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("jwks " + res.status);
  const body = await res.json();
  const keys = new Map();
  for (const jwk of (body && Array.isArray(body.keys) ? body.keys : [])) {
    if (!jwk || jwk.kty !== "RSA" || typeof jwk.kid !== "string" || (jwk.alg && jwk.alg !== "RS256") || (jwk.use && jwk.use !== "sig")) continue;
    try {
      keys.set(jwk.kid, await crypto.subtle.importKey("jwk", { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    } catch (e) { /* skip a bad key */ }
  }
  return keys;
}

async function jwksKey(url, kid) {
  let entry = jwksCache.get(url);
  const now = Date.now();
  if (!entry || now - entry.at > JWKS_TTL || (!entry.keys.has(kid) && now - entry.at > JWKS_RETRY)) {
    try {
      entry = { at: now, keys: await fetchJwks(url) };
      jwksCache.set(url, entry);
    } catch (e) {
      console.warn(JSON.stringify({ level: "warn", source: "auth", message: "Clerk JWKS not available", error: String((e && e.message) || e).slice(0, 200) }));
      if (!entry) return null;
    }
  }
  return entry.keys.get(kid) || null;
}

function jsonPart(text) {
  try { return JSON.parse(dec.decode(fromB64url(text))); } catch (e) { return null; }
}

// The checked claims of a Clerk session token, or {error}. opts = {origin, jwksUrl}.
export async function verifyClerk(cfg, token, opts) {
  if (!cfg.clerk) return { error: "clerk_off" };
  if (typeof token !== "string" || token.length > 8192) return { error: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every(function (p) { return B64URL.test(p); })) return { error: "malformed" };
  const header = jsonPart(parts[0]);
  const claims = jsonPart(parts[1]);
  if (!header || !claims || typeof claims !== "object") return { error: "malformed" };
  if (header.alg !== "RS256" || typeof header.kid !== "string") return { error: "bad_alg" };
  const key = await jwksKey(opts.jwksUrl, header.kid);
  if (!key) return { error: "unknown_key" };
  let sig;
  try { sig = fromB64url(parts[2]); } catch (e) { return { error: "malformed" }; }
  const good = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, enc.encode(parts[0] + "." + parts[1]));
  if (!good) return { error: "bad_signature" };
  const now = seconds();
  if (claims.iss !== "https://" + cfg.clerk.host) return { error: "bad_iss" };
  if (typeof claims.exp !== "number" || claims.exp + SKEW <= now) return { error: "expired" };
  if (claims.nbf !== undefined && (typeof claims.nbf !== "number" || claims.nbf - SKEW > now)) return { error: "not_yet" };
  if (claims.azp !== undefined && claims.azp !== opts.origin) return { error: "bad_azp" };
  if (claims.sts === "pending") return { error: "pending" };
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128) return { error: "bad_sub" };
  return { claims: claims };
}
