import type { Collector } from "./collector";
import { safeFetch } from "./fetcher";
import { scanCodeForSecrets } from "./analyzers/secrets";

/**
 * GitHub static analysis for public repositories.
 *
 * Read-only: it reads the file tree via the GitHub API and a bounded sample
 * of source files via raw.githubusercontent (which doesn't count against the
 * API rate limit). It never clones or executes anything. Findings map to the
 * repo-checkable rules: committed secrets, committed .env, missing tests,
 * placeholder/TODO density, empty catch blocks, and missing monitoring.
 *
 * Works unauthenticated on public repos (low rate limit); set GITHUB_TOKEN
 * for higher limits and private repos you own.
 */

const MAX_SOURCE_FILES = 16;
const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|py|rb|go|php|java)$/;
const SKIP_DIRS = /(node_modules|\.next|dist|build|vendor|\.git)\//;

export interface RepoScan {
  scanned: boolean;
  owner?: string;
  repo?: string;
  fileCount?: number;
  note?: string;
}

function parseRepo(repoUrl: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(repoUrl);
    if (!/github\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.replace(/\.git$/, "").split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    return null;
  }
}

function ghHeaders(useToken: boolean): Record<string, string> {
  const h: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
  };
  if (useToken && process.env.GITHUB_TOKEN) h.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

export async function analyzeRepo(
  repoUrl: string,
  collector: Collector
): Promise<RepoScan> {
  const parsed = parseRepo(repoUrl);
  if (!parsed) return { scanned: false, note: "Repo URL is not a recognizable github.com URL." };
  const { owner, repo } = parsed;

  // Repo metadata → default branch, visibility.
  // If a configured token is rejected (401), retry unauthenticated — public
  // repos are readable without one, so an expired token shouldn't block us.
  let useToken = !!process.env.GITHUB_TOKEN;
  let metaRes = await safeFetch(`https://api.github.com/repos/${owner}/${repo}`, {
    timeoutMs: 10000,
    headers: ghHeaders(useToken),
  });
  if (metaRes.status === 401 && useToken) {
    useToken = false;
    metaRes = await safeFetch(`https://api.github.com/repos/${owner}/${repo}`, {
      timeoutMs: 10000,
      headers: ghHeaders(false),
    });
  }
  if (metaRes.status === 404) {
    return { scanned: false, owner, repo, note: "Repo is private or not found — skipped repo analysis." };
  }
  if (!metaRes.ok) {
    return {
      scanned: false,
      owner,
      repo,
      note:
        metaRes.status === 403
          ? "GitHub API rate limit hit — set GITHUB_TOKEN to enable repo analysis."
          : `GitHub API returned ${metaRes.status}.`,
    };
  }
  let branch = "main";
  try {
    branch = JSON.parse(metaRes.body).default_branch || "main";
  } catch {
    /* keep default */
  }

  // File tree (recursive, one call).
  const treeRes = await safeFetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    { timeoutMs: 12000, maxBytes: 4_000_000, headers: ghHeaders(useToken) }
  );
  if (!treeRes.ok) return { scanned: false, owner, repo, note: `Could not read repo tree (${treeRes.status}).` };

  let paths: string[] = [];
  try {
    const tree = JSON.parse(treeRes.body).tree as { path: string; type: string }[];
    paths = tree.filter((t) => t.type === "blob").map((t) => t.path);
  } catch {
    return { scanned: false, owner, repo, note: "Could not parse repo tree." };
  }

  // ── Committed .env ──────────────────────────────────────────────────
  const envFiles = paths.filter((p) => /(^|\/)\.env(\.|$)/.test(p) && !/\.env\.example|\.env\.sample|\.env\.template/.test(p));
  const hasEnvExample = paths.some((p) => /\.env\.(example|sample|template)$/.test(p));
  if (envFiles.length > 0) {
    collector.confirm(
      "env-vars-incomplete",
      "repo",
      "Committed .env",
      `Environment file(s) committed to the repo: ${envFiles.slice(0, 3).join(", ")}. Secrets in these are exposed in git history.`
    );
  } else if (hasEnvExample) {
    collector.clear(
      "env-vars-incomplete",
      "repo",
      "Env configuration",
      "No .env committed and a .env.example documents required variables."
    );
  }

  // ── Test coverage ───────────────────────────────────────────────────
  const testFiles = paths.filter(
    (p) => /(\.(test|spec)\.[jt]sx?$)|(^|\/)(tests?|__tests__|e2e|cypress|playwright)\//i.test(p)
  );
  const ciWorkflows = paths.filter((p) => /^\.github\/workflows\/.+\.ya?ml$/.test(p));
  if (testFiles.length === 0) {
    collector.confirm(
      "no-test-coverage",
      "repo",
      "Automated tests",
      `No test files found in the repository${ciWorkflows.length === 0 ? " and no CI workflows" : ""}, so regressions in core flows can ship undetected.`
    );
  } else {
    collector.clear(
      "no-test-coverage",
      "repo",
      "Automated tests",
      `${testFiles.length} test file(s) present${ciWorkflows.length > 0 ? ` with ${ciWorkflows.length} CI workflow(s)` : ""}.`
    );
  }

  // ── Monitoring dependency (package.json) ────────────────────────────
  const pkgPath = paths.find((p) => p === "package.json");
  if (pkgPath) {
    const pkgRaw = await safeFetch(
      `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/package.json`,
      { timeoutMs: 9000 }
    );
    if (pkgRaw.ok) {
      const monitors = /@sentry|datadog|newrelic|bugsnag|rollbar|logrocket|@opentelemetry|honeybadger/i;
      if (monitors.test(pkgRaw.body)) {
        collector.clear("no-monitoring", "repo", "Error monitoring", "An error-monitoring dependency is installed.");
      } else {
        collector.confirm(
          "no-monitoring",
          "repo",
          "Error monitoring",
          "No error-tracking dependency (Sentry, Datadog, Bugsnag, etc.) is present in package.json, so production errors are invisible until users report them."
        );
      }
    }
  }

  // ── Rollback / backup docs (README) ─────────────────────────────────
  const readmePath = paths.find((p) => /^readme(\.md|\.mdx|\.txt)?$/i.test(p));
  if (readmePath) {
    const readme = await safeFetch(
      `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${readmePath}`,
      { timeoutMs: 9000 }
    );
    if (readme.ok && !/rollback|restore|backup/i.test(readme.body)) {
      collector.confirm(
        "no-rollback-plan",
        "repo",
        "Rollback plan",
        "The README documents no rollback or backup procedure."
      );
    } else if (readme.ok) {
      collector.clear("no-rollback-plan", "repo", "Rollback plan", "The README references a rollback/backup procedure.");
    }
  }

  // ── Sample source files: secrets, TODO density, empty catches ───────
  const sourceFiles = paths
    .filter((p) => SOURCE_EXT.test(p) && !SKIP_DIRS.test(p))
    .slice(0, MAX_SOURCE_FILES);

  let todoCount = 0;
  let emptyCatches = 0;
  const secretHits: string[] = [];
  let scannedFiles = 0;

  await Promise.all(
    sourceFiles.map(async (path) => {
      const raw = await safeFetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`,
        { timeoutMs: 8000, maxBytes: 500_000 }
      );
      if (!raw.ok || !raw.body) return;
      scannedFiles++;
      const code = raw.body;
      todoCount += (code.match(/\b(TODO|FIXME|HACK|XXX)\b/g) || []).length;
      emptyCatches += (code.match(/catch\s*(\([^)]*\))?\s*\{\s*\}/g) || []).length;
      const hits = scanCodeForSecrets(code, path);
      for (const hit of hits) secretHits.push(`${hit.name} in ${path} (${hit.fingerprint})`);
    })
  );

  if (secretHits.length > 0 && !collector.has("hardcoded-api-keys")) {
    collector.confirm(
      "hardcoded-api-keys",
      "repo",
      "Committed secrets",
      `Secret-shaped value(s) found in source: ${secretHits.slice(0, 3).join("; ")}. Rotate any committed key.`
    );
  }
  if (todoCount >= 8) {
    collector.confirm(
      "placeholder-logic",
      "repo",
      "Placeholder markers",
      `${todoCount} TODO/FIXME/HACK markers across ${scannedFiles} sampled source file(s) — unfinished logic likely remains on reachable paths.`
    );
  }
  if (emptyCatches >= 2) {
    collector.confirm(
      "silent-catch-blocks",
      "repo",
      "Swallowed errors",
      `${emptyCatches} empty catch block(s) found in sampled source — errors are being silently swallowed.`
    );
  }

  return { scanned: true, owner, repo, fileCount: paths.length };
}
