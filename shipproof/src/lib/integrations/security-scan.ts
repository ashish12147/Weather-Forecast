import type { AuditInput } from "../types";
import type { IntegrationFinding } from "./index";

/**
 * Passive / static security scanning (placeholder).
 *
 * Three planned signal sources, all defensive and non-intrusive:
 *
 *  - Semgrep (static, on the connected repo): run the curated rulesets for
 *    the detected framework; map hardcoded-secret, missing-validation, and
 *    unsafe-upload findings to rule ids. Requires repo access only.
 *  - Snyk (dependencies): `snyk test` on the lockfile for known-vulnerable
 *    dependencies; surfaced under security hygiene. Requires SNYK_TOKEN.
 *  - OWASP ZAP passive scan: PASSIVE mode only — spider the user's own URL
 *    and report response-header and cookie findings (missing-security-headers).
 *    Never run active attack scans; ShipProof reviews apps the user owns,
 *    it does not exploit them.
 *
 * Findings are phrased as defensive risks with remediation, never as
 * exploitation steps.
 */
export const securityScanIntegration = {
  id: "security-scan",
  label: "Passive security scanning (Semgrep / Snyk / ZAP passive)",
  configured: false as const,
  description:
    "Static code scanning, dependency vulnerability checks, and passive response inspection. No active or intrusive scanning.",

  async collect(_input: AuditInput): Promise<IntegrationFinding[]> {
    throw new Error(
      "Security scanning not configured. Wire Semgrep/Snyk/ZAP-passive per the notes in this file."
    );
  },
};
