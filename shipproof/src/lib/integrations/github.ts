import type { AuditInput } from "../types";
import { Collector } from "../scan/collector";
import { analyzeRepo } from "../scan/github";
import type { IntegrationFinding } from "./index";

/**
 * GitHub repository analysis — IMPLEMENTED.
 *
 * The real static analyzer lives in src/lib/scan/github.ts and runs as part of
 * every audit when a repo URL is provided. It reads the file tree via the
 * GitHub API and a bounded sample of source files via raw.githubusercontent
 * (read-only, no clone, no execution) and maps evidence to rule ids:
 * committed secrets, committed .env, missing tests, TODO density, empty catch
 * blocks, and missing monitoring.
 *
 * Set GITHUB_TOKEN for private repos you own and a higher rate limit. This
 * wrapper adapts the scanner's output to the generic IntegrationFinding shape.
 */
export const githubIntegration = {
  id: "github",
  label: "GitHub repo analysis",
  configured: true as const,
  description:
    "Static, read-only checks against the connected repository: committed secrets, committed .env, missing tests, placeholder density, swallowed errors, and missing monitoring.",

  async collect(input: AuditInput): Promise<IntegrationFinding[]> {
    if (!input.repoUrl.trim()) return [];
    const collector = new Collector();
    await analyzeRepo(input.repoUrl.trim(), collector);
    return collector.findings.map((f) => ({
      ruleId: f.ruleId,
      status: f.status,
      evidence: f.evidence,
      source: "GitHub static analysis",
    }));
  },
};
