import type { AuditInput } from "../types";
import { Collector } from "./collector";
import { safeFetch } from "./fetcher";
import { guardUrl } from "./url-guard";
import { analyzeHeaders } from "./analyzers/headers";
import { analyzeHtml } from "./analyzers/html";
import { analyzeAssets } from "./analyzers/assets";
import { analyzeDiscovery } from "./analyzers/discovery";
import { analyzeLinks } from "./analyzers/links";
import { analyzeWithBrowser } from "./browser";
import { analyzeRepo } from "./github";
import type { ScanProgress, ScanResult } from "./types";

export type { ScanResult, ScanProgress } from "./types";

type Emit = (p: ScanProgress) => void;

/**
 * Runs the full scan pipeline against a target the user owns, emitting
 * progress as it goes. Every phase is independent and failure-isolated: one
 * analyzer erroring never aborts the scan. The result is authoritative
 * evidence the engine turns into a scored report.
 */
export async function runScan(
  input: AuditInput,
  emit: Emit = () => {}
): Promise<ScanResult> {
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  const collector = new Collector();
  const requestedUrl = input.appUrl.trim();

  const base: Omit<ScanResult, "reachable" | "finishedAt" | "durationMs"> = {
    startedAt,
    meta: { requestedUrl },
    repo: { scanned: false },
    browserUsed: false,
    checkedRuleIds: [],
    findings: collector.findings,
    log: collector.log,
    notes: collector.notes,
  };

  const finish = (reachable: boolean, error?: string): ScanResult => ({
    ...base,
    reachable,
    error,
    checkedRuleIds: [...new Set(collector.findings.map((f) => f.ruleId))],
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - t0,
  });

  // ── 1. Validate + SSRF guard ────────────────────────────────────────
  emit({ phase: "validate", message: "Validating the target URL…", pct: 4 });
  const guard = await guardUrl(requestedUrl);
  if (!guard.ok || !guard.url) {
    collector.addNote(guard.reason ?? "URL rejected.");
    // Still attempt the repo scan — it doesn't depend on the app URL.
    await tryRepo(input, collector, emit, base);
    return finish(false, guard.reason);
  }
  base.meta.ipAddress = guard.ip;

  // ── 2. Fetch the page ───────────────────────────────────────────────
  emit({ phase: "fetch", message: `Fetching ${guard.url.host}…`, pct: 12 });
  const page = await safeFetch(guard.url.toString(), { timeoutMs: 15000 });
  if (!page.ok && page.status === 0) {
    collector.addNote(`The app could not be reached: ${page.error ?? "no response"}.`);
    await tryRepo(input, collector, emit, base);
    return finish(false, page.error ?? "The app could not be reached.");
  }

  base.meta.finalUrl = page.finalUrl;
  base.meta.httpStatus = page.status;
  base.meta.server = page.headers.get("server") ?? undefined;
  base.meta.poweredBy = page.headers.get("x-powered-by") ?? undefined;
  base.meta.contentBytes = page.bytes;
  base.meta.redirectedToHttps =
    requestedUrl.startsWith("http://") && page.finalUrl.startsWith("https://");

  const origin = new URL(page.finalUrl).origin;
  const isHtml = /text\/html/i.test(page.contentType) || page.body.includes("<html");

  // ── 3. Headers ──────────────────────────────────────────────────────
  emit({ phase: "headers", message: "Analyzing response headers…", pct: 22 });
  try {
    analyzeHeaders(page, collector);
  } catch (e) {
    collector.addNote(`Header analysis failed: ${(e as Error).message}`);
  }

  // ── 4. HTML ─────────────────────────────────────────────────────────
  let extract:
    | Awaited<ReturnType<typeof analyzeHtmlSafe>>
    | null = null;
  if (isHtml && page.body) {
    emit({ phase: "html", message: "Parsing HTML for SEO, metadata, and accessibility…", pct: 34 });
    extract = analyzeHtmlSafe(page.body, page.finalUrl, collector);
    base.meta.pageTitle = extract?.title || undefined;
  } else {
    collector.addNote("The response was not HTML, so markup checks were skipped.");
  }

  // ── 5. Assets (secrets, JS weight, caching) ─────────────────────────
  if (extract) {
    emit({ phase: "assets", message: "Scanning scripts for exposed secrets and weight…", pct: 46 });
    try {
      await analyzeAssets(extract, origin, collector);
    } catch (e) {
      collector.addNote(`Asset analysis failed: ${(e as Error).message}`);
    }
  }

  // ── 6. Discovery probes ─────────────────────────────────────────────
  emit({ phase: "discovery", message: "Probing robots, sitemap, privacy, and route guards…", pct: 58 });
  try {
    await analyzeDiscovery(input, origin, collector);
  } catch (e) {
    collector.addNote(`Discovery probes failed: ${(e as Error).message}`);
  }

  // ── 7. Link check ───────────────────────────────────────────────────
  if (extract && extract.sameOriginLinks.length > 0) {
    emit({ phase: "links", message: "Checking internal links for dead routes…", pct: 68 });
    try {
      await analyzeLinks(extract.sameOriginLinks, collector);
    } catch (e) {
      collector.addNote(`Link check failed: ${(e as Error).message}`);
    }
  }

  // ── 8. Browser ──────────────────────────────────────────────────────
  emit({ phase: "browser", message: "Rendering in a real browser (mobile, console, tap targets)…", pct: 78 });
  try {
    const outcome = await analyzeWithBrowser(page.finalUrl, collector);
    base.browserUsed = outcome.available;
    if (outcome.note) collector.addNote(outcome.note);
  } catch (e) {
    collector.addNote(`Browser analysis failed: ${(e as Error).message}`);
  }

  // ── 9. Repo ─────────────────────────────────────────────────────────
  await tryRepo(input, collector, emit, base);

  emit({ phase: "score", message: "Scoring across 16 categories…", pct: 94 });
  return finish(true);
}

function analyzeHtmlSafe(html: string, url: string, collector: Collector) {
  try {
    return analyzeHtml(html, url, collector);
  } catch (e) {
    collector.addNote(`HTML analysis failed: ${(e as Error).message}`);
    return null;
  }
}

async function tryRepo(
  input: AuditInput,
  collector: Collector,
  emit: Emit,
  base: Pick<ScanResult, "repo">
) {
  if (!input.repoUrl.trim()) return;
  emit({ phase: "repo", message: "Static-analyzing the GitHub repository…", pct: 88 });
  try {
    base.repo = await analyzeRepo(input.repoUrl.trim(), collector);
    if (base.repo.note) collector.addNote(base.repo.note);
  } catch (e) {
    collector.addNote(`Repo analysis failed: ${(e as Error).message}`);
  }
}
