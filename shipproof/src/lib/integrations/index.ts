/**
 * Integration placeholders.
 *
 * ShipProof's demo engine simulates detection. Each module in this directory
 * is the typed seam where a real signal source plugs in. The contract every
 * integration honors:
 *
 *   collect(input) → IntegrationFinding[]  — evidence mapped to rule ids
 *
 * The engine can then upgrade a simulated finding to a confirmed one (or
 * clear it) based on real evidence. All integrations are DEFENSIVE: they
 * inspect only apps the user owns or has permission to test, and never
 * perform intrusive or exploitative actions.
 */

export interface IntegrationFinding {
  /** Rule id from src/lib/rules.ts this evidence supports or clears. */
  ruleId: string;
  status: "confirmed" | "cleared";
  /** Human-readable evidence, e.g. "GET /admin returned 200 unauthenticated". */
  evidence: string;
  source: string;
}

export interface IntegrationStatus {
  id: string;
  label: string;
  configured: boolean;
  description: string;
}

export { githubIntegration } from "./github";
export { playwrightIntegration } from "./playwright";
export { lighthouseIntegration } from "./lighthouse";
export { securityScanIntegration } from "./security-scan";
export { stripeIntegration } from "./stripe";
export { pdfExport } from "./pdf";
export { emailDelivery } from "./email";
