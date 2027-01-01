/**
 * Sent with every page. Strings may only run and talk to its own code, and no
 * other site can show it inside one of theirs, which matters now that admins
 * sign in here. vercel.json says the same, and tests/headers.test.ts checks it.
 */
export const SAFE: Record<string, string> = {
  "content-security-policy": [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self' data:", "connect-src 'self'", "manifest-src 'self'",
    "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'", "trusted-types 'none'", "require-trusted-types-for 'script'",
  ].join("; "),
  "cross-origin-opener-policy": "same-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=(), payment=()",
  "referrer-policy": "no-referrer",
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
};
