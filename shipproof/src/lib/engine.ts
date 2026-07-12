import { CATEGORIES, verdictForScore } from "./constants";
import { RULES, RULES_BY_ID, type Rule } from "./rules";
import type { ScanResult } from "./scan/types";
import type {
  AuditInput,
  AuditResult,
  CategoryId,
  CategoryResult,
  Confidence,
  FlowId,
  FlowJourney,
  Issue,
  IssueSource,
  JourneyStep,
  JourneyStepKey,
  ScanSummary,
  Severity,
} from "./types";

/**
 * The ShipProof audit engine — evidence-driven and fully deterministic.
 *
 * A rule becomes an issue in one of three ways:
 *   1. The live scan CONFIRMED it (authoritative, measured evidence).
 *   2. It is proven directly by the answers (`certain`) — e.g. a checkout flow
 *      was selected but no payment provider was named.
 *   3. It is an ADVISORY item: something a black-box scan can't verify (server-
 *      side validation, webhook signatures, rate limiting) that a launch
 *      checklist should still raise given the app's risk profile.
 *
 * A rule the scan CLEARED never becomes an issue. There is no randomness:
 * identical inputs + identical scan evidence always yield the identical report.
 */

const has = (i: AuditInput, f: FlowId) => i.flows.includes(f);
const anyFlow = (i: AuditInput, fs: FlowId[]) => fs.some((f) => i.flows.includes(f));
const usesAuth = (i: AuditInput) =>
  i.risk.usesAuth || anyFlow(i, ["login", "signup", "dashboard", "admin-panel"]);
const takesMoney = (i: AuditInput) =>
  i.risk.processesPayments || anyFlow(i, ["checkout", "payment"]);
const hasForms = (i: AuditInput) =>
  i.risk.hasPublicForms || anyFlow(i, ["signup", "contact-form", "checkout", "booking"]);
const notLanding = (i: AuditInput) => i.appType !== "landing-page";

/**
 * Advisory triggers: rules the scan can't verify, keyed to the risk profile.
 * If present here and the scan produced no verdict for the rule, it fires as
 * an advisory (unverified) item.
 */
const ADVISORY_TRIGGERS: Record<string, (i: AuditInput) => boolean> = {
  "fake-success-states": (i) => hasForms(i) || notLanding(i),
  "missing-input-validation": (i) => hasForms(i) || notLanding(i),
  "no-inline-form-errors": (i) => hasForms(i),
  "no-spam-protection": (i) => i.risk.hasPublicForms || has(i, "contact-form"),
  "client-side-only-auth": (i) => usesAuth(i),
  "no-payment-provider": (i) => takesMoney(i) && !i.stack.paymentProvider.trim(),
  "unverified-webhooks": (i) => takesMoney(i) && !!i.stack.paymentProvider.trim(),
  "no-test-live-separation": (i) => takesMoney(i) && !!i.stack.paymentProvider.trim(),
  "checkout-failure-recovery": (i) => has(i, "checkout"),
  "no-rate-limiting": (i) => has(i, "api-endpoints") || i.risk.usesAiApis,
  "api-endpoints-unauthenticated": (i) => has(i, "api-endpoints") && usesAuth(i),
  "inconsistent-api-errors": (i) => has(i, "api-endpoints"),
  "no-db-error-handling": (i) => !!i.stack.database.trim() || notLanding(i),
  "no-destructive-confirmations": (i) => notLanding(i),
  "no-data-deletion-path": (i) => i.risk.storesCustomerData,
  "no-email-consent": (i) => i.risk.sendsEmails,
  "missing-empty-states": (i) => notLanding(i),
  "missing-loading-states": (i) => hasForms(i) || notLanding(i),
  "missing-error-states": (i) => notLanding(i),
  "no-error-boundary": (i) => notLanding(i),
  "unrestricted-file-upload": (i) => i.risk.uploadsFiles || has(i, "file-upload"),
  "no-destructive-confirmations-admin": () => false,
  "inconsistent-design-system": (i) => i.risk.isClientFacing,
  "low-contrast-text": (i) => i.risk.isClientFacing,
  "keyboard-navigation-gaps": (i) => notLanding(i),
};

/** Short explanation attached to answer-proven (`certain`) findings. */
const CERTAIN_EVIDENCE: Record<string, (i: AuditInput) => string> = {
  "no-auth-provider-configured": () =>
    "You selected authentication flows but named no auth provider in the stack step.",
  "no-payment-provider": () =>
    "You selected a checkout/payment flow but named no payment provider in the stack step.",
  "no-password-reset": () =>
    "You use authentication and a login flow but did not include a forgot-password flow.",
  "env-vars-incomplete": (i) =>
    `Only ${i.stack.envChecklist.length} of the environment-readiness items were confirmed.`,
  "no-monitoring": () =>
    "Launch stage is live and error tracking was not confirmed in the environment checklist.",
  "no-rollback-plan": () =>
    "Launch stage is live and backups were not confirmed in the environment checklist.",
  "known-issues-untriaged": () =>
    "You listed known issues that have no recorded severity or launch decision.",
};

const CRITICAL_CONFIRMED = 32;
const WARNING_CONFIRMED = 13;
const CRITICAL_ADVISORY = 16; // unverified — dings the score, doesn't tank it
const WARNING_ADVISORY = 7;

const CATEGORY_WEIGHT: Record<CategoryId, number> = {
  security: 1.6,
  auth: 1.6,
  payments: 1.5,
  "core-flows": 1.4,
  "error-handling": 1.2,
  forms: 1.2,
  "ai-risk": 1.2,
  privacy: 1.1,
  api: 1.1,
  ux: 1.0,
  mobile: 1.0,
  seo: 0.8,
  performance: 0.9,
  accessibility: 0.9,
  deployment: 1.1,
  maintainability: 0.9,
};

const EMPTY_SCAN: ScanSummary = {
  ran: false,
  reachable: false,
  browserUsed: false,
  repoScanned: false,
  durationMs: 0,
  confirmedCount: 0,
  advisoryCount: 0,
  clearedCount: 0,
  log: [],
  notes: [],
};

function makeIssue(
  rule: Rule,
  source: IssueSource,
  confidence: Confidence,
  evidence: string
): Issue {
  return {
    id: `iss_${rule.id}`,
    ruleId: rule.id,
    title: rule.title,
    category: rule.category,
    severity: rule.severity,
    difficulty: rule.difficulty,
    aiPattern: !!rule.aiPattern,
    flow: rule.flow,
    whyItMatters: rule.why,
    recommendedFix: rule.fix,
    clientVisible: true,
    source,
    confidence,
    evidence,
    prompt: {
      problem: rule.problem,
      filesLikely: rule.files,
      requiredBehavior: rule.behavior,
      acceptance: rule.acceptance,
      testing: rule.testing,
      constraints: rule.constraints ?? [],
    },
  };
}

export function runAudit(input: AuditInput, scan?: ScanResult): AuditResult {
  const confirmedByRule = new Map<string, { source: IssueSource; evidence: string }>();
  const clearedRules = new Set<string>();
  if (scan) {
    for (const f of scan.findings) {
      if (f.status === "confirmed" && !confirmedByRule.has(f.ruleId))
        confirmedByRule.set(f.ruleId, { source: f.source, evidence: f.evidence });
      if (f.status === "cleared") clearedRules.add(f.ruleId);
    }
  }

  const issues: Issue[] = [];
  for (const rule of RULES) {
    if (!rule.relevant(input)) continue;

    // 1. Scan confirmed it → authoritative issue.
    const confirmed = confirmedByRule.get(rule.id);
    if (confirmed) {
      issues.push(makeIssue(rule, confirmed.source, "confirmed", confirmed.evidence));
      continue;
    }
    // 2. Scan cleared it → passed, no issue.
    if (clearedRules.has(rule.id)) continue;

    // 3. Proven directly by the answers.
    if (rule.certain?.(input)) {
      const ev = CERTAIN_EVIDENCE[rule.id]?.(input) ?? "Confirmed from your audit answers.";
      issues.push(makeIssue(rule, "questionnaire", "confirmed", ev));
      continue;
    }
    // 4. Advisory checklist item the scan can't verify.
    if (ADVISORY_TRIGGERS[rule.id]?.(input)) {
      issues.push(
        makeIssue(
          rule,
          "advisory",
          "advisory",
          "Not verifiable by an external scan — raised from your answers to confirm against your code/stack."
        )
      );
    }
  }

  const categories = CATEGORIES.map((cat) => scoreCategory(cat.id, input, issues));
  const confirmedCriticals = issues.filter(
    (i) => i.severity === "critical" && i.confidence === "confirmed"
  );

  let overallScore = computeOverallScore(categories);
  // Confirmed criticals block the top bands — a measured critical is never
  // "launch-ready". Advisory items never trigger the hard caps.
  const heavy = confirmedCriticals.filter((i) =>
    ["security", "auth", "payments", "core-flows"].includes(i.category)
  ).length;
  if (confirmedCriticals.length > 0)
    overallScore = Math.min(overallScore, 74 - (confirmedCriticals.length - 1) * 4);
  if (confirmedCriticals.length >= 2 && heavy >= 2) overallScore = Math.min(overallScore, 58);
  if (confirmedCriticals.length >= 4) overallScore = Math.min(overallScore, 45);
  if (confirmedCriticals.length >= 6) overallScore = Math.min(overallScore, 38);
  overallScore = Math.max(0, Math.min(100, overallScore));

  const verdict = verdictForScore(overallScore);
  const criticals = issues.filter((i) => i.severity === "critical");
  const warnings = issues.length - criticals.length;

  const blockers = [...criticals]
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 5)
    .map((i) => i.id);
  const quickWins = issues
    .filter((i) => i.severity === "warning" && i.difficulty === "quick")
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 6)
    .map((i) => i.id);

  const scanSummary = buildScanSummary(scan, issues);

  const coverage =
    scanSummary.ran && scanSummary.reachable
      ? `${scanSummary.confirmedCount} issue${scanSummary.confirmedCount === 1 ? "" : "s"} were confirmed by scanning the live app${scanSummary.repoScanned ? " and repository" : ""}; ${scanSummary.advisoryCount} more are advisory checks to confirm against your code.`
      : "The live app could not be scanned, so findings below are advisory checks based on your answers — verify them against the running app.";

  const summary =
    issues.length === 0
      ? `${input.appName} passed every applicable check. No blocking issues were found.`
      : `${input.appName} has ${criticals.length} critical issue${criticals.length === 1 ? "" : "s"} and ${warnings} warning${warnings === 1 ? "" : "s"}. ${coverage}`;

  return {
    overallScore,
    verdict: verdict.id,
    categories,
    issues,
    journeys: buildJourneys(input, issues),
    blockers,
    quickWins,
    summary,
    launchDecision: verdict.decision,
    scan: scanSummary,
  };
}

/** Confirmed findings outrank advisory ones; then by category weight. */
function rank(i: Issue): number {
  return (i.confidence === "confirmed" ? 100 : 0) + CATEGORY_WEIGHT[i.category] * 10;
}

function buildScanSummary(scan: ScanResult | undefined, issues: Issue[]): ScanSummary {
  if (!scan) return { ...EMPTY_SCAN };
  return {
    ran: true,
    reachable: scan.reachable,
    browserUsed: scan.browserUsed,
    repoScanned: scan.repo.scanned,
    finalUrl: scan.meta.finalUrl,
    httpStatus: scan.meta.httpStatus,
    pageTitle: scan.meta.pageTitle,
    server: scan.meta.server,
    durationMs: scan.durationMs,
    confirmedCount: issues.filter((i) => i.confidence === "confirmed").length,
    advisoryCount: issues.filter((i) => i.confidence === "advisory").length,
    clearedCount: scan.findings.filter((f) => f.status === "cleared").length,
    log: scan.log.map((l) => ({
      id: l.id,
      source: l.source,
      label: l.label,
      ok: l.ok,
      detail: l.detail,
    })),
    notes: scan.notes,
    error: scan.error,
  };
}

function scoreCategory(
  category: CategoryId,
  input: AuditInput,
  issues: Issue[]
): CategoryResult {
  const relevantRules = RULES.filter((r) => r.category === category && r.relevant(input));
  const catIssues = issues.filter((i) => i.category === category);
  if (relevantRules.length === 0) {
    return {
      category,
      score: 100,
      severity: "pass",
      applicable: false,
      issueIds: [],
      summary: "Not applicable to this app's setup.",
    };
  }
  let score = 100;
  for (const issue of catIssues) {
    const confirmed = issue.confidence === "confirmed";
    if (issue.severity === "critical")
      score -= confirmed ? CRITICAL_CONFIRMED : CRITICAL_ADVISORY;
    else score -= confirmed ? WARNING_CONFIRMED : WARNING_ADVISORY;
  }
  score = Math.max(6, Math.round(score));

  const criticalCount = catIssues.filter((i) => i.severity === "critical").length;
  const severity: Severity =
    criticalCount > 0 ? "critical" : catIssues.length > 0 ? "warning" : "pass";
  const label = CATEGORIES.find((c) => c.id === category)!.label;
  const summary =
    severity === "pass"
      ? `${label} checks passed — no issues detected.`
      : severity === "warning"
        ? `${catIssues.length} warning${catIssues.length === 1 ? "" : "s"} to clean up before a public push.`
        : `Contains ${criticalCount} launch-blocking issue${criticalCount === 1 ? "" : "s"}.`;
  return {
    category,
    score,
    severity,
    applicable: true,
    issueIds: catIssues.map((i) => i.id),
    summary,
  };
}

function computeOverallScore(categories: CategoryResult[]): number {
  const applicable = categories.filter((c) => c.applicable);
  if (applicable.length === 0) return 100;
  let weighted = 0;
  let total = 0;
  for (const c of applicable) {
    const w = CATEGORY_WEIGHT[c.category];
    weighted += c.score * w;
    total += w;
  }
  return Math.round(weighted / total);
}

// ────────────────────────────── Journey mapping ──────────────────────────────

interface JourneyTemplate {
  title: string;
  entry: string;
  action: string;
  backend: string;
  success: string;
  failure: string;
}

const JOURNEY_TEMPLATES: Record<FlowId, JourneyTemplate> = {
  homepage: {
    title: "Homepage",
    entry: "Visitor lands from search, a share, or an ad",
    action: "Scans the hero and scrolls for proof",
    backend: "Static content and analytics load",
    success: "Visitor clicks the primary call to action",
    failure: "Slow load or broken layout — visitor bounces",
  },
  signup: {
    title: "Signup",
    entry: "Visitor clicks 'Get started'",
    action: "Fills the signup form and submits",
    backend: "Account is created and credentials stored",
    success: "User lands in the app with a session",
    failure: "Validation or server error is explained clearly",
  },
  login: {
    title: "Login",
    entry: "Returning user opens the login page",
    action: "Enters credentials and submits",
    backend: "Credentials verified, session issued",
    success: "User reaches their dashboard",
    failure: "Bad credentials get a clear, safe message",
  },
  "forgot-password": {
    title: "Forgot password",
    entry: "User clicks 'Forgot password?' on login",
    action: "Submits their email address",
    backend: "Reset token generated and emailed",
    success: "User sets a new password and signs in",
    failure: "Expired/invalid tokens explained with retry",
  },
  pricing: {
    title: "Pricing page",
    entry: "Prospect opens pricing from the nav",
    action: "Compares plans and picks one",
    backend: "Plan data and any currency logic load",
    success: "Prospect starts checkout or signup",
    failure: "Confusing plans or dead buttons — prospect leaves",
  },
  checkout: {
    title: "Checkout",
    entry: "Buyer proceeds from cart or pricing",
    action: "Enters payment details",
    backend: "Payment intent created and confirmed by provider",
    success: "Payment verified server-side, order fulfilled",
    failure: "Declines return buyer to a recoverable state",
  },
  "contact-form": {
    title: "Contact form",
    entry: "Visitor opens the contact page",
    action: "Writes and submits a message",
    backend: "Message validated, stored, and delivered",
    success: "Visitor sees confirmed delivery",
    failure: "Failed sends are reported, message preserved",
  },
  dashboard: {
    title: "Dashboard",
    entry: "User navigates to the app after login",
    action: "Reviews data and takes core actions",
    backend: "Session verified, user-scoped data fetched",
    success: "Data loads fast and actions persist",
    failure: "Fetch failures show error states with retry",
  },
  "admin-panel": {
    title: "Admin panel",
    entry: "Admin opens the admin area",
    action: "Manages users, content, or settings",
    backend: "Role verified server-side on every request",
    success: "Privileged changes apply and are logged",
    failure: "Non-admins are rejected at the server",
  },
  "file-upload": {
    title: "File upload",
    entry: "User picks a file to upload",
    action: "File is selected and submitted",
    backend: "Type and size validated, stored safely",
    success: "Upload confirmed and file usable",
    failure: "Rejected files get a specific reason",
  },
  search: {
    title: "Search",
    entry: "User opens search",
    action: "Types a query",
    backend: "Query executes with sane limits",
    success: "Relevant results render quickly",
    failure: "No-results and error cases are designed",
  },
  booking: {
    title: "Booking",
    entry: "Customer opens the booking calendar",
    action: "Picks a slot and confirms",
    backend: "Availability checked, slot locked atomically",
    success: "Booking confirmed with notification",
    failure: "Conflicts and stale slots handled gracefully",
  },
  payment: {
    title: "Payment",
    entry: "User initiates a payment or subscription",
    action: "Confirms amount and method",
    backend: "Provider processes; webhook verifies result",
    success: "Verified payment unlocks the product",
    failure: "Failures never fake success or double-charge",
  },
  "api-endpoints": {
    title: "API endpoints",
    entry: "Client or integration calls the API",
    action: "Request hits an endpoint",
    backend: "Auth, validation, and rate limits enforced",
    success: "Well-formed response returned",
    failure: "Errors follow a consistent contract",
  },
  "mobile-nav": {
    title: "Mobile navigation",
    entry: "Phone visitor taps the menu button",
    action: "Menu opens with all primary links",
    backend: "Route change triggers navigation",
    success: "Menu closes, page scrolls normally",
    failure: "Menu never traps focus or locks scroll",
  },
};

const CATEGORY_STEP: Partial<Record<CategoryId, JourneyStepKey>> = {
  auth: "entry",
  forms: "action",
  ux: "action",
  mobile: "action",
  api: "backend",
  payments: "backend",
  security: "backend",
  "error-handling": "failure",
  "core-flows": "success",
  "ai-risk": "success",
};

const RULE_STEP: Record<string, JourneyStepKey> = {
  "fake-success-states": "success",
  "missing-input-validation": "action",
  "no-db-error-handling": "backend",
  "missing-error-states": "failure",
  "unverified-webhooks": "backend",
  "checkout-failure-recovery": "failure",
  "broken-mobile-nav": "action",
  "no-viewport-meta": "action",
  "unprotected-dashboard": "entry",
  "admin-route-unguarded": "entry",
  "client-side-only-auth": "entry",
};

const FLOW_RELATED_CATEGORIES: Record<FlowId, CategoryId[]> = {
  homepage: ["seo", "performance", "mobile"],
  signup: ["forms", "auth", "core-flows"],
  login: ["auth", "core-flows"],
  "forgot-password": ["auth", "error-handling"],
  pricing: ["seo", "ux"],
  checkout: ["payments", "forms", "core-flows"],
  "contact-form": ["forms", "error-handling"],
  dashboard: ["auth", "ux", "error-handling"],
  "admin-panel": ["auth", "security"],
  "file-upload": ["security", "error-handling"],
  search: ["ux", "performance"],
  booking: ["core-flows", "error-handling", "forms"],
  payment: ["payments", "security"],
  "api-endpoints": ["api", "security"],
  "mobile-nav": ["mobile", "accessibility"],
};

function buildJourneys(input: AuditInput, issues: Issue[]): FlowJourney[] {
  return input.flows.map((flow) => {
    const template = JOURNEY_TEMPLATES[flow];
    const direct = issues.filter((i) => i.flow === flow);
    const related = issues.filter(
      (i) => !i.flow && FLOW_RELATED_CATEGORIES[flow].includes(i.category)
    );
    const flowIssues = [...direct, ...related];

    const stepStatus: Record<JourneyStepKey, Severity> = {
      entry: "pass",
      action: "pass",
      backend: "pass",
      success: "pass",
      failure: "pass",
    };
    for (const issue of flowIssues) {
      const step = RULE_STEP[issue.ruleId] ?? CATEGORY_STEP[issue.category] ?? "backend";
      if (issue.severity === "critical" || stepStatus[step] === "pass") {
        stepStatus[step] = issue.severity === "critical" ? "critical" : "warning";
      }
    }

    const severity: Severity = flowIssues.some((i) => i.severity === "critical")
      ? "critical"
      : flowIssues.length > 0
        ? "warning"
        : "pass";
    const worst = flowIssues.find((i) => i.severity === "critical") ?? flowIssues[0];

    const steps: JourneyStep[] = (
      [
        ["entry", "Entry", template.entry],
        ["action", "Action", template.action],
        ["backend", "Backend dependency", template.backend],
        ["success", "Success state", template.success],
        ["failure", "Failure state", template.failure],
      ] as const
    ).map(([key, label, detail]) => ({ key, label, detail, status: stepStatus[key] }));

    return {
      flow,
      title: template.title,
      severity,
      steps,
      issueIds: flowIssues.map((i) => i.id),
      risk:
        severity === "pass"
          ? "No detected risk — flow checks passed."
          : worst
            ? worst.whyItMatters
            : "",
      fixRequired:
        severity === "pass"
          ? "None — keep it covered with a smoke test."
          : worst
            ? worst.recommendedFix
            : "",
    };
  });
}

export function ruleForIssue(ruleId: string) {
  return RULES_BY_ID[ruleId];
}
