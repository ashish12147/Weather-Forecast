"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Gauge,
  OctagonAlert,
  Package,
  PlusCircle,
  Tags,
  Wrench,
} from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ScoreRing } from "@/components/score-ring";
import { SeverityBadge } from "@/components/severity-badge";
import { StatCard } from "@/components/stat-card";
import { useStore } from "@/components/store-provider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AGENTS, CATEGORY_LABEL, verdictForScore } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import type { CategoryId } from "@/lib/types";

export default function DashboardPage() {
  const { ready, audits, promptPacks } = useStore();

  if (!ready) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const allIssues = audits.flatMap((a) => a.result.issues);
  const criticalCount = allIssues.filter((i) => i.severity === "critical").length;
  const launchReady = audits.filter((a) => a.result.overallScore >= 90).length;
  const needsFixes = audits.filter((a) => a.result.overallScore < 75).length;
  const avgScore =
    audits.length > 0
      ? Math.round(
          audits.reduce((sum, a) => sum + a.result.overallScore, 0) / audits.length
        )
      : 0;

  const categoryCounts = new Map<CategoryId, number>();
  for (const issue of allIssues) {
    categoryCounts.set(issue.category, (categoryCounts.get(issue.category) ?? 0) + 1);
  }
  const topCategory = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  const recent = [...audits]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-secondary-fg">
            Launch readiness across everything you&apos;ve audited.
          </p>
        </div>
        <Link href="/audits/new" className={buttonVariants({})}>
          <PlusCircle aria-hidden />
          New Audit
        </Link>
      </div>

      {audits.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No audits yet"
          description="Run your first launch-readiness audit to see scores, issues, and fix prompts here. Or re-seed the demo audits from Settings."
          action={
            <Link href="/audits/new" className={buttonVariants({})}>
              Start your first audit
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total audits"
              value={audits.length}
              icon={ClipboardList}
              support={`${audits.filter((a) => a.isDemo).length} demo · ${
                audits.filter((a) => !a.isDemo).length
              } yours`}
            />
            <StatCard
              label="Launch-ready apps"
              value={launchReady}
              icon={CheckCircle2}
              tone="good"
              support="Score 90 or above"
            />
            <StatCard
              label="Apps needing fixes"
              value={needsFixes}
              icon={Wrench}
              tone={needsFixes > 0 ? "warning" : undefined}
              support="Score below 75"
            />
            <StatCard
              label="Critical issues found"
              value={criticalCount}
              icon={OctagonAlert}
              tone={criticalCount > 0 ? "critical" : "good"}
              support="Across all audits"
            />
            <StatCard
              label="Average launch score"
              value={avgScore}
              icon={Gauge}
              tone="accent"
              support={verdictForScore(avgScore).label}
            />
            <StatCard
              label="Most common issue type"
              value={topCategory ? CATEGORY_LABEL[topCategory[0]] : "None"}
              icon={Tags}
              support={
                topCategory
                  ? `${topCategory[1]} issue${topCategory[1] === 1 ? "" : "s"} found`
                  : "No issues found yet"
              }
            />
          </div>

          <div className="grid gap-6 *:min-w-0 lg:grid-cols-3">
            {/* Recent audits */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Recent audits</CardTitle>
                  <CardDescription>Your latest launch-readiness checks</CardDescription>
                </div>
                <Link
                  href="/audits"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  View all
                  <ArrowRight aria-hidden />
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {recent.map((audit) => {
                  const criticals = audit.result.issues.filter(
                    (i) => i.severity === "critical"
                  ).length;
                  return (
                    <Link
                      key={audit.id}
                      href={`/audits/${audit.id}`}
                      className="flex items-center gap-4 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong"
                    >
                      <ScoreRing
                        score={audit.result.overallScore}
                        size={52}
                        showVerdict={false}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="min-w-0 truncate font-medium">
                            {audit.input.appName}
                          </p>
                          {audit.isDemo && <Badge variant="secondary">Demo</Badge>}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-fg">
                          {formatDate(audit.createdAt)} ·{" "}
                          {verdictForScore(audit.result.overallScore).label} ·{" "}
                          {criticals} critical
                        </p>
                      </div>
                      <SeverityBadge
                        severity={
                          criticals > 0
                            ? "critical"
                            : audit.result.issues.length > 0
                              ? "warning"
                              : "pass"
                        }
                      />
                    </Link>
                  );
                })}
              </CardContent>
            </Card>

            {/* Saved prompt packs */}
            <Card>
              <CardHeader>
                <CardTitle>Saved fix prompt packs</CardTitle>
                <CardDescription>
                  Prompt packs generated from your audits
                </CardDescription>
              </CardHeader>
              <CardContent>
                {promptPacks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border-strong p-4 text-center">
                    <Package className="mx-auto size-5 text-muted-fg" aria-hidden />
                    <p className="mt-2 text-sm text-secondary-fg">
                      No packs saved yet. Open an audit and save its fix prompts
                      as a pack.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {promptPacks.slice(0, 5).map((pack) => (
                      <li key={pack.id}>
                        <Link
                          href="/prompts"
                          className="block rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong"
                        >
                          <p className="truncate text-sm font-medium">{pack.name}</p>
                          <p className="mt-0.5 text-xs text-muted-fg">
                            {pack.prompts.length} prompts ·{" "}
                            {AGENTS.find((a) => a.id === pack.agent)?.label} ·{" "}
                            {formatDate(pack.createdAt)}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
