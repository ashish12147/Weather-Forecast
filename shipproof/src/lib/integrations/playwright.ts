import type { AuditInput } from "../types";
import type { IntegrationFinding } from "./index";

/**
 * Playwright browser testing (placeholder).
 *
 * Planned implementation (runs server-side against the user's own app URL):
 *  1. Launch Chromium headless with a 375px and a 1440px context.
 *  2. For each selected flow, run a scripted, NON-destructive walkthrough:
 *     - homepage: load, measure console errors, check horizontal overflow
 *     - mobile-nav: open/close menu, assert scroll restored → broken-mobile-nav
 *     - forms: submit empty + invalid data, assert inline errors
 *       → no-inline-form-errors, missing-input-validation (client half)
 *     - private routes: request while logged out, assert redirect
 *       → unprotected-dashboard, admin-route-unguarded
 *     - network-block replay: block APIs, assert error states
 *       → missing-error-states, fake-success-states
 *  3. Map assertions to IntegrationFinding{confirmed|cleared}.
 *
 * Safety: only run against URLs the user owns/authorized; no fuzzing, no
 * load generation, no destructive submissions on production data.
 */
export const playwrightIntegration = {
  id: "playwright",
  label: "Playwright flow testing",
  configured: false as const,
  description:
    "Headless-browser walkthroughs of the selected flows: mobile nav behavior, form feedback, auth redirects, and error states.",

  async collect(_input: AuditInput): Promise<IntegrationFinding[]> {
    throw new Error(
      "Playwright integration not configured. Implement collect() in a server runtime with Playwright installed — see the notes in this file."
    );
  },
};
