// Shared between proxy.ts (edge-light, no DB) and the session module.
export const SESSION_COOKIE = "pm_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

// One rule for usernames everywhere (admin form, sign-up, HTML pattern=).
export const USERNAME_REGEX = /^[a-z0-9._-]{3,32}$/;
export const USERNAME_HTML_PATTERN = "[a-zA-Z0-9._\\-]{3,32}"; // lower-cased on the server

// Length matters far more than complexity rules. 8 is the common floor;
// login rate limiting (rate-limit.ts) makes online guessing impractical.
export const PASSWORD_MIN_LENGTH = 8;

/** Sign-ups waiting for approval. A cap so a bot can't fill the table. */
export const MAX_PENDING_SIGNUPS = 20;
