# ShipProof

**Built with AI? Prove it's ready to launch.**

ShipProof is a launch-readiness inspector for AI-built websites, SaaS apps,
MVPs, and client projects. It audits an app across 16 readiness categories,
produces a launch score with a clear ship / soft-launch / hold verdict, maps
broken user journeys, and generates copy-paste fix prompts for Fable, Codex,
Cursor, Claude Code, or any AI coding agent.

Built for solo founders, vibe coders, no-code builders, AI agencies,
freelancers, and small SaaS teams — including anyone selling paid
launch-readiness audits as a service.

> **Safety positioning.** ShipProof is a defensive launch-readiness and QA
> tool. It only reviews apps you own or have permission to test. It never
> attacks third-party sites, exploits vulnerabilities, or runs active
> intrusive scans, and its findings are phrased as defensive risks with safe
> remediation guidance. Reports are educational — not a security guarantee.
> Use a professional security review for sensitive production systems.

---

## Quick start

```bash
cd shipproof
npm install
npm run dev
```

Open http://localhost:3000. No environment variables, accounts, or paid APIs
are required — the app runs fully client-side.

Production build:

```bash
npm run build && npm start
```

## Demo mode

ShipProof ships in **demo mode**:

- **Persistence is localStorage** (key `shipproof.v1`). Everything you create
  stays in your browser. *Do not paste real secrets anywhere in demo mode.*
- **Six synthetic demo audits** are seeded on first load — an AI SaaS with
  fake success states, a client landing page with mobile issues, a dashboard
  with an unprotected admin route, an ecommerce checkout with payment
  concerns, an AI tool with an exposed API key placeholder, and a booking app
  with broken calendar states. They exercise every screen with realistic data.
- **Reset demo data** from *Settings* wipes the browser store and re-seeds
  the demos.
- **Detection is simulated.** The engine is rule-based and deterministic:
  some findings are proven directly by your answers (e.g. a checkout flow
  with no payment provider), while code-level patterns are sampled by a
  seeded RNG standing in for real scanners. The integration seams below are
  where real signal sources plug in.

## How scoring works

The engine (`src/lib/engine.ts`) evaluates a catalog of ~50 rules
(`src/lib/rules.ts`) against your wizard answers:

1. **Relevance** — each rule applies only when your app's flows/risk profile
   make it meaningful (payment rules need a payment flow, etc.).
2. **Firing** — a rule fires *deterministically* when your inputs prove the
   gap, or via the *simulated detector* (seeded per audit, weighted by launch
   stage: prototypes get flagged more than post-launch apps).
3. **Category scores** — each of the 16 categories starts at 100 and loses
   32 points per critical issue and 13 per warning (floor 6). A category with
   no relevant rules is marked *not applicable* and excluded from the overall.
4. **Overall score** — a weighted mean of applicable categories. Security,
   auth, payments, and core flows weigh most (1.4–1.6×); SEO and
   maintainability least (0.8–0.9×).
5. **Verdict bands** — 90–100 Launch-ready · 75–89 Soft launch only ·
   60–74 Needs fixes before launch · 40–59 High-risk launch ·
   0–39 Do not launch.

Every issue carries severity, fix difficulty, "why it matters," a recommended
fix, and a structured prompt spec (problem, files, required behavior,
acceptance criteria, testing checklist, do-not-break constraints) from which
the per-agent fix prompts are assembled (`src/lib/prompts.ts`).

## Project structure

```
src/
  app/                  Routes: landing, dashboard, audits (+wizard/detail),
                        reports, prompts, sales, settings, printable report
  components/           App shell, charts, store provider, shared widgets
  components/ui/        shadcn-style primitives (button, card, dialog, toast…)
  lib/                  Types, constants, audit engine, rule catalog,
                        prompt/sales/agency generators, demo data, storage
  lib/integrations/     Typed placeholders for every real integration
```

## Adding real integrations later

Each file in `src/lib/integrations/` documents its own implementation plan
and exposes a typed `collect(input) → IntegrationFinding[]` seam that maps
real evidence onto rule ids (confirming or clearing simulated findings).

| Integration | File | Summary |
|---|---|---|
| **GitHub API** | `integrations/github.ts` | OAuth + REST tree/contents reads; static checks for committed secrets, TODO density, missing tests, unguarded routes. Needs `GITHUB_TOKEN`. |
| **Playwright** | `integrations/playwright.ts` | Headless walkthroughs of the selected flows: mobile nav behavior, form feedback, auth redirects, error states under blocked APIs. Non-destructive scripts only. |
| **Lighthouse** | `integrations/lighthouse.ts` | Programmatic Lighthouse or the PageSpeed Insights API; maps performance/a11y/SEO audits onto ShipProof categories. |
| **Passive security scanning** | `integrations/security-scan.ts` | Semgrep rulesets on the repo, Snyk on the lockfile, OWASP ZAP in **passive mode only** for header/cookie findings. Never active attack scans. |
| **PDF export** | `integrations/pdf.ts` | Today: the report page is print-optimized HTML (Print → Save as PDF). Upgrade: server-side Chromium `page.pdf()` or client-side html2pdf. |
| **Email delivery** | `integrations/email.ts` | Resend/Postmark behind `sendReport(auditId, to)`; reuses the client-email generator. |
| **Stripe** | `integrations/stripe.ts` | Checkout Sessions + signature-verified webhooks to sell audits/agency subscriptions. |

### Adding Supabase

`src/lib/integrations/supabase.ts` contains the full plan: a three-table
schema (`audits`, `prompt_packs`, `settings`, all JSONB payloads with RLS by
`user_id`) and a `StorageAdapter` skeleton. All persistence flows through
`StorageAdapter` (`src/lib/storage.ts`) and one provider
(`src/components/store-provider.tsx`), so the swap is: implement the adapter
with `@supabase/supabase-js`, loosen the interface to async, and change one
import. Every domain object is already plain serializable JSON.

## Deploying

The app is a standard Next.js 16 project:

- **Vercel/Netlify:** point the project at the `shipproof/` directory
  (framework preset: Next.js). No env vars needed in demo mode.
- **Self-hosted:** `npm run build && npm start` behind any Node host, or
  containerize with the official Next.js Dockerfile pattern.

## Roadmap

1. **Real detection** — wire the GitHub, Playwright, and Lighthouse
   integrations so simulated findings become confirmed/cleared evidence.
2. **Accounts + Supabase** — multi-device persistence, team workspaces,
   client portals for agencies.
3. **Re-audit diffing** — track score deltas per app across audits; "fixed
   since last audit" reporting.
4. **One-click PDF + email delivery** — server-rendered PDFs sent straight
   to clients.
5. **Billing** — Stripe-powered one-off audits and agency subscriptions.
6. **Passive security scanning** — Semgrep/Snyk/ZAP-passive signal, still
   strictly defensive.
7. **Fix verification loops** — paste your agent's diff summary back in and
   have ShipProof re-check the acceptance criteria.

## Privacy & safety

- Only audit apps you own or have permission to test.
- Do not upload secrets in demo mode.
- ShipProof is not a guarantee of security.
- Reports are educational and defensive.
- Use professional security review for sensitive production systems.
- Do not run active intrusive scans against third-party systems.
