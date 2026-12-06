// Vercel serverless function: GET /api/config -> { clerkPublishableKey }
// The static login page (assets/login.js) asks this file for the Clerk publishable key, so no key is written
// in the code. The key is public by design (every browser that shows the Clerk box receives it), but it stays
// out of the repository. Set it in Vercel > Project > Settings > Environment Variables: CLERK_PUBLISHABLE_KEY.
// With the Worker (engine/), the login page uses GET /auth/config instead.

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const key = process.env.CLERK_PUBLISHABLE_KEY;
  // Only a Clerk publishable key may leave the server (pk_test_ or pk_live_), never another value.
  const ok = typeof key === "string" && /^pk_(test|live)_[A-Za-z0-9+/=_-]{10,200}$/.test(key);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).json({ clerkPublishableKey: ok ? key : null });
};
