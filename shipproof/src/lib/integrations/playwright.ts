import type { AuditInput } from "../types";
import { Collector } from "../scan/collector";
import { analyzeWithBrowser } from "../scan/browser";
import type { IntegrationFinding } from "./index";

/**
 * Playwright browser testing — IMPLEMENTED.
 *
 * The real browser analyzer lives in src/lib/scan/browser.ts and runs as part
 * of every audit when a Chromium binary is available (auto-skips otherwise).
 * It renders the page at a phone viewport and measures runtime console errors,
 * failed network requests, horizontal overflow, small tap targets, broken
 * images, and non-focusable clickable elements.
 *
 * Future work: scripted, non-destructive flow walkthroughs (submit invalid
 * forms and assert inline errors; block APIs and assert error states) driven
 * by the user's selected flows. This wrapper adapts the analyzer output to the
 * generic IntegrationFinding shape.
 */
export const playwrightIntegration = {
  id: "playwright",
  label: "Playwright flow testing",
  configured: true as const,
  description:
    "Headless-browser render of the live page: console errors, failed requests, mobile overflow, tap-target sizes, and broken images.",

  async collect(input: AuditInput): Promise<IntegrationFinding[]> {
    const collector = new Collector();
    await analyzeWithBrowser(input.appUrl, collector);
    return collector.findings.map((f) => ({
      ruleId: f.ruleId,
      status: f.status,
      evidence: f.evidence,
      source: "Playwright browser render",
    }));
  },
};
