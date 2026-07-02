import type { AuditInput } from "../types";
import type { IntegrationFinding } from "./index";

/**
 * GitHub repository analysis (placeholder).
 *
 * Planned implementation:
 *  1. Exchange a GitHub OAuth token (repo:read scope) for the user's repo.
 *  2. Fetch the file tree + selected file contents via the REST API
 *     (GET /repos/{owner}/{repo}/git/trees, /contents).
 *  3. Run read-only checks that map to rule ids:
 *     - secret-shaped literals in source        → hardcoded-api-keys
 *     - TODO/FIXME density in non-test files    → placeholder-logic
 *     - absence of test files / CI workflows    → no-test-coverage
 *     - .env files committed to history         → env-vars-incomplete
 *     - middleware/auth guards on private routes → unprotected-dashboard
 *
 * Requires: GITHUB_TOKEN (server-side only). Never clone or execute repo
 * code; static inspection only, on repos the user has authorized.
 */
export const githubIntegration = {
  id: "github",
  label: "GitHub repo analysis",
  configured: false as const,
  description:
    "Static, read-only checks against the connected repository: committed secrets, placeholder logic, missing tests, and unguarded routes.",

  async collect(_input: AuditInput): Promise<IntegrationFinding[]> {
    throw new Error(
      "GitHub integration not configured. Set GITHUB_TOKEN and implement collect() — see the notes in this file."
    );
  },
};
