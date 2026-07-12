import type { Collector } from "../collector";
import type { FetchResult } from "../fetcher";

/**
 * Response-header analysis (real, from the live response).
 *
 * Evaluates transport security, the standard security-header set, cookie
 * flags, and caching — all directly observable and mapped to rule ids.
 */
export function analyzeHeaders(page: FetchResult, collector: Collector) {
  const h = page.headers;
  const finalUrl = page.finalUrl;
  const isHttps = finalUrl.startsWith("https://");
  let loopback = false;
  try {
    const host = new URL(finalUrl).hostname;
    loopback = host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    /* ignore */
  }

  // ── Transport security ──────────────────────────────────────────────
  if (loopback) {
    // Plain HTTP on a loopback dev host is expected — record context only.
    collector.note("http", "Transport security", true, "Loopback dev host — transport checks skipped.");
  } else if (!isHttps) {
    collector.confirm(
      "insecure-transport",
      "http",
      "Transport security",
      `The page is served over plain HTTP (${finalUrl}), so all traffic — including any credentials — is unencrypted and tamperable.`
    );
  } else {
    const hsts = h.get("strict-transport-security");
    if (!hsts) {
      collector.confirm(
        "missing-security-headers",
        "http",
        "Strict-Transport-Security",
        "Served over HTTPS but no Strict-Transport-Security (HSTS) header, so browsers may still attempt insecure connections."
      );
    }
    collector.clear("insecure-transport", "http", "Transport security", "Served over HTTPS.");
  }

  // ── Security header set ─────────────────────────────────────────────
  const csp = h.get("content-security-policy");
  const xfo = h.get("x-frame-options");
  const xcto = h.get("x-content-type-options");
  const refpol = h.get("referrer-policy");
  const perm = h.get("permissions-policy");
  const missing: string[] = [];
  if (!csp) missing.push("Content-Security-Policy");
  if (!xfo && !(csp && /frame-ancestors/i.test(csp))) missing.push("X-Frame-Options / frame-ancestors");
  if (!xcto) missing.push("X-Content-Type-Options");
  if (!refpol) missing.push("Referrer-Policy");
  if (!perm) missing.push("Permissions-Policy");

  if (missing.length > 0) {
    collector.confirm(
      "missing-security-headers",
      "http",
      "Security headers",
      `Missing ${missing.length} baseline security header${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}.`
    );
  } else {
    collector.clear(
      "missing-security-headers",
      "http",
      "Security headers",
      "Content-Security-Policy, frame protection, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy are all present."
    );
  }

  // ── Cookie flags ────────────────────────────────────────────────────
  // getSetCookie() returns each Set-Cookie separately (Node 18.14+/undici).
  const cookies: string[] =
    typeof h.getSetCookie === "function" ? h.getSetCookie() : [];
  if (cookies.length > 0) {
    const weak = cookies.filter((c) => {
      const lc = c.toLowerCase();
      // Only flag cookies that look like sessions/auth.
      const looksAuth = /(sess|sid|auth|token|jwt|login|user)/i.test(c.split("=")[0]);
      return looksAuth && (!lc.includes("secure") || !lc.includes("httponly"));
    });
    if (weak.length > 0) {
      const names = weak.map((c) => c.split("=")[0]).join(", ");
      collector.confirm(
        "insecure-cookies",
        "http",
        "Cookie flags",
        `Session-like cookie(s) set without both Secure and HttpOnly flags: ${names}. These are readable by scripts and can be sent over plaintext.`
      );
    } else {
      collector.clear(
        "insecure-cookies",
        "http",
        "Cookie flags",
        "Session-like cookies carry Secure and HttpOnly."
      );
    }
  }

  // ── Static-asset caching (informational signal for performance) ─────
  // Checked properly per-asset in the assets analyzer; here we note the doc.
  const cacheControl = h.get("cache-control");
  collector.note(
    "http",
    "Server",
    true,
    `Server: ${h.get("server") ?? "unknown"} · X-Powered-By: ${h.get("x-powered-by") ?? "not disclosed"} · Cache-Control: ${cacheControl ?? "none"}`
  );
}
