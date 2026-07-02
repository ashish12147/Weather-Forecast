import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gauge,
  ListChecks,
  MonitorSmartphone,
  OctagonAlert,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  TriangleAlert,
  Users,
  Workflow,
} from "lucide-react";
import { Logo } from "@/components/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "ShipProof — Built with AI? Check if it's actually launch-ready.",
};

const PROBLEMS = [
  {
    icon: Sparkles,
    title: "Fake success states",
    text: "The form says “Sent!” — but nothing ever reached a backend. Users fall into a void and you never see an error.",
  },
  {
    icon: ShieldCheck,
    title: "Missing auth guards",
    text: "The dashboard link is hidden when logged out, but the route itself is wide open to anyone with the URL.",
  },
  {
    icon: MonitorSmartphone,
    title: "Broken mobile UX",
    text: "Generated against a desktop preview: menus that never close, layouts that overflow, targets you can't tap.",
  },
  {
    icon: OctagonAlert,
    title: "No error handling",
    text: "Every fetch assumes success. The first network hiccup turns your polished UI into blank sections and eternal spinners.",
  },
  {
    icon: Bot,
    title: "Placeholder logic",
    text: "TODOs, stubbed returns, and demo data ship to production because the app compiled and the demo looked done.",
  },
  {
    icon: TriangleAlert,
    title: "Exposed secrets",
    text: "API keys pasted inline to make the demo work — now sitting in your repo and your client bundle.",
  },
];

const WORKFLOW = [
  {
    step: "1",
    title: "Submit your app",
    text: "Name, URL, app type, the AI tool that built it, and your launch stage.",
  },
  {
    step: "2",
    title: "Run the checklist",
    text: "Select your critical flows and answer a short risk profile — the audit engine does the rest.",
  },
  {
    step: "3",
    title: "Get your launch score",
    text: "One number across 16 readiness categories, with a clear ship / soft-launch / hold call.",
  },
  {
    step: "4",
    title: "Read the issue report",
    text: "Every finding with severity, why it matters, and the exact recommended fix.",
  },
  {
    step: "5",
    title: "Copy the fix prompts",
    text: "Paste ready-made prompts into Fable, Codex, Cursor, or Claude Code and close the gaps.",
  },
];

const AUDIENCES = [
  { icon: Rocket, label: "Solo founders", text: "Launch with confidence, not hope." },
  { icon: Sparkles, label: "Vibe coders", text: "Ship the app, keep the vibes." },
  { icon: Briefcase, label: "AI agencies", text: "QA layer before every client handoff." },
  { icon: Users, label: "Freelancers", text: "Sell audits as a paid service." },
  { icon: Store, label: "Startup teams", text: "A repeatable pre-launch gate." },
];

const OUTPUTS = [
  {
    icon: Gauge,
    title: "Launch score",
    text: "0–100 across 16 categories with five verdict bands, from launch-ready to do-not-launch.",
  },
  {
    icon: Workflow,
    title: "Broken journey map",
    text: "Every critical flow traced from entry to failure state, so you see exactly where users get lost.",
  },
  {
    icon: ClipboardCheck,
    title: "Risk report",
    text: "Prioritized issues with severity, impact explanation, and fix difficulty — no vague advice.",
  },
  {
    icon: ListChecks,
    title: "Fix prompt pack",
    text: "Copy-paste prompts per issue, formatted for the AI coding agent you already use.",
  },
  {
    icon: FileText,
    title: "Client-ready report",
    text: "A polished, printable report you can white-label and send the same day.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2" aria-label="Landing navigation">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Dashboard
            </Link>
            <Link
              href="/audits/new"
              className={buttonVariants({ size: "sm" })}
            >
              Start New Audit
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(109,93,246,0.18),transparent)]"
        />
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-fg">
            <Sparkles className="size-3.5 text-accent" aria-hidden />
            Find what your AI coding tool missed
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            Built with AI? Check if it&apos;s{" "}
            <span className="bg-gradient-to-r from-accent-strong to-accent-fg bg-clip-text text-transparent">
              actually launch-ready.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-secondary-fg sm:text-lg">
            ShipProof audits AI-built apps for broken flows, security risks,
            mobile issues, fake success states, missing error handling, and
            production-readiness gaps — then hands you the fix prompts.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/audits/demo-taskpilot"
              className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
            >
              Run Demo Audit
              <ArrowRight aria-hidden />
            </Link>
            <Link
              href="/audits/new"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "w-full sm:w-auto"
              )}
            >
              Start New Audit
            </Link>
            <Link
              href="/report/demo-taskpilot"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full sm:w-auto"
              )}
            >
              View Sample Report
            </Link>
          </div>
          <p className="mt-6 text-xs text-muted-fg">
            Free demo mode · runs entirely in your browser · no signup required
          </p>
        </div>
      </section>

      {/* Problem */}
      <section className="border-t border-border bg-surface/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">
            AI apps look done before they are ready.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-secondary-fg">
            AI coding tools are extraordinary at making software that{" "}
            <em>looks</em> finished. The gaps hide behind the happy path — and
            your users will find every one of them in week one.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROBLEMS.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-xl border border-border bg-surface p-5"
              >
                <Icon className="size-5 text-accent" aria-hidden />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-fg">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">
            From “it compiles” to “it&apos;s ready” in five steps.
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-5">
            {WORKFLOW.map(({ step, title, text }) => (
              <div
                key={step}
                className="relative rounded-xl border border-border bg-surface p-5"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-fg">
                  {step}
                </span>
                <h3 className="mt-4 text-sm font-semibold">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-secondary-fg">
                  {text}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center">
            <Link
              href="/audits/new"
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "h-auto whitespace-normal py-3 text-center"
              )}
            >
              Get a launch-readiness report before users find the bugs
              <ArrowRight className="shrink-0" aria-hidden />
            </Link>
          </p>
        </div>
      </section>

      {/* Who it's for */}
      <section className="border-t border-border bg-surface/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">
            Built for people who ship with AI.
          </h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {AUDIENCES.map(({ icon: Icon, label, text }) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-surface p-5 text-center"
              >
                <Icon className="mx-auto size-5 text-accent" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold">{label}</h3>
                <p className="mt-1 text-xs text-secondary-fg">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Outputs */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">
            Everything you need to make the launch call.
          </h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {OUTPUTS.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-xl border border-border bg-surface p-5"
              >
                <Icon className="size-5 text-accent" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-secondary-fg">
                  {text}
                </p>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-12 max-w-xl rounded-xl border border-border bg-surface p-6 text-center">
            <CheckCircle2 className="mx-auto size-6 text-good" aria-hidden />
            <p className="mt-3 text-lg font-medium">
              “Get a launch-readiness report and fix prompts before users find
              the bugs.”
            </p>
            <Link href="/audits/new" className={cn(buttonVariants({ size: "lg" }), "mt-5")}>
              Start New Audit
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="border-t border-border bg-surface/40">
        <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
          <ShieldCheck className="mx-auto size-6 text-accent" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">Defensive QA, by design</h2>
          <p className="mt-3 text-sm leading-relaxed text-secondary-fg">
            ShipProof only reviews apps you own or have explicit permission to
            test. It never attacks third-party sites, exploits vulnerabilities,
            or runs intrusive scans. Findings are educational and defensive —
            for sensitive production systems, pair ShipProof with a
            professional security review.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-fg sm:flex-row sm:px-6">
          <Logo />
          <p>Launch-readiness audits for AI-built apps.</p>
          <div className="flex gap-4">
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/audits/new" className="hover:text-foreground">
              New Audit
            </Link>
            <Link href="/sales" className="hover:text-foreground">
              Sales Mode
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
