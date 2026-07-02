import { CATEGORIES, verdictForScore } from "./constants";
import { createRng } from "./rng";
import { RULES, RULES_BY_ID, type Rule } from "./rules";
import type {
  AuditInput,
  AuditResult,
  CategoryId,
  CategoryResult,
  FlowId,
  FlowJourney,
  Issue,
  JourneyStep,
  JourneyStepKey,
  Severity,
} from "./types";

/**
 * The ShipProof audit engine.
 *
 * Rule-based and fully deterministic: the same inputs always produce the same
 * report. Rules fire either because the inputs prove a gap (`certain`), or via
 * the simulated static detector (seeded RNG standing in for the real scanners
 * documented in src/lib/integrations).
 */

const CRITICAL_PENALTY = 32;
const WARNING_PENALTY = 13;

const STAGE_DETECTION_MULTIPLIER: Record<AuditInput["launchStage"], number> = {
  prototype: 1.15,
  beta: 0.95,
  "client-review": 0.85,
  production: 0.7,
  "post-launch": 0.6,
};

/** Categories where failures hurt users the most weigh more in the overall. */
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

export interface RunAuditOptions {
  /** Rule ids that must fire (used to shape the synthetic demo audits). */
  forceRules?: string[];
  /** Rule ids that must not fire via the simulated detector. */
  suppressRules?: string[];
}

function issueFromRule(rule: Rule): Issue {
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

export function runAudit(
  input: AuditInput,
  opts: RunAuditOptions = {}
): AuditResult {
  const seed = [
    input.appName,
    input.appUrl,
    input.builtWith,
    input.launchStage,
    input.appType,
    [...input.flows].sort().join(","),
  ].join("|");
  const rng = createRng(seed);
  const stageMult = STAGE_DETECTION_MULTIPLIER[input.launchStage];
  const forced = new Set(opts.forceRules ?? []);
  const suppressed = new Set(opts.suppressRules ?? []);

  const issues: Issue[] = [];
  for (const rule of RULES) {
    if (!rule.relevant(input)) continue;
    const roll = rng(); // always consume so the stream stays stable per input
    let fires = false;
    if (forced.has(rule.id)) fires = true;
    else if (rule.certain?.(input)) fires = true;
    else if (suppressed.has(rule.id)) fires = false;
    else if (rule.likelihood !== undefined)
      fires = roll < rule.likelihood * stageMult;
    if (fires) issues.push(issueFromRule(rule));
  }

  const categories = CATEGORIES.map((cat) =>
    scoreCategory(cat.id, input, issues)
  );
  const criticals = issues.filter((i) => i.severity === "critical");

  // Weighted category mean, capped so critical findings always block the
  // "launch-ready" and "soft launch" bands: one critical is never shippable.
  let overallScore = computeOverallScore(categories);
  const heavyCriticals = criticals.filter((i) =>
    ["security", "auth", "payments", "core-flows"].includes(i.category)
  ).length;
  if (criticals.length > 0)
    overallScore = Math.min(overallScore, 74 - (criticals.length - 1) * 4);
  if (criticals.length >= 2 && heavyCriticals >= 2)
    overallScore = Math.min(overallScore, 58);
  if (criticals.length >= 4) overallScore = Math.min(overallScore, 45);
  if (criticals.length >= 6) overallScore = Math.min(overallScore, 38);

  const verdict = verdictForScore(overallScore);
  const blockers = [...criticals]
    .sort(
      (a, b) => CATEGORY_WEIGHT[b.category] - CATEGORY_WEIGHT[a.category]
    )
    .slice(0, 5)
    .map((i) => i.id);
  const quickWins = issues
    .filter((i) => i.severity === "warning" && i.difficulty === "quick")
    .sort((a, b) => CATEGORY_WEIGHT[b.category] - CATEGORY_WEIGHT[a.category])
    .slice(0, 6)
    .map((i) => i.id);

  const warnings = issues.length - criticals.length;
  const summary =
    issues.length === 0
      ? `${input.appName} passed every applicable check. No blocking issues were found.`
      : `${input.appName} has ${criticals.length} critical issue${
          criticals.length === 1 ? "" : "s"
        } and ${warnings} warning${warnings === 1 ? "" : "s"} across ${
          categories.filter((c) => c.applicable && c.severity !== "pass").length
        } categories. ${
          criticals.length > 0
            ? "Critical issues should be fixed before real users touch this build."
            : "Nothing blocking, but the warnings below will surface as support tickets after launch."
        }`;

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
  };
}

function scoreCategory(
  category: CategoryId,
  input: AuditInput,
  issues: Issue[]
): CategoryResult {
  const relevantRules = RULES.filter(
    (r) => r.category === category && r.relevant(input)
  );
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
    score -= issue.severity === "critical" ? CRITICAL_PENALTY : WARNING_PENALTY;
  }
  score = Math.max(6, Math.round(score));
  const severity: Severity = catIssues.some((i) => i.severity === "critical")
    ? "critical"
    : catIssues.length > 0
      ? "warning"
      : "pass";
  const label = CATEGORIES.find((c) => c.id === category)!.label;
  const summary =
    severity === "pass"
      ? `${label} checks passed — no issues detected.`
      : severity === "warning"
        ? `${catIssues.length} warning${catIssues.length === 1 ? "" : "s"} to clean up before a public push.`
        : `Contains ${catIssues.filter((i) => i.severity === "critical").length} launch-blocking issue${
            catIssues.filter((i) => i.severity === "critical").length === 1 ? "" : "s"
          }.`;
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
  let totalWeight = 0;
  for (const c of applicable) {
    const w = CATEGORY_WEIGHT[c.category];
    weighted += c.score * w;
    totalWeight += w;
  }
  return Math.round(weighted / totalWeight);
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

/** Which journey step an issue in a given category degrades. */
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
  "unprotected-dashboard": "entry",
  "admin-route-unguarded": "entry",
  "client-side-only-auth": "entry",
};

/** Categories whose issues bleed into a given flow even without a flow tag. */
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
      const step =
        RULE_STEP[issue.ruleId] ?? CATEGORY_STEP[issue.category] ?? "backend";
      if (
        issue.severity === "critical" ||
        stepStatus[step] === "pass"
      ) {
        stepStatus[step] =
          issue.severity === "critical" ? "critical" : "warning";
      }
    }

    const severity: Severity = flowIssues.some((i) => i.severity === "critical")
      ? "critical"
      : flowIssues.length > 0
        ? "warning"
        : "pass";

    const worst =
      flowIssues.find((i) => i.severity === "critical") ?? flowIssues[0];

    const steps: JourneyStep[] = (
      [
        ["entry", "Entry", template.entry],
        ["action", "Action", template.action],
        ["backend", "Backend dependency", template.backend],
        ["success", "Success state", template.success],
        ["failure", "Failure state", template.failure],
      ] as const
    ).map(([key, label, detail]) => ({
      key,
      label,
      detail,
      status: stepStatus[key],
    }));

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

/** Convenience lookup used across the UI. */
export function ruleForIssue(ruleId: string) {
  return RULES_BY_ID[ruleId];
}
