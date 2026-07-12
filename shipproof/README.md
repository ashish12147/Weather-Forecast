# ShipProof

**Built with AI? Prove it's ready to launch.**

ShipProof is a launch-readiness inspector for AI-built websites, SaaS apps,
MVPs, and client projects. Give it a URL and it **actually scans the live app** —
fetches the pages, reads the response headers, scans the JavaScript for exposed
secrets, renders in a real browser, probes for unguarded routes, and (for public
repos) statically analyzes the code. It turns that evidence into a launch score
across 16 readiness categories, maps broken user journeys, and generates
copy-paste fix prompts for Fable, Codex, Cursor, Claude Code, or any AI agent.

Built for solo founders, vibe coders, no-code builders, AI agencies,
freelancers, and small SaaS teams — including anyone selling paid
launch-readiness audits as a service.

> **Safety positioning.** ShipProof is a defensive launch-readiness and QA
> tool. It only reviews apps you own or have permission to test, and it scans
> **passively** — GET/HEAD requests, header inspection, and a browser render.
> It never attacks, fuzzes, submits data to, or exploits the target, and it
> refuses to scan private/internal hosts or cloud-metadata endpoints. Findings
> are defensive risks with safe remediation guidance — educational, not a
> security guarantee. Use a professional security review for sensitive systems.

---

## Quick start

```bash
cd shipproof
npm install
npm run dev
```

Open http://localhost:3000 and run an audit against any app you own. No paid
APIs or accounts are required.

Production build:

```bash
npm run build && npm start
```

## What the scan actually does

Every audit runs a real, server-side scan pipeline (`src/lib/scan/`). Each phase
is failure-isolated, so one analyzer erroring never aborts the audit:

| Phase | What it measures (real evidence) | Rules it can confirm/clear |
|---|---|---|
| **URL guard** | Validates the URL and blocks SSRF (private ranges, metadata IPs) | — |
| **HTTP headers** | HTTPS/HSTS, CSP + security headers, cookie flags, caching | `insecure-transport`, `missing-security-headers`, `insecure-cookies` |
| **HTML parse** | Title/description/canonical, OG cards, viewport, `lang`, image `alt`, form labels, placeholder/demo text | `broken-metadata`, `missing-social-cards`, `no-viewport-meta`, `missing-html-lang`, `images-missing-alt`, `missing-form-labels`, `placeholder-logic`, `demo-data-in-production` |
| **Asset scan** | Inline + bundled JS scanned for secret patterns and direct AI-provider calls; total JS weight; asset caching | `hardcoded-api-keys`, `ai-key-in-client`, `heavy-client-bundle`, `no-caching-strategy` |
| **Discovery** | robots/sitemap/privacy/reset routes; **unauthenticated GET of `/admin` and `/dashboard`** to test route guards | `no-sitemap-robots`, `no-privacy-policy`, `no-password-reset`, `admin-route-unguarded`, `unprotected-dashboard` |
| **Link check** | HEADs up to 25 same-origin links | `dead-routes` |
| **Browser** (Playwright/Chromium) | Renders at 375px: console errors, failed requests, horizontal overflow, tap-target sizes, broken images, non-focusable clickables | `mobile-layout-overflow`, `small-touch-targets`, `broken-images`, `keyboard-navigation-gaps`, `hallucinated-references`, `missing-error-states` |
| **Repo** (GitHub API, if a repo URL is given) | File tree + sampled source: committed secrets, committed `.env`, missing tests, TODO density, empty catches, missing monitoring | `hardcoded-api-keys`, `env-vars-incomplete`, `no-test-coverage`, `placeholder-logic`, `silent-catch-blocks`, `no-monitoring`, `no-rollback-plan` |

The scan streams live progress to the wizard over newline-delimited JSON
(`/api/audit`), so you watch each phase run.

### Confirmed vs. advisory

The engine is **evidence-driven and fully deterministic — there is no
randomness.** A finding is one of:

- **Confirmed** — measured by the scan (e.g. "GET /admin returned 200 with an
  admin shell and no sign-in prompt"), or proven directly by your answers (e.g.
  a checkout flow selected with no payment provider). Confirmed criticals cap
  the score so a measured critical can never read "launch-ready."
- **Advisory** — something a black-box scan genuinely can't verify without your
  code or credentials (server-side input validation, webhook signature checks,
  rate limiting). These are raised from your risk profile as checklist items,
  clearly labeled, and penalized more gently because they're unverified.

Every issue shows its evidence and source, and the **Evidence tab** lists exactly
what the scan checked and what passed.

## How scoring works

Each of the 16 categories starts at 100 and loses points per issue — a confirmed
critical costs 32, a confirmed warning 13; advisory findings cost half (16 / 7)
because they're unverified. Categories with no relevant rules are marked *not
applicable*. The overall score is a weighted mean (security, auth, payments, and
core flows weigh most), then capped down by the number of confirmed criticals.

Verdict bands: **90–100** Launch-ready · **75–89** Soft launch only ·
**60–74** Needs fixes · **40–59** High-risk · **0–39** Do not launch.

## Configuration

All optional — the app works with none of these set:

| Variable | Purpose |
|---|---|
| `SHIPPROOF_ALLOW_PRIVATE=1` | Permit scanning `localhost`/private hosts (for auditing a local dev server). Off by default for SSRF safety; metadata IPs are always blocked. |
| `GITHUB_TOKEN` | Enables repo analysis for private repos you own and raises the API rate limit to 5,000/hr. Public repos work unauthenticated (60/hr). An invalid token automatically falls back to an unauthenticated request. |
| `SHIPPROOF_CHROMIUM_PATH` | Path to a Chromium/Chrome binary for the browser phase. Auto-detected from common locations and `PLAYWRIGHT_BROWSERS_PATH` otherwise; if none is found, browser checks skip cleanly. |
| `NODE_EXTRA_CA_CERTS` | Point at a CA bundle when running behind a TLS-terminating corporate proxy. `HTTPS_PROXY` is honored automatically. |

To enable the browser phase locally: `npx playwright install chromium` (or set
`SHIPPROOF_CHROMIUM_PATH` to an existing Chrome).

## Project structure

```
src/
  app/                  Landing, dashboard, audits (+wizard/detail),
                        reports, prompts, sales, settings, printable report
  app/api/audit/        Streaming NDJSON scan endpoint (Node runtime)
  components/           App shell, charts, store provider, shared widgets
  components/ui/        shadcn-style primitives (button, card, dialog, toast…)
  lib/scan/             The real scanner:
    url-guard.ts          SSRF-safe URL validation
    fetcher.ts            bounded, proxy/CA-aware HTTP client
    analyzers/            headers, html, secrets, assets, discovery, links
    browser.ts            Playwright/Chromium render checks
    github.ts             GitHub static analysis
    index.ts              orchestrator with progress streaming
  lib/engine.ts         Evidence-driven scoring (confirmed vs advisory)
  lib/rules.ts          The rule catalog (~55 rules, 16 categories)
  lib/                  prompts, sales/agency generators, demo data, storage
  lib/integrations/     Adapters + placeholders for future sources
```

## Demo mode

Six **sample audits** seed on first load (an AI SaaS, a client landing page, a
dashboard with an unguarded admin route, an ecommerce checkout, an AI tool with
an exposed key, a booking app). They carry representative scan evidence so every
screen renders exactly like a real audit — the "Sample scan" badge marks them.
Audits you run yourself do a real live scan. *Reset demo data* (Settings) clears
the browser store and re-seeds the samples. Persistence is `localStorage` (key
`shipproof.v1`) — **don't paste real secrets in demo mode.**

## Adding the remaining integrations

`src/lib/integrations/` documents each seam. GitHub and Playwright are **already
implemented** (thin adapters over `src/lib/scan`). Still to add:

| Integration | Status | Notes |
|---|---|---|
| GitHub API | **Implemented** | `src/lib/scan/github.ts` |
| Playwright | **Implemented** | `src/lib/scan/browser.ts` |
| Passive security (headers, secrets, guards) | **Implemented** | across `src/lib/scan` |
| Lighthouse | Partial → planned | header/HTML heuristics ship today; wire real Lighthouse/PSI for exact perf/a11y scores |
| Semgrep / Snyk / ZAP-passive | Planned | deeper static + dependency + passive-DAST sources |
| Stripe | Placeholder | sell audits/subscriptions (`integrations/stripe.ts`) |
| PDF export | Placeholder | the report is print-ready HTML today (Print → Save as PDF) |
| Email delivery | Placeholder | send client reports (`integrations/email.ts`) |
| Supabase | Placeholder | swap the `StorageAdapter`; schema sketch in `integrations/supabase.ts` |

### Adding Supabase

All persistence flows through `StorageAdapter` (`src/lib/storage.ts`) and one
provider (`src/components/store-provider.tsx`). Implement the adapter with
`@supabase/supabase-js` against the three-table schema sketched in
`integrations/supabase.ts` and swap one import — every domain object is already
plain JSON.

## Deploying

ShipProof needs a **Node.js server** (the scan route uses DNS, streaming, and a
headless browser — it can't be a static export or run on the edge).

- **Vercel / Node host:** deploy the `shipproof/` directory as a standard
  Next.js app. For the browser phase, use a runtime with Chromium available (or
  a serverless Chromium build) and point `SHIPPROOF_CHROMIUM_PATH` at it;
  without it, browser checks skip and the rest of the scan still runs.
- **If you host ShipProof as a shared service**, keep `SHIPPROOF_ALLOW_PRIVATE`
  unset so users can't point it at your internal network, and add
  authentication + rate limiting in front of `/api/audit`.

## Roadmap

1. Real Lighthouse/PSI numbers folded into the performance/SEO/a11y categories.
2. Scripted flow walkthroughs (submit invalid forms, block APIs) via Playwright.
3. Semgrep/Snyk/ZAP-passive for deeper, still-defensive security signal.
4. Accounts + Supabase: multi-device history, team workspaces, client portals.
5. Re-audit diffing: score deltas and "fixed since last audit" per app.
6. One-click PDF + email delivery; Stripe-powered audit sales.

## Privacy & safety

- Only audit apps you own or have permission to test.
- ShipProof scans passively and refuses private/internal hosts by default.
- Don't paste secrets in demo mode.
- ShipProof is not a guarantee of security.
- Reports are educational and defensive.
- Use a professional security review for sensitive production systems.
