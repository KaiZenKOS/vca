// SYNESIS - public configuration for a static host without functions (python http.server, Netlify).
// No key is written here. On Vercel the login page gets the Clerk publishable key from GET /api/config
// (demo/api/config.js reads the environment variable CLERK_PUBLISHABLE_KEY). With the Worker, from GET /auth/config.
// For a local test with Clerk, put your own publishable key (pk_test_...) here, and do not commit it.
// Never put a secret key (sk_...) here or anywhere in demo/.
window.SYNESIS_CONFIG = {
  clerkPublishableKey: null
};
