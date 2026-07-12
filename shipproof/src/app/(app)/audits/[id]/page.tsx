"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Globe,
  Mail,
  MonitorSmartphone,
  Package,
  Radar,
  ScrollText,
   ScanSearch,
  Zap,
} from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/empty-state";
import { ScoreRing, scoreColor } from "@/components/score-ring";
import { SeverityBadge } from "@/components/severity-badge";
import { useStore } from "@/components/store-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { buildClientEmail, buildFixProposal } from "@/lib/agency-templates";
import {
  AGENTS,
  APP_TYPES,
  BUILT_WITH,
  CATEGORIES,
  DIFFICULTY_LABEL,
  FLOW_LABEL,
  LAUNCH_STAGES,
  verdictForScore,
} from "@/lib/constants";
import { buildFixPrompt, buildPackText } from "@/lib/prompts";
import { cn, formatDate, uid } from "@/lib/utils";
import type { AgentId, Audit, Issue, IssueSource, Severity } from "@/lib/types";

const SEVERITY_ORDER: Record<string, number> = { critical: 0, warning: 1 };

const SOURCE_LABEL: Record<IssueSource, string> = {
  http: "Response headers",
  html: "Page HTML",
  assets: "Script scan",
  discovery: "Route probe",
  links: "Link check",
  browser: "Browser render",
  repo: "Repo analysis",
  questionnaire: "Your answers",
  advisory: "Checklist",
};

/** Confidence chip — confirmed (measured) vs advisory (verify). */
function ConfidenceBadge({ issue }: { issue: Issue }) {
  if (issue.confidence === "confirmed") {
    return (
      <Badge variant="good" title={`Confirmed via ${SOURCE_LABEL[issue.source]}`}>
        <ScanSearch aria-hidden />
        Confirmed
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" title="Raised from your answers — verify against your code">
      Advisory
    </Badge>
  );
}

export default function AuditDetailPage() {
  const params = useParams<{ id: string }>();
  const { ready, audits } = useStore();

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const audit = audits.find((a) => a.id === params.id);
  if (!audit) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Audit not found"
        description="This audit doesn't exist in this browser's data. It may have been deleted or the demo data was reset."
        action={
          <Link href="/audits" className={buttonVariants({})}>
            Back to audits
          </Link>
        }
      />
    );
  }

  return <AuditDetail audit={audit} />;
}

function AuditDetail({ audit }: { audit: Audit }) {
  const { input, result } = audit;
  const verdict = verdictForScore(result.overallScore);
  const criticals = result.issues.filter((i) => i.severity === "critical");
  const blockerIssues = result.blockers
    .map((id) => result.issues.find((i) => i.id === id))
    .filter((i): i is Issue => !!i);
  const quickWinIssues = result.quickWins
    .map((id) => result.issues.find((i) => i.id === id))
    .filter((i): i is Issue => !!i);
  const difficultyCounts = {
    quick: result.issues.filter((i) => i.difficulty === "quick").length,
    moderate: result.issues.filter((i) => i.difficulty === "moderate").length,
    involved: result.issues.filter((i) => i.difficulty === "involved").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {input.appName}
            </h1>
            {audit.isDemo && <Badge variant="secondary">Demo audit</Badge>}
          </div>
          <p className="mt-1 text-sm text-secondary-fg">
            <a
              href={input.appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-accent-fg"
            >
              {input.appUrl}
            </a>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline">
              {APP_TYPES.find((t) => t.value === input.appType)?.label}
            </Badge>
            <Badge variant="outline">
              Built with {BUILT_WITH.find((b) => b.value === input.builtWith)?.label}
            </Badge>
            <Badge variant="outline">
              {LAUNCH_STAGES.find((s) => s.value === input.launchStage)?.label}
            </Badge>
            <Badge variant="outline">Audited {formatDate(audit.createdAt)}</Badge>
          </div>
        </div>
        <Link href={`/report/${audit.id}`} className={buttonVariants({})}>
          <FileText aria-hidden />
          Client Report
        </Link>
      </div>

      {/* Score overview */}
      <Card>
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center justify-center gap-2 lg:pr-6">
            <ScoreRing score={result.overallScore} size={150} />
          </div>
          <div className="min-w-0 space-y-4">
            <div>
              <h2 className="font-semibold">Launch decision</h2>
              <p className="mt-1 text-sm text-secondary-fg">{result.summary}</p>
              <p
                className="mt-2 text-sm font-medium"
                style={{ color: scoreColor(result.overallScore) }}
              >
                {result.launchDecision}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-surface-2 p-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-fg">
                  Top blockers ({blockerIssues.length})
                </h3>
                {blockerIssues.length === 0 ? (
                  <p className="mt-2 text-sm text-secondary-fg">
                    No launch blockers found.
                  </p>
                ) : (
                  <ol className="mt-2 space-y-1.5 text-sm">
                    {blockerIssues.map((issue, n) => (
                      <li key={issue.id} className="flex gap-2">
                        <span className="font-medium text-[#f07373]">{n + 1}.</span>
                        {issue.title}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div className="rounded-lg border border-border bg-surface-2 p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-fg">
                  <Zap className="size-3.5 text-warn" aria-hidden />
                  Quick wins ({quickWinIssues.length})
                </h3>
                {quickWinIssues.length === 0 ? (
                  <p className="mt-2 text-sm text-secondary-fg">
                    No quick wins pending — nice.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {quickWinIssues.map((issue) => (
                      <li key={issue.id} className="flex gap-2">
                        <span aria-hidden className="text-warn">→</span>
                        {issue.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <p className="text-xs text-muted-fg">
              Estimated fix effort: {difficultyCounts.quick} quick ·{" "}
              {difficultyCounts.moderate} moderate · {difficultyCounts.involved}{" "}
              involved · {criticals.length} of {result.issues.length} issues are
              critical · verdict band: {verdict.label} ({verdict.min}–{verdict.max})
            </p>
          </div>
        </CardContent>
      </Card>

      <ScanStatus audit={audit} />

      {/* Detail tabs */}
      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="issues">
            Issues ({result.issues.length})
          </TabsTrigger>
          <TabsTrigger value="journeys">Journey Map</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="prompts">Fix Prompts</TabsTrigger>
          <TabsTrigger value="agency">Agency</TabsTrigger>
        </TabsList>

        <TabsContent value="categories">
          <CategoriesTab audit={audit} />
        </TabsContent>
        <TabsContent value="issues">
          <IssuesTab audit={audit} />
        </TabsContent>
        <TabsContent value="journeys">
          <JourneysTab audit={audit} />
        </TabsContent>
        <TabsContent value="evidence">
          <EvidenceTab audit={audit} />
        </TabsContent>
        <TabsContent value="prompts">
          <PromptsTab audit={audit} />
        </TabsContent>
        <TabsContent value="agency">
          <AgencyTab audit={audit} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ────────────────────────────── Scan status ───────────────────────────────

function ScanStatus({ audit }: { audit: Audit }) {
  const s = audit.result.scan;
  if (!s.ran) return null;

  if (!s.reachable) {
    return (
      <Card className="border-warn/40">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <Radar className="size-5 shrink-0 text-warn" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Live app could not be reached</p>
            <p className="mt-0.5 text-xs text-secondary-fg">
              {s.error ?? "The scanner couldn't load the URL."} Findings below are
              advisory checks from your answers — verify them against the running app.
            </p>
          </div>
          {audit.isDemo && <Badge variant="secondary">Demo</Badge>}
        </CardContent>
      </Card>
    );
  }

  const chips: { icon: typeof Globe; label: string; on: boolean }[] = [
    { icon: Globe, label: "Page + headers", on: true },
    { icon: MonitorSmartphone, label: "Browser render", on: s.browserUsed },
    { icon: GitBranch, label: "Repo analysis", on: s.repoScanned },
  ];

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
        <div className="flex items-center gap-2">
          <ScanSearch className="size-5 text-good" aria-hidden />
          <span className="text-sm font-medium">
            {audit.isDemo ? "Sample scan" : "Live scan complete"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Badge variant="good">{s.confirmedCount} confirmed</Badge>
          <Badge variant="secondary">{s.advisoryCount} advisory</Badge>
          <Badge variant="outline">{s.clearedCount} passed</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-fg">
          {chips.map(({ icon: Icon, label, on }) => (
            <span
              key={label}
              className={cn("flex items-center gap-1", !on && "opacity-40 line-through")}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
            </span>
          ))}
          {!audit.isDemo && (
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {(s.durationMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────── Categories ───────────────────────────────

function CategoriesTab({ audit }: { audit: Audit }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {audit.result.categories.map((cat) => {
        const meta = CATEGORIES.find((c) => c.id === cat.category)!;
        return (
          <Card key={cat.category} className={cat.applicable ? "" : "opacity-60"}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{meta.label}</h3>
                {cat.applicable ? (
                  <SeverityBadge severity={cat.severity} />
                ) : (
                  <Badge variant="secondary">N/A</Badge>
                )}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Progress
                  value={cat.score}
                  indicatorColor={scoreColor(cat.score)}
                  className="flex-1"
                />
                <span className="w-8 text-right text-sm font-medium">
                  {cat.score}
                </span>
              </div>
              <p className="mt-2 text-xs text-secondary-fg">{cat.summary}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

// ───────────────────────────────── Issues ─────────────────────────────────

function IssuesTab({ audit }: { audit: Audit }) {
  const { setIssueVisibility } = useStore();
  const { toast } = useToast();
  const [sortBy, setSortBy] = React.useState<"severity" | "category" | "difficulty">(
    "severity"
  );
  const [severityFilter, setSeverityFilter] = React.useState<"all" | "critical" | "warning">(
    "all"
  );
  const [confidenceFilter, setConfidenceFilter] = React.useState<
    "all" | "confirmed" | "advisory"
  >("all");
  const [expanded, setExpanded] = React.useState<string | null>(null);

  const issues = [...audit.result.issues]
    .filter((i) => severityFilter === "all" || i.severity === severityFilter)
    .filter((i) => confidenceFilter === "all" || i.confidence === confidenceFilter)
    .sort((a, b) => {
      // Confirmed findings always sort above advisory ones.
      if (a.confidence !== b.confidence) return a.confidence === "confirmed" ? -1 : 1;
      if (sortBy === "severity")
        return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sortBy === "category") return a.category.localeCompare(b.category);
      const order = { quick: 0, moderate: 1, involved: 2 };
      return order[a.difficulty] - order[b.difficulty];
    });

  if (audit.result.issues.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No issues found"
        description="Every applicable check passed. Keep it that way with a smoke test before each deploy."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div>
          <Label htmlFor="issue-sort" className="sr-only">
            Sort issues
          </Label>
          <Select
            id="issue-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-44"
          >
            <option value="severity">Sort by severity</option>
            <option value="category">Sort by category</option>
            <option value="difficulty">Sort by difficulty</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="issue-filter" className="sr-only">
            Filter by severity
          </Label>
          <Select
            id="issue-filter"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as typeof severityFilter)
            }
            className="w-44"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical only</option>
            <option value="warning">Warnings only</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="confidence-filter" className="sr-only">
            Filter by confidence
          </Label>
          <Select
            id="confidence-filter"
            value={confidenceFilter}
            onChange={(e) =>
              setConfidenceFilter(e.target.value as typeof confidenceFilter)
            }
            className="w-44"
          >
            <option value="all">Confirmed &amp; advisory</option>
            <option value="confirmed">Confirmed only</option>
            <option value="advisory">Advisory only</option>
          </Select>
        </div>
      </div>

      <ul className="space-y-3">
        {issues.map((issue) => {
          const isOpen = expanded === issue.id;
          const meta = CATEGORIES.find((c) => c.id === issue.category)!;
          return (
            <li
              key={issue.id}
              className="rounded-xl border border-border bg-surface"
            >
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : issue.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 p-4 text-left cursor-pointer"
              >
                <SeverityBadge severity={issue.severity} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 truncate font-medium">{issue.title}</span>
                    <ConfidenceBadge issue={issue} />
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-fg">
                    {meta.label} · {DIFFICULTY_LABEL[issue.difficulty]}
                    {issue.flow ? ` · ${FLOW_LABEL[issue.flow]} flow` : ""}
                    {issue.aiPattern ? " · AI-code pattern" : ""}
                    {!issue.clientVisible ? " · internal only" : ""}
                  </span>
                </span>
                {isOpen ? (
                  <ChevronUp className="size-4 shrink-0 text-muted-fg" aria-hidden />
                ) : (
                  <ChevronDown className="size-4 shrink-0 text-muted-fg" aria-hidden />
                )}
              </button>
              {isOpen && (
                <div className="space-y-4 border-t border-border p-4">
                  <div
                    className={cn(
                      "rounded-lg border p-3",
                      issue.confidence === "confirmed"
                        ? "border-good/30 bg-good-soft/40"
                        : "border-border bg-surface-2"
                    )}
                  >
                    <h4 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-fg">
                      {issue.confidence === "confirmed"
                        ? `Evidence · ${SOURCE_LABEL[issue.source]}`
                        : "Advisory · from your answers"}
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                      {issue.evidence}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-muted-fg">
                      Why it matters
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-secondary-fg">
                      {issue.whyItMatters}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-muted-fg">
                      Recommended fix
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-secondary-fg">
                      {issue.recommendedFix}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-muted-fg">
                      Files likely involved
                    </h4>
                    <p className="mt-1 font-mono text-xs text-secondary-fg">
                      {issue.prompt.filesLikely.join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                    <CopyButton
                      text={buildFixPrompt(issue, audit.input, "generic")}
                      label="Copy fix prompt"
                      toastTitle="Fix prompt copied"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIssueVisibility(audit.id, issue.id, !issue.clientVisible);
                        toast({
                          kind: "info",
                          title: issue.clientVisible
                            ? "Marked internal-only"
                            : "Marked client-visible",
                          description: issue.clientVisible
                            ? "This issue is now hidden from the client report."
                            : "This issue now appears in the client report.",
                        });
                      }}
                    >
                      {issue.clientVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      {issue.clientVisible ? "Hide from client" : "Show to client"}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ──────────────────────────────── Journeys ────────────────────────────────

const STEP_DOT: Record<Severity, string> = {
  pass: "var(--color-good)",
  warning: "var(--color-warn)",
  critical: "var(--color-critical)",
};

function JourneysTab({ audit }: { audit: Audit }) {
  if (audit.result.journeys.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No flows selected"
        description="This audit didn't select any user flows, so there's nothing to map."
      />
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {audit.result.journeys.map((journey) => (
        <Card key={journey.flow}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>{journey.title}</CardTitle>
            <SeverityBadge severity={journey.severity} />
          </CardHeader>
          <CardContent>
            <ol className="space-y-0">
              {journey.steps.map((step, idx) => (
                <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
                  {idx < journey.steps.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute left-[5px] top-4 h-full w-px bg-border"
                    />
                  )}
                  <span
                    aria-hidden
                    className="relative mt-1.5 size-[11px] shrink-0 rounded-full ring-2 ring-surface"
                    style={{ background: STEP_DOT[step.status] }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-fg">
                      {step.label}
                      {step.status !== "pass" && (
                        <span
                          className="ml-2 normal-case tracking-normal"
                          style={{ color: STEP_DOT[step.status] }}
                        >
                          {step.status === "critical" ? "at risk — critical" : "at risk"}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-secondary-fg">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <p>
                <span className="font-medium">Risk: </span>
                <span className="text-secondary-fg">{journey.risk}</span>
              </p>
              <p>
                <span className="font-medium">Fix required: </span>
                <span className="text-secondary-fg">{journey.fixRequired}</span>
              </p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ──────────────────────────────── Evidence ────────────────────────────────

function EvidenceTab({ audit }: { audit: Audit }) {
  const s = audit.result.scan;
  if (!s.ran) {
    return (
      <EmptyState
        icon={ScanSearch}
        title="No scan evidence"
        description="This audit was produced without a live scan."
      />
    );
  }
  const problems = s.log.filter((l) => !l.ok && !l.id.startsWith("note:"));
  const passed = s.log.filter((l) => l.ok && !l.id.startsWith("note:"));
  const context = s.log.filter((l) => l.id.startsWith("note:"));

  const Row = ({ item }: { item: (typeof s.log)[number] }) => (
    <li className="flex items-start gap-3 rounded-lg border border-border bg-surface-2 p-3">
      {item.ok ? (
        <ScanSearch className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
      ) : (
        <ScanSearch className="mt-0.5 size-4 shrink-0 text-[#f07373]" aria-hidden />
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {item.label}{" "}
          <span className="font-normal text-muted-fg">· {SOURCE_LABEL[item.source]}</span>
        </p>
        <p className="mt-0.5 text-sm text-secondary-fg">{item.detail}</p>
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>What the scan checked</CardTitle>
          <CardDescription>
            {audit.isDemo
              ? "This sample audit uses representative scan evidence."
              : `Scanned ${s.finalUrl ?? audit.input.appUrl} · HTTP ${s.httpStatus ?? "—"} · ${(s.durationMs / 1000).toFixed(1)}s · browser ${s.browserUsed ? "used" : "skipped"} · repo ${s.repoScanned ? "analyzed" : "not analyzed"}.`}
          </CardDescription>
        </CardHeader>
        {(s.notes.length > 0 || context.length > 0) && (
          <CardContent className="space-y-2">
            {context.map((c) => (
              <p key={c.label} className="text-xs text-muted-fg">
                {c.detail}
              </p>
            ))}
            {s.notes.map((n, i) => (
              <p key={i} className="text-xs text-muted-fg">
                • {n}
              </p>
            ))}
          </CardContent>
        )}
      </Card>

      {problems.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">
            Problems found ({problems.length})
          </h3>
          <ul className="space-y-2">
            {problems.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </ul>
        </div>
      )}
      {passed.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Checks passed ({passed.length})</h3>
          <ul className="space-y-2">
            {passed.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────── Prompts ─────────────────────────────────

function PromptsTab({ audit }: { audit: Audit }) {
  const { addPromptPack } = useStore();
  const { toast } = useToast();
  const [agent, setAgent] = React.useState<AgentId>("fable");
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [packName, setPackName] = React.useState(
    `${audit.input.appName} — fix pack`
  );

  const issues = [...audit.result.issues].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
  );

  if (issues.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="Nothing to fix"
        description="No issues were found, so there are no fix prompts to generate."
      />
    );
  }

  const savePack = () => {
    addPromptPack({
      id: uid("pack"),
      name: packName.trim() || `${audit.input.appName} — fix pack`,
      auditId: audit.id,
      auditName: audit.input.appName,
      agent,
      createdAt: new Date().toISOString(),
      prompts: issues.map((issue) => ({
        issueId: issue.id,
        title: issue.title,
        text: buildFixPrompt(issue, audit.input, agent),
      })),
    });
    setSaveOpen(false);
    toast({
      kind: "success",
      title: "Prompt pack saved",
      description: "Find it under Prompt Packs in the sidebar.",
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label="Target coding agent"
          className="flex flex-wrap gap-2"
        >
          {AGENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={agent === a.id}
              onClick={() => setAgent(a.id)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                agent === a.id
                  ? "border-accent bg-accent-soft text-accent-fg"
                  : "border-border bg-surface-2 text-secondary-fg hover:border-border-strong"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <CopyButton
            text={buildPackText(audit, issues, agent)}
            label="Copy all"
            toastTitle="Full prompt pack copied"
          />
          <Button size="sm" onClick={() => setSaveOpen(true)}>
            <Package aria-hidden />
            Save as pack
          </Button>
        </div>
      </div>

      <ul className="space-y-3">
        {issues.map((issue, idx) => {
          const text = buildFixPrompt(issue, audit.input, agent);
          return (
            <li key={issue.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-xs font-medium text-muted-fg">
                    {idx + 1}/{issues.length}
                  </span>
                  <SeverityBadge severity={issue.severity} />
                  <p className="truncate text-sm font-medium">{issue.title}</p>
                </div>
                <CopyButton text={text} toastTitle="Fix prompt copied" />
              </div>
              <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-4 font-mono text-xs leading-relaxed text-secondary-fg">
                {text}
              </pre>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save prompt pack"
        description={`Saves ${issues.length} ${
          AGENTS.find((a) => a.id === agent)?.label
        } prompts for reuse from the Prompt Packs page.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={savePack}>Save pack</Button>
          </>
        }
      >
        <div className="space-y-2">
          <Label htmlFor="pack-name">Pack name</Label>
          <Input
            id="pack-name"
            value={packName}
            onChange={(e) => setPackName(e.target.value)}
          />
        </div>
      </Dialog>
    </div>
  );
}

// ───────────────────────────────── Agency ─────────────────────────────────

function AgencyTab({ audit }: { audit: Audit }) {
  const { updateAgency } = useStore();
  const { toast } = useToast();
  const [form, setForm] = React.useState(audit.agency);
  const [preview, setPreview] = React.useState<null | {
    title: string;
    text: string;
  }>(null);

  const save = () => {
    updateAgency(audit.id, form);
    toast({ kind: "success", title: "Agency details saved" });
  };

  const internalCount = audit.result.issues.filter((i) => !i.clientVisible).length;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Agency mode</CardTitle>
          <CardDescription>
            Brand the client report and generate handoff assets. Saved details
            appear on the printable report.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(
            [
              ["clientName", "Client name", "e.g. Harbor & Oak Studio"],
              ["agencyName", "Agency name", "e.g. Northlane Digital"],
              ["reviewerName", "Reviewer name", "e.g. Priya Raman"],
            ] as const
          ).map(([key, label, placeholder]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={`agency-${key}`}>{label}</Label>
              <Input
                id={`agency-${key}`}
                placeholder={placeholder}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </div>
          ))}
          <div className="space-y-2">
            <Label htmlFor="agency-notes">Reviewer notes</Label>
            <Textarea
              id="agency-notes"
              placeholder="Internal context for this audit…"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <Button onClick={save}>Save agency details</Button>
          <p className="text-xs text-muted-fg">
            {internalCount > 0
              ? `${internalCount} issue${internalCount === 1 ? "" : "s"} marked internal-only will be excluded from the client report and generated assets.`
              : "Tip: mark sensitive issues as internal-only from the Issues tab to keep them out of client-facing output."}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Client assets</CardTitle>
          <CardDescription>
            Generated from this audit&apos;s client-visible findings and your
            agency details. Save details first so names are filled in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="secondary"
            className="w-full justify-start"
            onClick={() =>
              setPreview({
                title: "Client email",
                text: buildClientEmail({ ...audit, agency: form }),
              })
            }
          >
            <Mail aria-hidden />
            Generate client email
          </Button>
          <Button
            variant="secondary"
            className="w-full justify-start"
            onClick={() =>
              setPreview({
                title: "Fix proposal",
                text: buildFixProposal({ ...audit, agency: form }),
              })
            }
          >
            <ScrollText aria-hidden />
            Generate fix proposal
          </Button>
          <Link
            href={`/report/${audit.id}`}
            className={`${buttonVariants({ variant: "secondary" })} w-full justify-start`}
          >
            <FileText aria-hidden />
            Open branded client report
            <ArrowRight className="ml-auto" aria-hidden />
          </Link>
        </CardContent>
      </Card>

      <Dialog
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.title ?? ""}
        description="Review, copy, and paste into your email client or proposal doc."
        className="max-w-2xl"
        footer={
          preview ? (
            <CopyButton
              text={preview.text}
              label={`Copy ${preview.title.toLowerCase()}`}
              variant="default"
              size="default"
              toastTitle={`${preview.title} copied`}
            />
          ) : undefined
        }
      >
        <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-lg bg-background p-4 font-mono text-xs leading-relaxed text-secondary-fg">
          {preview?.text}
        </pre>
      </Dialog>
    </div>
  );
}
