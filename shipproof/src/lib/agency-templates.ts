import { verdictForScore } from "./constants";
import type { Audit } from "./types";

/**
 * Agency mode generators: client email and fix proposal derived from a
 * specific audit. Only client-visible issues are referenced.
 */

export function buildClientEmail(audit: Audit): string {
  const { input, result, agency } = audit;
  const visible = result.issues.filter((i) => i.clientVisible);
  const criticals = visible.filter((i) => i.severity === "critical");
  const warnings = visible.filter((i) => i.severity === "warning");
  const verdict = verdictForScore(result.overallScore);
  const client = agency.clientName || "there";

  return `Subject: Launch-readiness audit results for ${input.appName}

Hi ${client},

We've completed the launch-readiness audit of ${input.appName}. Here's the summary:

LAUNCH SCORE: ${result.overallScore}/100 — ${verdict.label}

${
  criticals.length > 0
    ? `We found ${criticals.length} critical issue${criticals.length === 1 ? "" : "s"} that we recommend fixing before launch:
${criticals
  .slice(0, 5)
  .map((i, n) => `  ${n + 1}. ${i.title}`)
  .join("\n")}
`
    : `No launch-blocking issues were found — a strong result.`
}
${
  warnings.length > 0
    ? `There are also ${warnings.length} lower-severity item${warnings.length === 1 ? "" : "s"} that will improve stability and polish after the blockers are handled.`
    : ""
}

OUR RECOMMENDATION
${result.launchDecision}

The full report is attached, including every finding with an explanation of why it matters and the exact fix. We're happy to walk through it on a call, and we can handle the fixes for you — see the attached proposal.

Best regards,
${agency.reviewerName || "The team"}${agency.agencyName ? `\n${agency.agencyName}` : ""}`;
}

export function buildFixProposal(audit: Audit): string {
  const { input, result, agency } = audit;
  const visible = result.issues.filter((i) => i.clientVisible);
  const criticals = visible.filter((i) => i.severity === "critical");
  const quick = visible.filter((i) => i.difficulty === "quick");
  const involved = visible.filter((i) => i.difficulty === "involved");

  return `PROPOSAL: Fix Sprint for ${input.appName}
${agency.agencyName ? `Prepared by ${agency.agencyName}` : ""}${agency.clientName ? ` for ${agency.clientName}` : ""}

BACKGROUND
The launch-readiness audit of ${input.appName} scored ${result.overallScore}/100 and identified ${visible.length} finding${visible.length === 1 ? "" : "s"} (${criticals.length} critical). This proposal covers resolving them in priority order.

SCOPE OF WORK

Milestone 1 — Critical fixes (${criticals.length} item${criticals.length === 1 ? "" : "s"})
${criticals.map((i) => `  • ${i.title}`).join("\n") || "  • None found"}

Milestone 2 — Stability and polish (${visible.length - criticals.length} item${visible.length - criticals.length === 1 ? "" : "s"})
${visible
  .filter((i) => i.severity !== "critical")
  .slice(0, 8)
  .map((i) => `  • ${i.title}`)
  .join("\n") || "  • None found"}

Milestone 3 — Verification
  • Re-run the full audit and deliver the improved score
  • Regression pass over every core flow
  • Handoff notes for keeping the app healthy

EFFORT PROFILE
${quick.length} quick win${quick.length === 1 ? "" : "s"}, ${
    visible.length - quick.length - involved.length
  } moderate item${visible.length - quick.length - involved.length === 1 ? "" : "s"}, ${involved.length} involved item${involved.length === 1 ? "" : "s"}.

ACCEPTANCE
Each fix is verified against the audit's acceptance criteria and testing checklist before being marked complete.

NEXT STEP
Confirm scope and preferred start date, and we'll schedule the sprint.`;
}
