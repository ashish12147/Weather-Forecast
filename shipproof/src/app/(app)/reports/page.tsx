"use client";

import Link from "next/link";
import { BarChart3, OctagonAlert, TriangleAlert } from "lucide-react";
import {
  DifficultyBarChart,
  HorizontalCountChart,
  ScoreTrendChart,
  SeverityBarChart,
} from "@/components/charts";
import { EmptyState } from "@/components/empty-state";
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
import { CATEGORIES, DIFFICULTY_LABEL, verdictForScore } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import type { Difficulty } from "@/lib/types";

export default function ReportsPage() {
  const { ready, audits } = useStore();

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      </div>
    );
  }

  if (audits.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No data to chart yet"
        description="Run an audit (or re-seed the demo data from Settings) and this page will show severity, category, and trend breakdowns."
        action={
          <Link href="/audits/new" className={buttonVariants({})}>
            Start an audit
          </Link>
        }
      />
    );
  }

  const allIssues = audits.flatMap((a) => a.result.issues);
  const criticals = allIssues.filter((i) => i.severity === "critical").length;
  const warnings = allIssues.length - criticals;

  const severityData = [
    { name: "Critical", count: criticals, severity: "critical" as const },
    { name: "Warning", count: warnings, severity: "warning" as const },
    {
      name: "Passing categories",
      count: audits
        .flatMap((a) => a.result.categories)
        .filter((c) => c.applicable && c.severity === "pass").length,
      severity: "pass" as const,
    },
  ];

  const categoryData = CATEGORIES.map((cat) => ({
    name: cat.short,
    count: allIssues.filter((i) => i.category === cat.id).length,
  }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  const trendData = [...audits]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((a) => ({
      name: a.input.appName.length > 14 ? `${a.input.appName.slice(0, 13)}…` : a.input.appName,
      score: a.result.overallScore,
    }));

  const mistakeCounts = new Map<string, number>();
  for (const issue of allIssues) {
    if (!issue.aiPattern) continue;
    mistakeCounts.set(issue.title, (mistakeCounts.get(issue.title) ?? 0) + 1);
  }
  const mistakeData = [...mistakeCounts.entries()]
    .map(([name, count]) => ({
      name: name.length > 30 ? `${name.slice(0, 29)}…` : name,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const difficultyData = (["quick", "moderate", "involved"] as Difficulty[]).map(
    (d) => ({
      name: DIFFICULTY_LABEL[d],
      count: allIssues.filter((i) => i.difficulty === d).length,
    })
  );

  const clientAudits = audits.filter((a) => a.agency.clientName);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Reports &amp; Charts
        </h1>
        <p className="mt-1 text-sm text-secondary-fg">
          Aggregate view across {audits.length} audit
          {audits.length === 1 ? "" : "s"} and {allIssues.length} issues.
        </p>
      </div>

      <div className="grid gap-6 *:min-w-0 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <OctagonAlert className="size-4 text-critical" aria-hidden />
              Issues by severity
            </CardTitle>
            <CardDescription>
              Critical issues block launch; warnings become support tickets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeverityBarChart data={severityData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Launch score trend</CardTitle>
            <CardDescription>
              Scores across audits, oldest to newest.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreTrendChart data={trendData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Issues by category</CardTitle>
            <CardDescription>
              Where launch readiness breaks down most often.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalCountChart data={categoryData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TriangleAlert className="size-4 text-warn" aria-hidden />
              Most common AI-code mistakes
            </CardTitle>
            <CardDescription>
              The generated-code patterns showing up across your audits.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {mistakeData.length > 0 ? (
              <HorizontalCountChart data={mistakeData} />
            ) : (
              <p className="py-10 text-center text-sm text-secondary-fg">
                No AI-code risk patterns detected across your audits.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fix difficulty breakdown</CardTitle>
            <CardDescription>
              Quick wins first — most findings are hours, not weeks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DifficultyBarChart data={difficultyData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client audit history</CardTitle>
            <CardDescription>
              Audits attached to a client (agency mode).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {clientAudits.length === 0 ? (
              <p className="py-10 text-center text-sm text-secondary-fg">
                No client audits yet. Add a client name on an audit&apos;s
                Agency tab to track it here.
              </p>
            ) : (
              <ul className="space-y-2">
                {clientAudits.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/audits/${a.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {a.agency.clientName}
                        </p>
                        <p className="truncate text-xs text-muted-fg">
                          {a.input.appName} · {formatDate(a.createdAt)}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        {a.result.overallScore} ·{" "}
                        {verdictForScore(a.result.overallScore).label}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
