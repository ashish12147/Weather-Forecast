/**
 * Sales Mode: ready-to-send offer copy for selling launch-readiness audits.
 * Templates are personalized from simple inputs and kept honest — no fake
 * scarcity, no fear-mongering beyond what the audits actually find.
 */

export interface SalesInputs {
  yourName: string;
  businessName: string;
  price: string;
  turnaround: string;
  niche: string;
}

export interface SalesTemplate {
  id: string;
  label: string;
  channel: string;
  description: string;
  build: (s: SalesInputs) => string;
}

const sig = (s: SalesInputs) =>
  s.businessName ? `${s.yourName} · ${s.businessName}` : s.yourName;

export const SALES_TEMPLATES: SalesTemplate[] = [
  {
    id: "cold-dm",
    label: "Cold DM to vibe coders",
    channel: "X / Discord DM",
    description: "Short, casual, peer-to-peer. For builders shipping AI-made apps in public.",
    build: (s) => `Hey — saw what you're building, looks great. Quick question: has anyone actually tried to break it before you launch?

I run launch-readiness audits for AI-built apps. I check the stuff AI tools consistently miss — fake success states, unguarded routes, missing error handling, mobile nav bugs, exposed keys — and send back a launch score plus copy-paste fix prompts for ${s.niche || "your coding agent"}.

${s.price ? `It's ${s.price}, ` : ""}turnaround ${s.turnaround || "48 hours"}. You launch knowing what's actually solid.

Want me to run one on your app?

— ${s.yourName}`,
  },
  {
    id: "cold-email",
    label: "Cold email to AI agencies",
    channel: "Email",
    description: "For agencies shipping client apps with AI tools. Positions you as their QA layer.",
    build: (s) => `Subject: The audit layer for your AI-built client projects

Hi there,

Agencies building with AI tools ship fast — and the #1 thing that erodes client trust after handoff is the bug the client finds first: the contact form that fakes success, the admin route anyone can open, the mobile menu that won't close.

I run pre-handoff launch audits for AI-built apps. Each audit covers 16 readiness categories (auth guards, payment integrity, error handling, security hygiene, mobile UX, and more) and delivers:

• A launch score with a clear ship / don't-ship recommendation
• A prioritized issue report your team can act on same-day
• Copy-paste fix prompts formatted for the AI tools your devs already use
• A white-labeled client report you can put your agency's name on

${s.price ? `Audits are ${s.price} with a ` : "Turnaround is "}${s.turnaround || "48-hour"} turnaround. The first one is the proof: send me your next pre-handoff build and I'll show you what it catches.

Best,
${sig(s)}`,
  },
  {
    id: "linkedin-post",
    label: "LinkedIn post",
    channel: "LinkedIn",
    description: "Authority-building post that explains the problem and soft-pitches the service.",
    build: (s) => `AI coding tools have created a new failure mode: apps that look finished but aren't.

I've audited AI-built apps that had:
→ "Success!" messages on forms that never called a backend
→ Admin panels protected only by a hidden link
→ API keys sitting in client-side code
→ Checkout flows with no failure path at all

None of these show up in a demo. All of them show up in week one with real users.

That's why I offer launch-readiness audits for AI-built apps${s.niche ? ` — especially for ${s.niche}` : ""}. 16 categories, a launch score, and fix prompts you can paste straight back into your coding agent.

Built something with AI and planning to launch? Check it before your users do. DM me "AUDIT" and I'll share how it works.

${sig(s)}`,
  },
  {
    id: "product-hunt",
    label: "Product Hunt launch audit offer",
    channel: "PH / community",
    description: "Timed offer for makers in launch week, when readiness anxiety peaks.",
    build: (s) => `🚀 Launching on Product Hunt soon? Don't let launch day find your bugs.

Launch traffic is brutal on unfinished apps: hug-of-death load, hostile clickers, and reviewers who screenshot every broken state.

I run a pre-launch audit built for exactly this moment:
✓ Every core flow tested for fake success states and dead ends
✓ Auth and admin routes checked for missing guards
✓ Mobile UX pass (most PH traffic is mobile)
✓ Security hygiene: exposed keys, unvalidated inputs, open uploads
✓ A launch score + prioritized fixes + AI-agent fix prompts, delivered ${s.turnaround || "within 48 hours"}

${s.price ? `${s.price} flat. ` : ""}You get a clear answer: ready, soft-launch only, or fix these five things first.

Book before your launch week — reply or DM me.

${sig(s)}`,
  },
  {
    id: "freelance-gig",
    label: "Freelance gig description",
    channel: "Upwork / Fiverr",
    description: "Marketplace listing copy with clear deliverables and tiers.",
    build: (s) => `I will audit your AI-built web app for launch readiness

Built your app with Fable, Cursor, Bolt, Lovable, Codex, or Claude Code? AI tools are incredible at making apps look done — and consistently miss the same things: broken flows behind fake success messages, unguarded admin routes, missing error states, exposed API keys, and mobile bugs.

WHAT YOU GET
• Launch-readiness audit across 16 categories (UX, auth, payments, security hygiene, error handling, mobile, SEO, accessibility, deployment and more)
• Overall launch score with a clear launch / hold recommendation
• Prioritized issue report: top blockers, quick wins, and fix difficulty
• Copy-paste fix prompts formatted for your AI coding tool — you (or I) can apply the fixes immediately
• Professional PDF report you can share with your team or client

WHY ME
I specialize in the failure patterns of AI-generated code. Every issue comes with why it matters and exactly how to fix it — no vague "improve your security" filler.

${s.price ? `Starting at ${s.price}. ` : ""}Delivery in ${s.turnaround || "48 hours"}. I only audit apps you own or have written permission to test.

— ${sig(s)}`,
  },
  {
    id: "client-proposal",
    label: "Production-hardening proposal",
    channel: "Client proposal",
    description: "Follow-on proposal to fix what the audit found — turns reports into retainers.",
    build: (s) => `PROPOSAL: Production Hardening Sprint

Prepared by: ${sig(s)}

SITUATION
Your app has been audited with ShipProof. The report identified issues that should be resolved before (or immediately after) launch, ranked by severity and user impact.

PROPOSED ENGAGEMENT
A focused hardening sprint that works through the audit findings in priority order:

Phase 1 — Launch blockers (critical)
Every critical finding closed: auth guards enforced server-side, fake success states replaced with verified flows, secrets moved to environment config and rotated, input validation added to all mutations.

Phase 2 — Stability (warnings)
Error states and loading states across the app, form feedback, database error handling, mobile fixes, and confirmation dialogs on destructive actions.

Phase 3 — Launch polish
SEO metadata and social cards, performance pass on the heaviest pages, accessibility sweep, monitoring and rollback setup.

DELIVERABLES
• All agreed findings fixed and verified against the audit's acceptance criteria
• A re-run audit showing the improved launch score
• A handoff note documenting what changed and how to keep it healthy

INVESTMENT
${s.price ? `${s.price} for the full sprint` : "Priced per the agreed scope"}, ${s.turnaround || "1–2 weeks"} depending on findings accepted into scope.

NEXT STEP
Reply to confirm scope and I'll schedule the sprint.`,
  },
  {
    id: "website-copy",
    label: "“AI App Launch Audit” website copy",
    channel: "Your website",
    description: "A ready-to-paste service page for your own site.",
    build: (s) => `# AI App Launch Audit

## Built with AI? Prove it's ready to launch.

AI coding tools ship apps that look finished. ${s.businessName || "We"} find${s.businessName ? "s" : ""} what they missed — before your users do.

### What the audit covers
Sixteen launch-readiness categories, including the failure patterns specific to AI-generated code:

- **Broken flows** — signup, login, checkout, and booking paths tested end to end
- **Fake success states** — UI that says "done" while the backend did nothing
- **Auth gaps** — dashboards and admin panels reachable without a server-side guard
- **Security hygiene** — exposed keys, unvalidated inputs, unrestricted uploads
- **Error handling** — what your app does when the network or database fails
- **Mobile UX** — navigation, layout, and touch targets on real phone sizes
- **Launch basics** — SEO metadata, performance, accessibility, deployment config

### What you receive
1. **Launch score** — one number, five bands, a clear ship/hold call
2. **Issue report** — every finding with severity, why it matters, and the exact fix
3. **Fix prompt pack** — copy-paste prompts for Fable, Codex, Cursor, or Claude Code
4. **Client-ready PDF** — a polished report you can share or white-label

### How it works
Submit your app → we run the audit → you get the report in ${s.turnaround || "48 hours"} → paste the fix prompts into your AI tool → launch with confidence.

${s.price ? `**${s.price} flat.** ` : ""}We only audit apps you own or have permission to test. Audits are defensive QA — no intrusive scanning, ever.

[Book your audit]`,
  },
];
