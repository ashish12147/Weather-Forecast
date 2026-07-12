import type { Collector } from "../collector";
import { safeFetch } from "../fetcher";
import type { HtmlExtract } from "./html";
import { findProviderHosts, scanCodeForSecrets, type SecretHit } from "./secrets";

const MAX_BUNDLES_SCANNED = 6; // GET + read these for secret content
const MAX_BUNDLES_SIZED = 20; // HEAD these to sum transfer weight
const HEAVY_JS_BYTES = 1_600_000; // ~1.6 MB of JS is a real first-load problem

/**
 * Inspects the page's JavaScript: scans inline scripts and a bounded sample
 * of same-origin bundles for exposed secrets and direct AI-provider calls,
 * and measures total JS transfer weight and static-asset caching.
 */
export async function analyzeAssets(
  extract: HtmlExtract,
  pageOrigin: string,
  collector: Collector
) {
  const hits: SecretHit[] = [];
  let providerHostsInClient: string[] = [];

  // Inline scripts (already in the delivered HTML).
  for (const code of extract.inlineScripts) {
    hits.push(...scanCodeForSecrets(code, "inline <script>"));
    providerHostsInClient.push(...findProviderHosts(code));
  }

  // Same-origin bundles: scan a bounded sample for content, HEAD the rest.
  const sameOrigin = extract.scriptSrcs.filter((s) => {
    try {
      return new URL(s).origin === pageOrigin;
    } catch {
      return false;
    }
  });

  const toScan = sameOrigin.slice(0, MAX_BUNDLES_SCANNED);
  await Promise.all(
    toScan.map(async (src) => {
      const res = await safeFetch(src, { timeoutMs: 9000, maxBytes: 2_000_000 });
      if (res.ok && res.body) {
        const file = src.split("/").pop() || src;
        hits.push(...scanCodeForSecrets(res.body, file));
        providerHostsInClient.push(...findProviderHosts(res.body));
      }
    })
  );

  // ── Exposed secrets ─────────────────────────────────────────────────
  if (hits.length > 0) {
    const summary = hits
      .slice(0, 4)
      .map((h) => `${h.name} in ${h.where} (${h.fingerprint})`)
      .join("; ");
    collector.confirm(
      "hardcoded-api-keys",
      "assets",
      "Exposed secrets",
      `Secret-shaped value(s) found in client-delivered code: ${summary}. Treat any committed key as leaked and rotate it.`
    );
  } else if (toScan.length > 0 || extract.inlineScripts.length > 0) {
    collector.clear(
      "hardcoded-api-keys",
      "assets",
      "Exposed secrets",
      `No secret-shaped values found in ${extract.inlineScripts.length} inline script(s) and ${toScan.length} bundle(s) scanned.`
    );
  }

  // ── AI provider called from the browser ─────────────────────────────
  providerHostsInClient = [...new Set(providerHostsInClient)];
  const aiKeyHit = hits.find((h) => /openai|anthropic/i.test(h.name));
  if (providerHostsInClient.length > 0 || aiKeyHit) {
    collector.confirm(
      "ai-key-in-client",
      "assets",
      "Client-side AI calls",
      providerHostsInClient.length > 0
        ? `Client code references an AI provider host directly (${providerHostsInClient.join(", ")}), which requires shipping the API key to the browser.`
        : `An AI provider key was found in client code (${aiKeyHit?.name}). Proxy AI calls through a server instead.`
    );
  }

  // ── JS transfer weight ──────────────────────────────────────────────
  const toSize = sameOrigin.slice(0, MAX_BUNDLES_SIZED);
  let totalJs = 0;
  let measured = 0;
  await Promise.all(
    toSize.map(async (src) => {
      const res = await safeFetch(src, { method: "HEAD", timeoutMs: 7000 });
      const len = Number(res.headers.get("content-length"));
      if (res.ok && Number.isFinite(len) && len > 0) {
        totalJs += len;
        measured++;
      }
    })
  );
  if (measured > 0) {
    const mb = (totalJs / 1_000_000).toFixed(2);
    if (totalJs > HEAVY_JS_BYTES) {
      collector.confirm(
        "heavy-client-bundle",
        "assets",
        "JavaScript weight",
        `First-load JavaScript totals ~${mb} MB across ${measured} same-origin bundle(s) — heavy enough to slow first paint on mobile connections.`
      );
    } else {
      collector.clear(
        "heavy-client-bundle",
        "assets",
        "JavaScript weight",
        `First-load JavaScript is ~${mb} MB across ${measured} bundle(s).`
      );
    }

    // ── Static-asset caching (sampled on the first bundle) ────────────
    const sample = toSize[0];
    if (sample) {
      const res = await safeFetch(sample, { method: "HEAD", timeoutMs: 7000 });
      const cc = res.headers.get("cache-control") || "";
      const cached = /max-age=\d{5,}|immutable/i.test(cc);
      if (!cached) {
        collector.confirm(
          "no-caching-strategy",
          "assets",
          "Asset caching",
          `Static JS is served without a long-lived cache header (Cache-Control: ${cc || "none"}), so repeat visits re-download it.`
        );
      } else {
        collector.clear(
          "no-caching-strategy",
          "assets",
          "Asset caching",
          `Static assets use long-lived caching (${cc}).`
        );
      }
    }
  }
}
