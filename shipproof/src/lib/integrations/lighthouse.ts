import type { AuditInput } from "../types";
import type { IntegrationFinding } from "./index";

/**
 * Lighthouse audits (placeholder).
 *
 * Planned implementation:
 *  1. Run Lighthouse programmatically (or via PageSpeed Insights API with
 *     PSI_API_KEY to avoid hosting Chrome) against the app URL.
 *  2. Map Lighthouse audits to rule ids:
 *     - performance score / LCP / image audits → unoptimized-images,
 *       heavy-client-bundle, no-caching-strategy
 *     - accessibility audits (label, contrast)  → missing-form-labels,
 *       low-contrast-text
 *     - SEO audits (meta, canonical, robots)    → broken-metadata,
 *       no-sitemap-robots
 *  3. Store the raw category scores alongside the mapped findings so the
 *     report can show real numbers.
 */
export const lighthouseIntegration = {
  id: "lighthouse",
  label: "Lighthouse performance / a11y / SEO",
  configured: false as const,
  description:
    "Real performance, accessibility, and SEO scores mapped onto ShipProof's categories.",

  async collect(_input: AuditInput): Promise<IntegrationFinding[]> {
    throw new Error(
      "Lighthouse integration not configured. Wire lighthouse or the PageSpeed Insights API — see the notes in this file."
    );
  },
};
