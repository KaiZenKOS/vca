// Make one entry of the ACCOUNTS secret (a company account with a PBKDF2 password hash),
// or a random SESSION_SECRET. Node 22, no dependency. Same hash settings as the Worker (src/auth.js).
//
//   node scripts/account.mjs --email ana@example.com --name "Ana Martin" --company "Groupe Exemple" --role manager [--password p]
//   node scripts/account.mjs --secret
//
// Without --password, the script makes a strong password and shows it once, on the terminal only (stderr).
// The JSON entry goes to stdout. ACCOUNTS is a JSON array of these entries.
const ROLES = ["manager", "technicien"];
const ITERATIONS = 100000; // the highest PBKDF2 count that Workers accept
const WORDS = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i: easy to read and to type

const HELP = `Usage:
  node scripts/account.mjs --email <e-mail> --name "<name>" --company "<company>" --role manager|technicien [--password <password>] [--iterations <n>]
  node scripts/account.mjs --secret

--secret      print a random SESSION_SECRET (64 characters)
--password    the password (10 characters or more). Without it, a strong password is made and shown once.
--iterations  PBKDF2 iterations, 1 to ${ITERATIONS} (default ${ITERATIONS}, the Workers maximum)`;

function stop(message) {
  console.error(message + "\n\n" + HELP);
  process.exit(1);
}

function readArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) stop("Unknown argument: " + arg);
    const key = arg.slice(2);
    if (key === "secret" || key === "help") { out[key] = true; continue; }
    if (!["email", "name", "company", "role", "password", "iterations"].includes(key)) stop("Unknown option: " + arg);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) stop("Missing value for " + arg);
    out[key] = value;
    i++;
  }
  return out;
}

function b64url(bytes) { return Buffer.from(bytes).toString("base64url"); }

// E-mail check: "name@domain.tld", one "@", no space, a dot inside the domain part (not first, not last).
// Same result as /^[^\s@]+@[^\s@]+\.[^\s@]+$/, but in linear time (no backtracking).
function validEmail(text) {
  const m = /^([^\s@]+)@([^\s@]+)$/.exec(text);
  return m !== null && m[2].slice(1, -1).includes(".");
}

// Random characters from WORDS without modulo bias.
function randomWords(count) {
  let text = "";
  while (text.length < count) {
    for (const b of crypto.getRandomValues(new Uint8Array(count * 2))) {
      if (b < 248 && text.length < count) text += WORDS[b % WORDS.length]; // 248 = 8 x 31
    }
  }
  return text;
}

// 4 groups of 5 characters: about 99 bits of entropy.
function makePassword() {
  return randomWords(20).match(/.{5}/g).join("-");
}

async function hashPassword(password, iterations) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return "pbkdf2-sha256$" + iterations + "$" + Buffer.from(salt).toString("base64") + "$" + Buffer.from(bits).toString("base64");
}

const args = readArgs(process.argv.slice(2));
if (args.help) { console.log(HELP); process.exit(0); }
if (args.secret) {
  console.log(b64url(crypto.getRandomValues(new Uint8Array(48))));
  process.exit(0);
}

const email = (args.email || "").trim().toLowerCase();
const name = (args.name || "").trim();
const company = (args.company || "").trim();
const role = (args.role || "").trim();
const iterations = args.iterations === undefined ? ITERATIONS : Number(args.iterations);
if (!validEmail(email) || email.length > 254) stop("Give a valid --email.");
if (!name || name.length > 80) stop("Give a --name (80 characters or less).");
if (!company || company.length > 80) stop("Give a --company (80 characters or less).");
if (!ROLES.includes(role)) stop("--role must be manager or technicien.");
if (!Number.isInteger(iterations) || iterations < 1 || iterations > ITERATIONS) stop("--iterations must be an integer from 1 to " + ITERATIONS + ".");
if (args.password !== undefined && args.password.length < 10) stop("The password must have 10 characters or more.");

const password = args.password === undefined ? makePassword() : args.password;
if (args.password === undefined) console.error("Password for " + email + " (shown once, keep it safe): " + password);
console.log(JSON.stringify({ email, name, company, role, password: await hashPassword(password, iterations) }));
