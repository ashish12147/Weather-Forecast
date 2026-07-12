import { runAudit } from "./engine";
import type { ScanResult } from "./scan/types";
import type { EvidenceSource } from "./scan/types";
import type { AgencyInfo, Audit, AuditInput, RiskProfile } from "./types";

/**
 * Synthetic demo audits.
 *
 * These are fictional apps paired with a hand-built ScanResult — the exact
 * shape the real scanner produces — so the demos flow through the identical
 * engine and render precisely what a real audit would, without any live
 * network calls. Confirmed findings tell each app's story; cleared findings
 * show what the scan verified as fine; the engine adds advisory items from
 * each app's risk profile.
 */

function risk(overrides: Partial<RiskProfile>): RiskProfile {
  return {
    collectsUserData: false,
    processesPayments: false,
    usesAuth: false,
    hasAdminFeatures: false,
    uploadsFiles: false,
    usesAiApis: false,
    storesCustomerData: false,
    sendsEmails: false,
    hasPublicForms: false,
    isClientFacing: false,
    ...overrides,
  };
}

const NO_AGENCY: AgencyInfo = { clientName: "", agencyName: "", reviewerName: "", notes: "" };

type Confirmed = [ruleId: string, source: EvidenceSource, evidence: string];

interface DemoScanSpec {
  finalUrl: string;
  title: string;
  server: string;
  browserUsed?: boolean;
  repo?: { owner: string; repo: string; fileCount: number };
  confirmed: Confirmed[];
  cleared: [ruleId: string, source: EvidenceSource, detail: string][];
  notes?: string[];
}

function buildScan(spec: DemoScanSpec): ScanResult {
  const findings = [
    ...spec.confirmed.map(([ruleId, source, evidence]) => ({
      ruleId,
      status: "confirmed" as const,
      source,
      evidence,
    })),
    ...spec.cleared.map(([ruleId, source, evidence]) => ({
      ruleId,
      status: "cleared" as const,
      source,
      evidence,
    })),
  ];
  return {
    reachable: true,
    startedAt: "2026-06-01T00:00:00.000Z",
    finishedAt: "2026-06-01T00:00:24.000Z",
    durationMs: 24000,
    meta: {
      requestedUrl: spec.finalUrl,
      finalUrl: spec.finalUrl,
      httpStatus: 200,
      pageTitle: spec.title,
      server: spec.server,
      contentBytes: 48000,
    },
    repo: spec.repo
      ? { scanned: true, owner: spec.repo.owner, repo: spec.repo.repo, fileCount: spec.repo.fileCount }
      : { scanned: false },
    browserUsed: spec.browserUsed ?? true,
    checkedRuleIds: findings.map((f) => f.ruleId),
    findings,
    log: findings.map((f) => ({
      id: f.ruleId,
      source: f.source,
      label: f.ruleId,
      ok: f.status === "cleared",
      detail: f.evidence,
    })),
    notes: spec.notes ?? [],
  };
}

interface DemoSpec {
  id: string;
  createdAt: string;
  input: AuditInput;
  agency: AgencyInfo;
  scan: ScanResult;
}

const DEMOS: DemoSpec[] = [
  {
    // AI SaaS that looks finished; scan finds hygiene gaps, engine adds the
    // architecture-level advisories (fake success, validation) to verify.
    id: "demo-taskpilot",
    createdAt: "2026-06-28T10:15:00.000Z",
    agency: NO_AGENCY,
    input: {
      appName: "TaskPilot AI",
      appUrl: "https://taskpilot-ai.example.com",
      repoUrl: "https://github.com/example/taskpilot-ai",
      appType: "saas",
      builtWith: "lovable",
      launchStage: "beta",
      flows: ["homepage", "signup", "login", "dashboard", "mobile-nav", "api-endpoints"],
      risk: risk({
        collectsUserData: true,
        usesAuth: true,
        usesAiApis: true,
        storesCustomerData: true,
        hasPublicForms: true,
        isClientFacing: true,
      }),
      stack: {
        framework: "Next.js",
        database: "Supabase (Postgres)",
        authProvider: "Supabase Auth",
        paymentProvider: "",
        hostingProvider: "Vercel",
        envChecklist: ["secrets-in-env", "gitignore-env", "env-set-on-host", "env-example"],
        knownIssues: "Signup occasionally shows success but no confirmation email arrives.",
      },
    },
    scan: buildScan({
      finalUrl: "https://taskpilot-ai.example.com/",
      title: "TaskPilot AI — Your AI project manager",
      server: "Vercel",
      repo: { owner: "example", repo: "taskpilot-ai", fileCount: 214 },
      confirmed: [
        ["missing-security-headers", "http", "Missing 3 baseline security headers: Content-Security-Policy, Referrer-Policy, Permissions-Policy."],
        ["missing-form-labels", "html", "2 of 5 form fields on the signup page have no associated <label> or aria-label."],
        ["no-caching-strategy", "assets", "Static JS is served without a long-lived cache header (Cache-Control: no-store)."],
        ["no-test-coverage", "repo", "No test files found across 214 tracked files and no CI workflows."],
      ],
      cleared: [
        ["broken-metadata", "html", "Title and meta description are set with a production canonical."],
        ["missing-social-cards", "html", "Open Graph title and image present."],
        ["no-viewport-meta", "html", "Responsive viewport tag present."],
        ["hardcoded-api-keys", "assets", "No secret-shaped values in 6 bundles scanned."],
        ["mobile-layout-overflow", "browser", "No horizontal overflow at 375px."],
        ["no-sitemap-robots", "discovery", "robots.txt and sitemap.xml both served."],
        ["missing-html-lang", "html", 'Document language is "en".'],
      ],
    }),
  },
  {
    id: "demo-harboroak",
    createdAt: "2026-06-24T15:40:00.000Z",
    agency: {
      clientName: "Harbor & Oak Studio",
      agencyName: "Northlane Digital",
      reviewerName: "Priya Raman",
      notes: "Pre-handoff review before the client walkthrough on Friday.",
    },
    input: {
      appName: "Harbor & Oak Studio",
      appUrl: "https://harborandoak.example.com",
      repoUrl: "",
      appType: "client-website",
      builtWith: "cursor",
      launchStage: "client-review",
      flows: ["homepage", "contact-form", "mobile-nav"],
      risk: risk({ collectsUserData: true, hasPublicForms: true, isClientFacing: true, sendsEmails: true }),
      stack: {
        framework: "Next.js",
        database: "",
        authProvider: "",
        paymentProvider: "",
        hostingProvider: "Netlify",
        envChecklist: ["secrets-in-env", "gitignore-env", "env-set-on-host", "env-example"],
        knownIssues: "",
      },
    },
    scan: buildScan({
      finalUrl: "https://harborandoak.example.com/",
      title: "Harbor & Oak — Interior Design Studio",
      server: "Netlify",
      confirmed: [
        ["mobile-layout-overflow", "browser", "The page overflows horizontally by 148px at 375px width, forcing sideways scrolling on phones."],
        ["small-touch-targets", "browser", "9 of 22 interactive elements are under 40px on mobile."],
        ["missing-social-cards", "html", "No og:image or twitter:card, so shared links render without a preview."],
        ["no-sitemap-robots", "discovery", "Missing sitemap.xml."],
        ["no-privacy-policy", "discovery", "No privacy policy page found, though the contact form collects personal data."],
      ],
      cleared: [
        ["broken-metadata", "html", "Title and description are set."],
        ["missing-html-lang", "html", 'Document language is "en".'],
        ["images-missing-alt", "html", "All content images have alt text."],
        ["hardcoded-api-keys", "assets", "No secrets found in client code."],
        ["missing-security-headers", "http", "Security headers present via Netlify config."],
      ],
    }),
  },
  {
    id: "demo-metricsdeck",
    createdAt: "2026-06-17T09:05:00.000Z",
    agency: NO_AGENCY,
    input: {
      appName: "MetricsDeck",
      appUrl: "https://metricsdeck.example.com",
      repoUrl: "https://github.com/example/metricsdeck",
      appType: "dashboard",
      builtWith: "bolt",
      launchStage: "production",
      flows: ["login", "dashboard", "admin-panel", "search", "api-endpoints"],
      risk: risk({ collectsUserData: true, usesAuth: true, hasAdminFeatures: true, storesCustomerData: true }),
      stack: {
        framework: "React + Express",
        database: "PostgreSQL",
        authProvider: "Custom JWT",
        paymentProvider: "",
        hostingProvider: "Railway",
        envChecklist: ["secrets-in-env", "gitignore-env", "env-set-on-host"],
        knownIssues: "",
      },
    },
    scan: buildScan({
      finalUrl: "https://metricsdeck.example.com/",
      title: "MetricsDeck",
      server: "Railway",
      repo: { owner: "example", repo: "metricsdeck", fileCount: 168 },
      confirmed: [
        ["admin-route-unguarded", "discovery", "Unauthenticated GET /admin returned HTTP 200 with an admin dashboard shell and no sign-in prompt — the route renders without a server-side auth guard."],
        ["unprotected-dashboard", "discovery", "Unauthenticated GET /dashboard returned HTTP 200 with user data and no redirect to login."],
        ["insecure-cookies", "http", "Session cookie 'sid' is set without the HttpOnly flag."],
        ["missing-security-headers", "http", "Missing 4 baseline security headers including Content-Security-Policy."],
        ["no-monitoring", "repo", "No error-tracking dependency present in package.json."],
      ],
      cleared: [
        ["broken-metadata", "html", "Title and description are set."],
        ["hardcoded-api-keys", "assets", "No secrets found in client bundles."],
        ["mobile-layout-overflow", "browser", "No horizontal overflow at 375px."],
      ],
    }),
  },
  {
    id: "demo-loomshop",
    createdAt: "2026-06-10T18:20:00.000Z",
    agency: NO_AGENCY,
    input: {
      appName: "Loomshop",
      appUrl: "https://loomshop.example.com",
      repoUrl: "https://github.com/example/loomshop",
      appType: "ecommerce",
      builtWith: "replit",
      launchStage: "beta",
      flows: ["homepage", "pricing", "checkout", "payment", "contact-form", "search", "mobile-nav"],
      risk: risk({
        collectsUserData: true,
        processesPayments: true,
        usesAuth: true,
        storesCustomerData: true,
        sendsEmails: true,
        hasPublicForms: true,
        isClientFacing: true,
      }),
      stack: {
        framework: "Next.js",
        database: "PlanetScale (MySQL)",
        authProvider: "Auth.js",
        paymentProvider: "Stripe",
        hostingProvider: "Vercel",
        envChecklist: ["secrets-in-env", "gitignore-env", "env-set-on-host", "env-example", "prod-keys-separate"],
        knownIssues: "Abandoned Stripe sessions sometimes leave the cart in a weird state.",
      },
    },
    scan: buildScan({
      finalUrl: "https://loomshop.example.com/",
      title: "Loomshop — Handmade textiles",
      server: "Vercel",
      repo: { owner: "example", repo: "loomshop", fileCount: 301 },
      confirmed: [
        ["heavy-client-bundle", "assets", "First-load JavaScript totals ~2.10 MB across 14 same-origin bundles."],
        ["no-caching-strategy", "assets", "Product images are served without a long-lived cache header."],
        ["missing-security-headers", "http", "Missing Content-Security-Policy and Permissions-Policy."],
      ],
      cleared: [
        ["broken-metadata", "html", "Metadata set with a production canonical."],
        ["missing-social-cards", "html", "Open Graph tags present."],
        ["no-sitemap-robots", "discovery", "robots.txt and sitemap.xml served."],
        ["hardcoded-api-keys", "assets", "No secrets in client bundles."],
        ["mobile-layout-overflow", "browser", "No overflow at 375px."],
        ["no-privacy-policy", "discovery", "Privacy policy published."],
        ["no-test-coverage", "repo", "42 test files present with a CI workflow."],
      ],
    }),
  },
  {
    id: "demo-promptpolish",
    createdAt: "2026-06-03T12:00:00.000Z",
    agency: NO_AGENCY,
    input: {
      appName: "PromptPolish",
      appUrl: "https://promptpolish.example.com",
      repoUrl: "https://github.com/example/promptpolish",
      appType: "ai-tool",
      builtWith: "codex",
      launchStage: "prototype",
      flows: ["homepage", "signup", "dashboard", "api-endpoints"],
      risk: risk({ collectsUserData: true, usesAuth: true, usesAiApis: true, hasPublicForms: true }),
      stack: {
        framework: "Next.js",
        database: "SQLite (dev)",
        authProvider: "Clerk",
        paymentProvider: "",
        hostingProvider: "",
        envChecklist: [],
        knownIssues: "OpenAI key is still pasted in lib/ai.ts from the first prototype session.",
      },
    },
    scan: buildScan({
      finalUrl: "https://promptpolish.example.com/",
      title: "PromptPolish — Rewrite your prompts",
      server: "Vercel",
      repo: { owner: "example", repo: "promptpolish", fileCount: 96 },
      confirmed: [
        ["hardcoded-api-keys", "assets", "Secret-shaped value found in client-delivered code: OpenAI API key in main-abc123.js (sk-proj… (51 chars)). Treat any committed key as leaked and rotate it."],
        ["ai-key-in-client", "assets", "Client code calls api.openai.com directly, which requires shipping the API key to the browser."],
        ["missing-security-headers", "http", "Missing all five baseline security headers."],
        ["no-viewport-meta", "html", "No responsive viewport meta tag."],
        ["no-test-coverage", "repo", "No test files found across 96 tracked files."],
      ],
      cleared: [
        ["broken-metadata", "html", "Title and description are set."],
        ["mobile-layout-overflow", "browser", "No overflow at 375px."],
      ],
    }),
  },
  {
    id: "demo-bookbarber",
    createdAt: "2026-05-27T08:30:00.000Z",
    agency: {
      clientName: "Fade District Barbershop",
      agencyName: "Northlane Digital",
      reviewerName: "Priya Raman",
      notes: "Client reported double bookings twice last week. Calendar states are the priority.",
    },
    input: {
      appName: "BookBarber",
      appUrl: "https://bookbarber.example.com",
      repoUrl: "https://github.com/example/bookbarber",
      appType: "marketplace",
      builtWith: "fable",
      launchStage: "post-launch",
      flows: ["homepage", "booking", "login", "contact-form", "mobile-nav"],
      risk: risk({
        collectsUserData: true,
        usesAuth: true,
        storesCustomerData: true,
        sendsEmails: true,
        hasPublicForms: true,
        isClientFacing: true,
      }),
      stack: {
        framework: "Remix",
        database: "Supabase (Postgres)",
        authProvider: "Supabase Auth",
        paymentProvider: "",
        hostingProvider: "Fly.io",
        envChecklist: ["secrets-in-env", "gitignore-env", "env-set-on-host", "env-example", "backups", "error-tracking"],
        knownIssues: "Two double bookings reported; calendar sometimes shows stale availability after a slow response.",
      },
    },
    scan: buildScan({
      finalUrl: "https://bookbarber.example.com/",
      title: "BookBarber — Book your next cut",
      server: "Fly.io",
      repo: { owner: "example", repo: "bookbarber", fileCount: 142 },
      confirmed: [
        ["broken-images", "browser", "2 images on the booking page failed to load (natural size 0)."],
        ["missing-error-states", "browser", "1 network request 5xx'd on load; verify it surfaces a user-facing error state."],
        ["small-touch-targets", "browser", "6 of 18 calendar controls are under 40px on mobile."],
        ["placeholder-logic", "repo", "11 TODO/FIXME markers across sampled source — unfinished calendar logic likely remains."],
      ],
      cleared: [
        ["broken-metadata", "html", "Metadata is set."],
        ["missing-security-headers", "http", "Security headers present."],
        ["hardcoded-api-keys", "assets", "No secrets in client code."],
        ["no-sitemap-robots", "discovery", "robots.txt and sitemap.xml served."],
        ["mobile-layout-overflow", "browser", "No horizontal overflow at 375px."],
      ],
    }),
  },
];

export function buildDemoAudits(): Audit[] {
  return DEMOS.map((demo) => ({
    id: demo.id,
    createdAt: demo.createdAt,
    updatedAt: demo.createdAt,
    isDemo: true,
    input: demo.input,
    agency: demo.agency,
    result: runAudit(demo.input, demo.scan),
  }));
}
