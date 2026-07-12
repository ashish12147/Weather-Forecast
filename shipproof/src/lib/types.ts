/**
 * Core domain types for ShipProof.
 *
 * The data model is storage-agnostic: everything is plain serializable JSON
 * so the same shapes work against localStorage today and Supabase later
 * (see src/lib/integrations/supabase.ts).
 */

export type AppType =
  | "landing-page"
  | "saas"
  | "ecommerce"
  | "dashboard"
  | "marketplace"
  | "ai-tool"
  | "client-website"
  | "internal-tool";

export type BuiltWith =
  | "fable"
  | "codex"
  | "cursor"
  | "lovable"
  | "bolt"
  | "replit"
  | "claude-code"
  | "other";

export type LaunchStage =
  | "prototype"
  | "beta"
  | "client-review"
  | "production"
  | "post-launch";

export type FlowId =
  | "homepage"
  | "signup"
  | "login"
  | "forgot-password"
  | "pricing"
  | "checkout"
  | "contact-form"
  | "dashboard"
  | "admin-panel"
  | "file-upload"
  | "search"
  | "booking"
  | "payment"
  | "api-endpoints"
  | "mobile-nav";

export type RiskKey =
  | "collectsUserData"
  | "processesPayments"
  | "usesAuth"
  | "hasAdminFeatures"
  | "uploadsFiles"
  | "usesAiApis"
  | "storesCustomerData"
  | "sendsEmails"
  | "hasPublicForms"
  | "isClientFacing";

export type RiskProfile = Record<RiskKey, boolean>;

export type CategoryId =
  | "ux"
  | "mobile"
  | "core-flows"
  | "auth"
  | "forms"
  | "payments"
  | "api"
  | "error-handling"
  | "security"
  | "privacy"
  | "seo"
  | "performance"
  | "accessibility"
  | "deployment"
  | "maintainability"
  | "ai-risk";

export type Severity = "pass" | "warning" | "critical";
export type IssueSeverity = "warning" | "critical";
export type Difficulty = "quick" | "moderate" | "involved";

export type AgentId = "codex" | "fable" | "cursor" | "claude-code" | "generic";

export interface StackInfo {
  framework: string;
  database: string;
  authProvider: string;
  paymentProvider: string;
  hostingProvider: string;
  /** ids of EnvChecklistItem the user confirmed are true for their app */
  envChecklist: string[];
  knownIssues: string;
}

export interface AgencyInfo {
  clientName: string;
  agencyName: string;
  reviewerName: string;
  notes: string;
}

export interface AuditInput {
  appName: string;
  appUrl: string;
  repoUrl: string;
  appType: AppType;
  builtWith: BuiltWith;
  launchStage: LaunchStage;
  flows: FlowId[];
  risk: RiskProfile;
  stack: StackInfo;
}

/** Structured pieces every fix prompt is assembled from. */
export interface PromptSpec {
  problem: string;
  filesLikely: string[];
  requiredBehavior: string;
  acceptance: string[];
  testing: string[];
  constraints: string[];
}

/** Where a finding came from. */
export type IssueSource =
  | "http"
  | "html"
  | "assets"
  | "discovery"
  | "links"
  | "browser"
  | "repo"
  | "questionnaire"
  | "advisory";

/**
 * confirmed = measured by the live scan, or proven directly by the answers
 * (e.g. checkout selected with no payment provider). advisory = raised from
 * the questionnaire for something a black-box scan can't verify (e.g. whether
 * inputs are validated server-side) — a checklist item, not a measurement.
 */
export type Confidence = "confirmed" | "advisory";

export interface Issue {
  id: string;
  ruleId: string;
  title: string;
  category: CategoryId;
  severity: IssueSeverity;
  difficulty: Difficulty;
  /** True when this finding is one of the common AI-generated-code patterns. */
  aiPattern: boolean;
  /** The user flow this issue is attached to, if any. */
  flow?: FlowId;
  whyItMatters: string;
  recommendedFix: string;
  prompt: PromptSpec;
  /** Agency mode: internal-only issues are hidden from client reports. */
  clientVisible: boolean;
  source: IssueSource;
  confidence: Confidence;
  /** Concrete evidence for a confirmed finding, or why it's advisory. */
  evidence: string;
}

/** One line in the scan's transparency log. */
export interface AuditEvidence {
  id: string;
  source: IssueSource;
  label: string;
  ok: boolean;
  detail: string;
}

/** Summary of the live scan attached to every audit. */
export interface ScanSummary {
  ran: boolean;
  reachable: boolean;
  browserUsed: boolean;
  repoScanned: boolean;
  finalUrl?: string;
  httpStatus?: number;
  pageTitle?: string;
  server?: string;
  durationMs: number;
  confirmedCount: number;
  advisoryCount: number;
  clearedCount: number;
  log: AuditEvidence[];
  notes: string[];
  error?: string;
}

export interface CategoryResult {
  category: CategoryId;
  /** 0-100. */
  score: number;
  severity: Severity;
  applicable: boolean;
  issueIds: string[];
  summary: string;
}

export type JourneyStepKey =
  | "entry"
  | "action"
  | "backend"
  | "success"
  | "failure";

export interface JourneyStep {
  key: JourneyStepKey;
  label: string;
  detail: string;
  status: Severity;
}

export interface FlowJourney {
  flow: FlowId;
  title: string;
  severity: Severity;
  steps: JourneyStep[];
  risk: string;
  fixRequired: string;
  issueIds: string[];
}

export type VerdictId =
  | "launch-ready"
  | "soft-launch"
  | "needs-fixes"
  | "high-risk"
  | "do-not-launch";

export interface AuditResult {
  overallScore: number;
  verdict: VerdictId;
  categories: CategoryResult[];
  issues: Issue[];
  journeys: FlowJourney[];
  /** Issue ids: worst problems standing between this app and launch. */
  blockers: string[];
  /** Issue ids: low-effort fixes with outsized impact. */
  quickWins: string[];
  summary: string;
  launchDecision: string;
  scan: ScanSummary;
}

export interface Audit {
  id: string;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
  input: AuditInput;
  agency: AgencyInfo;
  result: AuditResult;
}

export interface PromptPack {
  id: string;
  name: string;
  auditId: string;
  auditName: string;
  agent: AgentId;
  createdAt: string;
  prompts: { issueId: string; title: string; text: string }[];
}

export interface AppSettings {
  agencyName: string;
  reviewerName: string;
}

export interface ShipProofData {
  version: number;
  audits: Audit[];
  promptPacks: PromptPack[];
  settings: AppSettings;
}
