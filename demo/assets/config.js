// SYNESIS - public configuration for a static host (Vercel, Netlify), where no Worker gives GET /auth/config.
// The Clerk publishable key is PUBLIC by design: every browser that shows the Clerk box receives it.
// It is not a secret. Never put a secret key (sk_...) here or anywhere in demo/.
// With the Worker, the login page uses GET /auth/config (the CLERK_PUBLISHABLE_KEY variable) and ignores this file.
window.SYNESIS_CONFIG = {
  clerkPublishableKey: "pk_test_Y2xlYW4tbXVkZmlzaC0xMzkyLmNsZXJrLmFjY291bnRzLmRldiQ"
};
