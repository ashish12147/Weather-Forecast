"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { useStore } from "@/components/store-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  APP_TYPES,
  BUILT_WITH,
  CATEGORIES,
  DIFFICULTY_LABEL,
  LAUNCH_STAGES,
  verdictForScore,
} from "@/lib/constants";
import { buildFixPrompt } from "@/lib/prompts";
import { formatDate } from "@/lib/utils";
import type { Audit, CategoryId, Issue } from "@/lib/types";

/**
 * The client report: print-optimized HTML rendered on a white sheet.
 * "Save as PDF" from the print dialog produces the deliverable; a direct
 * PDF pipeline can plug in later (src/lib/integrations/pdf.ts).
 */

const SCORE_HEX = (score: number) =>
  score >= 90 ? "#0b7d0b" : score >= 75 ? "#946a00" : score >= 60 ? "#b4531f" : "#b32222";

const SEV_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  critical: { label: "Critical", color: "#b32222", bg: "#fdeaea" },
  warning: { label: "Warning", color: "#946a00", bg: "#fdf3d8" },
  pass: { label: "Pass", color: "#0b7d0b", bg: "#e8f6e8" },
};

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const { ready, audits } = useStore();

  if (!ready) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[70vh]" />
      </div>
    );
  }

  const audit = audits.find((a) => a.id === params.id);
  if (!audit) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <EmptyState
          icon={FileText}
          title="Report not found"
          description="This audit doesn't exist in this browser's data."
          action={
            <Link href="/audits" className={buttonVariants({})}>
              Back to audits
            </Link>
          }
        />
      </div>
    );
  }

  return <ClientReport audit={audit} />;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-8 border-b-2 border-slate-200 pb-1 text-lg font-semibold text-slate-900">
      {children}
    </h2>
  );
}

function SevChip({ severity }: { severity: string }) {
  const s = SEV_STYLE[severity];
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ color: s.color, background: s.bg }}
    >
      {s.label}
    </span>
  );
}

function ConfTag({ issue }: { issue: Issue }) {
  const confirmed = issue.confidence === "confirmed";
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
      style={
        confirmed
          ? { color: "#0b7d0b", background: "#e8f6e8" }
          : { color: "#475569", background: "#eef1f5" }
      }
      title={confirmed ? "Confirmed by scan" : "Advisory — verify against the code"}
    >
      {confirmed ? "Confirmed" : "Advisory"}
    </span>
  );
}

function ClientReport({ audit }: { audit: Audit }) {
  const { input, result, agency } = audit;
  const verdict = verdictForScore(result.overallScore);
  const visible = result.issues.filter((i) => i.clientVisible);
  const criticals = visible.filter((i) => i.severity === "critical");
  const securityIssues = visible.filter(
    (i) => i.category === "security" || i.category === "auth" || i.category === "privacy"
  );
  const uxMobileIssues = visible.filter(
    (i) => i.category === "ux" || i.category === "mobile"
  );
  const basicsIssues = visible.filter((i) =>
    (["seo", "performance", "accessibility"] as CategoryId[]).includes(i.category)
  );
  const brokenJourneys = result.journeys.filter((j) => j.severity !== "pass");

  const nextSteps = [
    ...criticals.map((i) => `Fix (critical): ${i.title}`),
    ...visible
      .filter((i) => i.severity === "warning" && i.difficulty === "quick")
      .slice(0, 4)
      .map((i) => `Quick win: ${i.title}`),
    "Re-run the audit after fixes and compare scores",
    "Smoke-test every core flow on a real phone before launch",
  ];

  return (
    <div className="min-h-screen bg-background py-8 print:bg-white print:py-0">
      {/* Screen-only toolbar */}
      <div className="no-print mx-auto mb-6 flex max-w-4xl items-center justify-between px-4">
        <Link
          href={`/audits/${audit.id}`}
          className={buttonVariants({ variant: "secondary" })}
        >
          <ArrowLeft aria-hidden />
          Back to audit
        </Link>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden />
          Print / Save as PDF
        </Button>
      </div>

      {/* The sheet */}
      <div className="print-page mx-auto max-w-4xl bg-white px-8 py-10 text-[13px] leading-relaxed text-slate-700 shadow-2xl sm:px-12 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        {/* Cover header */}
        <header className="border-b-4 border-slate-900 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                {agency.agencyName || "ShipProof"} · Launch-Readiness Audit
              </p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">
                {input.appName}
              </h1>
              <p className="mt-1 text-sm text-slate-500">{input.appUrl}</p>
            </div>
            <div className="text-right text-xs text-slate-500">
              {agency.clientName && <p>Prepared for: {agency.clientName}</p>}
              {agency.reviewerName && <p>Reviewer: {agency.reviewerName}</p>}
              <p>Date: {formatDate(audit.createdAt)}</p>
            </div>
          </div>
        </header>

        {/* Score banner */}
        <div className="mt-6 flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-slate-50 p-6">
          <div>
            <p
              className="text-5xl font-bold leading-none"
              style={{ color: SCORE_HEX(result.overallScore) }}
            >
              {result.overallScore}
              <span className="text-xl font-medium text-slate-400">/100</span>
            </p>
            <p
              className="mt-1 text-sm font-semibold"
              style={{ color: SCORE_HEX(result.overallScore) }}
            >
              {verdict.label}
            </p>
          </div>
          <div className="min-w-[220px] flex-1">
            <p className="font-medium text-slate-900">Launch recommendation</p>
            <p className="mt-1">{result.launchDecision}</p>
          </div>
        </div>

        {/* Scan coverage */}
        <p className="mt-3 text-xs text-slate-500">
          {result.scan.ran && result.scan.reachable
            ? `Based on a live scan of ${result.scan.finalUrl ?? input.appUrl}${result.scan.browserUsed ? " (including a real-browser render)" : ""}${result.scan.repoScanned ? " and static analysis of the repository" : ""}: ${result.scan.confirmedCount} issue(s) were confirmed by measurement and ${result.scan.advisoryCount} are advisory checks to verify against the code. Findings marked “advisory” could not be verified by an external scan.`
            : "The live application could not be reached, so the findings below are advisory checks based on the information provided and should be verified against the running app."}
        </p>

        {/* App summary */}
        <SectionTitle>App summary</SectionTitle>
        <table className="mt-3 w-full text-left">
          <tbody>
            {(
              [
                ["App type", APP_TYPES.find((t) => t.value === input.appType)?.label],
                ["Built with", BUILT_WITH.find((b) => b.value === input.builtWith)?.label],
                ["Launch stage", LAUNCH_STAGES.find((s) => s.value === input.launchStage)?.label],
                ["Framework", input.stack.framework || "Not specified"],
                ["Database", input.stack.database || "Not specified"],
                ["Hosting", input.stack.hostingProvider || "Not specified"],
                ["Flows audited", result.journeys.map((j) => j.title).join(", ") || "None"],
              ] as const
            ).map(([label, value]) => (
              <tr key={label} className="border-b border-slate-100">
                <th className="w-40 py-1.5 pr-4 align-top text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </th>
                <td className="py-1.5">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3">{result.summary}</p>

        {/* Risk breakdown */}
        <SectionTitle>Risk breakdown by category</SectionTitle>
        <table className="mt-3 w-full text-left">
          <thead>
            <tr className="border-b-2 border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-4">Category</th>
              <th className="w-16 py-2 pr-4">Score</th>
              <th className="w-20 py-2 pr-4">Status</th>
              <th className="py-2">Notes</th>
            </tr>
          </thead>
          <tbody>
            {result.categories
              .filter((c) => c.applicable)
              .map((cat) => (
                <tr key={cat.category} className="border-b border-slate-100 align-top">
                  <td className="py-1.5 pr-4 font-medium text-slate-900">
                    {CATEGORIES.find((c) => c.id === cat.category)?.label}
                  </td>
                  <td className="py-1.5 pr-4 font-semibold" style={{ color: SCORE_HEX(cat.score) }}>
                    {cat.score}
                  </td>
                  <td className="py-1.5 pr-4">
                    <SevChip severity={cat.severity} />
                  </td>
                  <td className="py-1.5 text-slate-600">{cat.summary}</td>
                </tr>
              ))}
          </tbody>
        </table>

        {/* Critical blockers */}
        <SectionTitle>Critical blockers ({criticals.length})</SectionTitle>
        {criticals.length === 0 ? (
          <p className="mt-3">
            No launch-blocking issues were found among client-visible findings.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {criticals.map((issue, n) => (
              <div key={issue.id} className="rounded-lg border border-red-200 bg-red-50/50 p-4">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <span>
                    {n + 1}. {issue.title}
                  </span>
                  <ConfTag issue={issue} />
                </p>
                {issue.evidence && (
                  <p className="mt-1 text-xs italic text-slate-500">{issue.evidence}</p>
                )}
                <p className="mt-1.5">
                  <span className="font-medium">Why it matters: </span>
                  {issue.whyItMatters}
                </p>
                <p className="mt-1.5">
                  <span className="font-medium">Recommended fix: </span>
                  {issue.recommendedFix}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Estimated effort: {DIFFICULTY_LABEL[issue.difficulty]}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Broken flows */}
        <SectionTitle>Broken flows ({brokenJourneys.length})</SectionTitle>
        {brokenJourneys.length === 0 ? (
          <p className="mt-3">All audited flows passed their checks.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {brokenJourneys.map((j) => (
              <div key={j.flow} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">{j.title}</p>
                  <SevChip severity={j.severity} />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {j.steps.map((s) => s.label).join(" → ")}
                </p>
                <p className="mt-1.5">
                  <span className="font-medium">Risk: </span>
                  {j.risk}
                </p>
                <p className="mt-1">
                  <span className="font-medium">Fix required: </span>
                  {j.fixRequired}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Themed findings */}
        <FindingsSection
          title="Security & data-handling warnings"
          issues={securityIssues}
          emptyText="No security-hygiene or data-handling issues among client-visible findings."
        />
        <FindingsSection
          title="UX & mobile findings"
          issues={uxMobileIssues}
          emptyText="No UX or mobile issues among client-visible findings."
        />
        <FindingsSection
          title="SEO, performance & accessibility notes"
          issues={basicsIssues}
          emptyText="No SEO, performance, or accessibility issues among client-visible findings."
        />

        {/* Fix prompt pack */}
        <SectionTitle>Fix prompt pack ({visible.length} prompts)</SectionTitle>
        <p className="mt-3">
          Each finding below includes a ready-to-paste prompt for an AI coding
          agent (Fable, Codex, Cursor, Claude Code, or similar). Work through
          criticals first, one prompt per session.
        </p>
        <div className="mt-3 space-y-4">
          {visible.map((issue, n) => (
            <div key={issue.id} className="break-inside-avoid rounded-lg border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-slate-900">
                  Prompt {n + 1}: {issue.title}
                </p>
                <SevChip severity={issue.severity} />
              </div>
              <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-600">
                {buildFixPrompt(issue, input, "generic")}
              </pre>
            </div>
          ))}
        </div>

        {/* Next steps */}
        <SectionTitle>Next-step checklist</SectionTitle>
        <ol className="mt-3 list-inside list-decimal space-y-1.5">
          {nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        {agency.notes && (
          <>
            <SectionTitle>Reviewer notes</SectionTitle>
            <p className="mt-3 whitespace-pre-wrap">{agency.notes}</p>
          </>
        )}

        {/* Footer / disclaimer */}
        <footer className="mt-10 border-t-2 border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500">
          <p>
            This report was generated with ShipProof, a defensive
            launch-readiness and QA tool
            {agency.agencyName ? `, operated by ${agency.agencyName}` : ""}. It
            reflects a point-in-time review of the app as described by its
            owner; it is educational guidance, not a security guarantee or a
            substitute for professional security review of sensitive production
            systems. Only apps owned by the requester (or tested with
            permission) are audited, and no active or intrusive scanning is
            performed.
          </p>
        </footer>
      </div>
    </div>
  );
}

function FindingsSection({
  title,
  issues,
  emptyText,
}: {
  title: string;
  issues: Issue[];
  emptyText: string;
}) {
  return (
    <>
      <SectionTitle>
        {title} ({issues.length})
      </SectionTitle>
      {issues.length === 0 ? (
        <p className="mt-3">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {issues.map((issue) => (
            <li key={issue.id} className="flex items-start gap-3">
              <span className="mt-0.5 flex shrink-0 items-center gap-1">
                <SevChip severity={issue.severity} />
              </span>
              <span>
                <span className="font-medium text-slate-900">{issue.title}.</span>{" "}
                <ConfTag issue={issue} /> {issue.recommendedFix}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
