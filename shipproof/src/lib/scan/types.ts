import type { CategoryId } from "../types";

/**
 * Types for the real audit scanner.
 *
 * A scan produces evidence: for each rule it could evaluate, a definitive
 * result (confirmed = defect present, cleared = check passed) with a
 * human-readable reason. The engine treats scan evidence as authoritative;
 * only rules the scan could NOT evaluate fall back to answer-based logic.
 */

export type FindingStatus = "confirmed" | "cleared";

export type EvidenceSource =
  | "http" // response status / headers / cookies
  | "html" // parsed markup (SEO, a11y, meta, template defaults)
  | "assets" // linked JS/CSS/image inspection + secret scan
  | "discovery" // probes for /robots.txt, /privacy, unauth admin, etc.
  | "links" // same-origin link crawl
  | "browser" // real Chromium (overflow, console, tap targets…)
  | "repo"; // GitHub static analysis

/** One rule-level result derived from real evidence. */
export interface RawFinding {
  ruleId: string;
  status: FindingStatus;
  /** Concrete, quotable evidence, e.g. "GET /admin returned 200 with a dashboard shell". */
  evidence: string;
  source: EvidenceSource;
}

/** A single transparency-log entry describing a check that ran. */
export interface ScanCheck {
  id: string;
  source: EvidenceSource;
  label: string;
  ok: boolean; // true = passed / no problem, false = problem found
  detail: string;
}

export interface ScanMeta {
  requestedUrl: string;
  finalUrl?: string;
  httpStatus?: number;
  pageTitle?: string;
  server?: string;
  poweredBy?: string;
  contentBytes?: number;
  redirectedToHttps?: boolean;
  ipAddress?: string;
}

export interface RepoMeta {
  scanned: boolean;
  owner?: string;
  repo?: string;
  fileCount?: number;
  note?: string;
}

/** Everything one scan produced. Consumed by the engine. */
export interface ScanResult {
  reachable: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  meta: ScanMeta;
  repo: RepoMeta;
  browserUsed: boolean;
  /** Rules the scan was able to evaluate (authoritative set). */
  checkedRuleIds: string[];
  findings: RawFinding[];
  /** Human-readable evidence log for the report. */
  log: ScanCheck[];
  /** Non-fatal notes: "browser unavailable", "repo private", etc. */
  notes: string[];
  /** Set when the app could not be reached at all. */
  error?: string;
}

/** Progress event streamed to the client during a live scan. */
export interface ScanProgress {
  phase:
    | "validate"
    | "fetch"
    | "headers"
    | "html"
    | "assets"
    | "discovery"
    | "links"
    | "browser"
    | "repo"
    | "score"
    | "done"
    | "error";
  message: string;
  /** 0–100, best-effort. */
  pct: number;
}

/** Categories a scan can produce authoritative evidence for (vs. advisory). */
export const SCAN_VERIFIABLE_CATEGORIES: CategoryId[] = [
  "security",
  "seo",
  "accessibility",
  "performance",
  "mobile",
  "ux",
  "privacy",
  "core-flows",
  "auth",
  "ai-risk",
  "maintainability",
];
