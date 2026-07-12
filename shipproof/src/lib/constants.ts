import type {
  AgentId,
  AppType,
  BuiltWith,
  CategoryId,
  Difficulty,
  FlowId,
  LaunchStage,
  RiskKey,
  Severity,
  VerdictId,
} from "./types";

export const APP_TYPES: { value: AppType; label: string }[] = [
  { value: "landing-page", label: "Landing page" },
  { value: "saas", label: "SaaS app" },
  { value: "ecommerce", label: "Ecommerce" },
  { value: "dashboard", label: "Dashboard" },
  { value: "marketplace", label: "Marketplace" },
  { value: "ai-tool", label: "AI tool" },
  { value: "client-website", label: "Client website" },
  { value: "internal-tool", label: "Internal tool" },
];

export const BUILT_WITH: { value: BuiltWith; label: string }[] = [
  { value: "fable", label: "Fable" },
  { value: "codex", label: "Codex" },
  { value: "cursor", label: "Cursor" },
  { value: "lovable", label: "Lovable" },
  { value: "bolt", label: "Bolt" },
  { value: "replit", label: "Replit" },
  { value: "claude-code", label: "Claude Code" },
  { value: "other", label: "Other" },
];

export const LAUNCH_STAGES: {
  value: LaunchStage;
  label: string;
  hint: string;
}[] = [
  { value: "prototype", label: "Prototype", hint: "Still exploring the idea" },
  { value: "beta", label: "Beta", hint: "Real users, limited rollout" },
  {
    value: "client-review",
    label: "Client review",
    hint: "About to hand off to a client",
  },
  {
    value: "production",
    label: "Production",
    hint: "Launching to the public",
  },
  {
    value: "post-launch",
    label: "Post-launch",
    hint: "Already live, hardening now",
  },
];

export const FLOWS: { value: FlowId; label: string; description: string }[] = [
  { value: "homepage", label: "Homepage", description: "First impression and entry point" },
  { value: "signup", label: "Signup", description: "Account creation flow" },
  { value: "login", label: "Login", description: "Returning-user sign in" },
  { value: "forgot-password", label: "Forgot password", description: "Password reset flow" },
  { value: "pricing", label: "Pricing page", description: "Plans and purchase intent" },
  { value: "checkout", label: "Checkout", description: "Cart to paid conversion" },
  { value: "contact-form", label: "Contact form", description: "Public inbound messages" },
  { value: "dashboard", label: "Dashboard", description: "Logged-in home for users" },
  { value: "admin-panel", label: "Admin panel", description: "Privileged management screens" },
  { value: "file-upload", label: "File upload", description: "User-supplied files" },
  { value: "search", label: "Search", description: "Finding content or records" },
  { value: "booking", label: "Booking", description: "Calendar and scheduling" },
  { value: "payment", label: "Payment", description: "Billing and subscriptions" },
  { value: "api-endpoints", label: "API endpoints", description: "Public or app-facing APIs" },
  { value: "mobile-nav", label: "Mobile navigation", description: "Menu and nav on small screens" },
];

export const RISK_QUESTIONS: { key: RiskKey; label: string }[] = [
  { key: "collectsUserData", label: "Does the app collect user data?" },
  { key: "processesPayments", label: "Does it process payments?" },
  { key: "usesAuth", label: "Does it use authentication?" },
  { key: "hasAdminFeatures", label: "Does it have admin features?" },
  { key: "uploadsFiles", label: "Does it upload files?" },
  { key: "usesAiApis", label: "Does it use AI APIs?" },
  { key: "storesCustomerData", label: "Does it store customer data?" },
  { key: "sendsEmails", label: "Does it send emails?" },
  { key: "hasPublicForms", label: "Does it have public forms?" },
  { key: "isClientFacing", label: "Is it client-facing?" },
];

export const ENV_CHECKLIST: { id: string; label: string }[] = [
  { id: "secrets-in-env", label: "All secrets live in environment variables, not in code" },
  { id: "env-example", label: "A .env.example documents every required variable" },
  { id: "prod-keys-separate", label: "Production keys are separate from test/dev keys" },
  { id: "env-set-on-host", label: "Environment variables are set on the hosting provider" },
  { id: "gitignore-env", label: ".env files are gitignored and never committed" },
  { id: "error-tracking", label: "Error tracking / monitoring is configured" },
  { id: "backups", label: "Database backups are enabled" },
];

export const CATEGORIES: {
  id: CategoryId;
  label: string;
  short: string;
  description: string;
}[] = [
  { id: "ux", label: "UX readiness", short: "UX", description: "Loading, empty, and feedback states users will actually hit" },
  { id: "mobile", label: "Mobile readiness", short: "Mobile", description: "Layout, navigation, and touch behavior on small screens" },
  { id: "core-flows", label: "Core flow readiness", short: "Core flows", description: "The critical journeys that must work end to end" },
  { id: "auth", label: "Auth & session readiness", short: "Auth", description: "Route guards, sessions, and account recovery" },
  { id: "forms", label: "Form validation", short: "Forms", description: "Client and server validation on every input" },
  { id: "payments", label: "Payment readiness", short: "Payments", description: "Checkout integrity, webhooks, and failure handling" },
  { id: "api", label: "API readiness", short: "API", description: "Authentication, rate limits, and error contracts" },
  { id: "error-handling", label: "Error handling", short: "Errors", description: "What happens when the backend or network fails" },
  { id: "security", label: "Security hygiene", short: "Security", description: "Secrets, uploads, headers, and safe defaults" },
  { id: "privacy", label: "Privacy & data handling", short: "Privacy", description: "Policies, consent, and data lifecycle" },
  { id: "seo", label: "SEO basics", short: "SEO", description: "Metadata, canonicals, and discoverability" },
  { id: "performance", label: "Performance basics", short: "Performance", description: "Weight, images, and perceived speed" },
  { id: "accessibility", label: "Accessibility basics", short: "A11y", description: "Labels, contrast, and keyboard support" },
  { id: "deployment", label: "Deployment & config", short: "Deploy", description: "Environment, monitoring, and rollback readiness" },
  { id: "maintainability", label: "Maintainability", short: "Maintain", description: "Tests, structure, and known debt" },
  { id: "ai-risk", label: "AI-code risk patterns", short: "AI risk", description: "Failure modes specific to AI-generated codebases" },
];

export const CATEGORY_LABEL: Record<CategoryId, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.label])
) as Record<CategoryId, string>;

export const AGENTS: { id: AgentId; label: string }[] = [
  { id: "codex", label: "Codex" },
  { id: "fable", label: "Fable" },
  { id: "cursor", label: "Cursor" },
  { id: "claude-code", label: "Claude Code" },
  { id: "generic", label: "Any AI agent" },
];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  quick: "Quick win",
  moderate: "Moderate",
  involved: "Involved",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  pass: "Pass",
  warning: "Warning",
  critical: "Critical",
};

export const VERDICTS: {
  id: VerdictId;
  min: number;
  max: number;
  label: string;
  decision: string;
}[] = [
  {
    id: "launch-ready",
    min: 90,
    max: 100,
    label: "Launch-ready",
    decision:
      "Ship it. Fix the remaining warnings in your first post-launch week.",
  },
  {
    id: "soft-launch",
    min: 75,
    max: 89,
    label: "Soft launch only",
    decision:
      "Launch to a small, forgiving audience. Close the warnings before a public push.",
  },
  {
    id: "needs-fixes",
    min: 60,
    max: 74,
    label: "Needs fixes before launch",
    decision:
      "Hold the launch. Work through the blockers first — most are days, not weeks.",
  },
  {
    id: "high-risk",
    min: 40,
    max: 59,
    label: "High-risk launch",
    decision:
      "Launching now risks real user harm or reputation damage. Resolve every critical issue first.",
  },
  {
    id: "do-not-launch",
    min: 0,
    max: 39,
    label: "Do not launch",
    decision:
      "This build is not safe to put in front of users. Treat the critical list as a rebuild checklist.",
  },
];

export function verdictForScore(score: number) {
  return (
    VERDICTS.find((v) => score >= v.min && score <= v.max) ??
    VERDICTS[VERDICTS.length - 1]
  );
}

export const FLOW_LABEL: Record<FlowId, string> = Object.fromEntries(
  FLOWS.map((f) => [f.value, f.label])
) as Record<FlowId, string>;
