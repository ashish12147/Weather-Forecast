import type { AuditInput } from "../../types";
import type { Collector } from "../collector";
import { safeFetch } from "../fetcher";

/**
 * Endpoint discovery probes — passive GET/HEAD requests to well-known paths
 * on the user's own origin. This is where a few genuinely valuable checks
 * live: whether a private route answers unauthenticated (a real,
 * credential-free auth-guard test), and whether robots/sitemap/privacy/reset
 * routes exist.
 *
 * All requests are unauthenticated GETs to standard paths — no fuzzing, no
 * enumeration, no writes.
 */

function looksLikeLogin(body: string): boolean {
  const lc = body.toLowerCase();
  const hasPasswordField = /<input[^>]+type=["']?password/i.test(body);
  const hasAuthWords =
    /(sign in|log in|login|sign-in|log-in|authenticate|forgot password|create account|continue with)/i.test(
      lc
    );
  return hasPasswordField || hasAuthWords;
}

async function probe(origin: string, path: string) {
  return safeFetch(new URL(path, origin).toString(), {
    timeoutMs: 9000,
    maxBytes: 400_000,
    redirect: "follow",
  });
}

export async function analyzeDiscovery(
  input: AuditInput,
  origin: string,
  collector: Collector
) {
  // ── robots.txt + sitemap.xml ────────────────────────────────────────
  const [robots, sitemap] = await Promise.all([
    probe(origin, "/robots.txt"),
    probe(origin, "/sitemap.xml"),
  ]);
  const hasRobots = robots.status === 200 && /user-agent/i.test(robots.body);
  const hasSitemap =
    sitemap.status === 200 && /<urlset|<sitemapindex/i.test(sitemap.body);
  if (!hasRobots || !hasSitemap) {
    const miss = [!hasRobots && "robots.txt", !hasSitemap && "sitemap.xml"]
      .filter(Boolean)
      .join(" and ");
    collector.confirm(
      "no-sitemap-robots",
      "discovery",
      "robots.txt & sitemap",
      `Missing ${miss}, which slows search discovery and can let preview deploys get indexed.`
    );
  } else {
    collector.clear(
      "no-sitemap-robots",
      "discovery",
      "robots.txt & sitemap",
      "Both robots.txt and sitemap.xml are served."
    );
  }

  // ── Privacy policy (relevant when data is collected) ────────────────
  const privacyPaths = ["/privacy", "/privacy-policy", "/legal/privacy", "/policies/privacy"];
  let privacyFound = false;
  for (const p of privacyPaths) {
    const r = await probe(origin, p);
    if (r.status === 200 && r.body.length > 250 && /privacy/i.test(r.body)) {
      privacyFound = true;
      break;
    }
  }
  if (privacyFound) {
    collector.clear(
      "no-privacy-policy",
      "discovery",
      "Privacy policy",
      "A privacy policy page is published."
    );
  } else {
    collector.confirm(
      "no-privacy-policy",
      "discovery",
      "Privacy policy",
      "No privacy policy page was found at the common paths (/privacy, /privacy-policy)."
    );
  }

  // ── Password reset route (relevant when auth + login present) ───────
  if (input.risk.usesAuth || input.flows.includes("login")) {
    let resetFound = false;
    for (const p of ["/forgot-password", "/reset-password", "/forgot", "/auth/forgot-password"]) {
      const r = await probe(origin, p);
      if (r.status === 200 || (r.status >= 300 && r.status < 400)) {
        resetFound = true;
        break;
      }
    }
    if (resetFound) {
      collector.clear(
        "no-password-reset",
        "discovery",
        "Password reset",
        "A password-reset route responds."
      );
    } else {
      collector.confirm(
        "no-password-reset",
        "discovery",
        "Password reset",
        "No password-reset route was found, so users who forget their password have no self-service recovery."
      );
    }
  }

  // ── Unauthenticated private-route probe (the strong one) ────────────
  // Follow redirects so a trailing-slash/canonical hop doesn't look like a
  // login gate; then judge the *destination* by URL and content.
  const isLoginPath = (u: string) => /(login|sign-?in|sign-?up|auth|account\/login)/i.test(u);
  const guardProbe = async (path: string, ruleId: string, label: string) => {
    const r = await safeFetch(new URL(path, origin).toString(), {
      timeoutMs: 9000,
      maxBytes: 400_000,
      redirect: "follow",
    });

    if (r.status === 401 || r.status === 403) {
      collector.clear(ruleId, "discovery", label, `Unauthenticated request to ${path} was rejected (HTTP ${r.status}) — the route is gated.`);
      return;
    }
    if (r.status !== 200 || !r.body) return; // 404/other: route absent here

    const landedOnLogin = isLoginPath(r.finalUrl) || looksLikeLogin(r.body);
    if (landedOnLogin) {
      collector.clear(
        ruleId,
        "discovery",
        label,
        r.redirected
          ? `Unauthenticated request to ${path} was redirected to a sign-in page (${new URL(r.finalUrl).pathname}) — the route is gated.`
          : `Unauthenticated request to ${path} returned a login page — the route is gated.`
      );
    } else {
      collector.confirm(
        ruleId,
        "discovery",
        label,
        `Unauthenticated GET ${path} returned HTTP 200 with app content and no sign-in prompt${r.redirected ? ` (after redirect to ${new URL(r.finalUrl).pathname})` : ""} — the route appears to render without a server-side auth guard.`
      );
    }
  };

  if (input.risk.hasAdminFeatures || input.flows.includes("admin-panel")) {
    for (const p of ["/admin", "/admin/dashboard", "/administrator"]) {
      const before = collector.has("admin-route-unguarded");
      await guardProbe(p, "admin-route-unguarded", "Admin route guard");
      if (!before && collector.has("admin-route-unguarded")) break;
    }
  }
  if (input.flows.includes("dashboard") && input.risk.usesAuth) {
    for (const p of ["/dashboard", "/app", "/account"]) {
      const before = collector.has("unprotected-dashboard");
      await guardProbe(p, "unprotected-dashboard", "Dashboard route guard");
      if (!before && collector.has("unprotected-dashboard")) break;
    }
  }
}
