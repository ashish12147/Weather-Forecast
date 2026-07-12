"use client";

import * as React from "react";
import Link from "next/link";
import { ClipboardList, PlusCircle, Search, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ScoreRing } from "@/components/score-ring";
import { useStore } from "@/components/store-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  APP_TYPES,
  BUILT_WITH,
  VERDICTS,
  verdictForScore,
} from "@/lib/constants";
import { formatDate } from "@/lib/utils";

type SortKey = "newest" | "oldest" | "score-desc" | "score-asc";

export default function AuditsPage() {
  const { ready, audits, deleteAudit } = useStore();
  const { toast } = useToast();
  const [query, setQuery] = React.useState("");
  const [verdictFilter, setVerdictFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [sort, setSort] = React.useState<SortKey>("newest");
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-12" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const filtered = audits
    .filter((a) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !a.input.appName.toLowerCase().includes(q) &&
        !a.input.appUrl.toLowerCase().includes(q) &&
        !a.agency.clientName.toLowerCase().includes(q)
      )
        return false;
      if (
        verdictFilter !== "all" &&
        verdictForScore(a.result.overallScore).id !== verdictFilter
      )
        return false;
      if (typeFilter !== "all" && a.input.appType !== typeFilter) return false;
      return true;
    })
    .sort((a, b) => {
      switch (sort) {
        case "newest":
          return b.createdAt.localeCompare(a.createdAt);
        case "oldest":
          return a.createdAt.localeCompare(b.createdAt);
        case "score-desc":
          return b.result.overallScore - a.result.overallScore;
        case "score-asc":
          return a.result.overallScore - b.result.overallScore;
      }
    });

  const toDelete = audits.find((a) => a.id === pendingDelete);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Audits</h1>
          <p className="mt-1 text-sm text-secondary-fg">
            Every launch-readiness check you&apos;ve run.
          </p>
        </div>
        <Link href="/audits/new" className={buttonVariants({})}>
          <PlusCircle aria-hidden />
          New Audit
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label htmlFor="audit-search" className="sr-only">
            Search audits
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg"
              aria-hidden
            />
            <Input
              id="audit-search"
              placeholder="Search by app, URL, or client…"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="verdict-filter" className="sr-only">
            Filter by verdict
          </Label>
          <Select
            id="verdict-filter"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value)}
          >
            <option value="all">All verdicts</option>
            {VERDICTS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="type-filter" className="sr-only">
            Filter by app type
          </Label>
          <Select
            id="type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All app types</option>
            {APP_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="sort" className="sr-only">
            Sort audits
          </Label>
          <Select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="score-desc">Highest score</option>
            <option value="score-asc">Lowest score</option>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={audits.length === 0 ? "No audits yet" : "No audits match"}
          description={
            audits.length === 0
              ? "Run your first audit to see it listed here."
              : "Try a different search or clear the filters."
          }
          action={
            audits.length === 0 ? (
              <Link href="/audits/new" className={buttonVariants({})}>
                Start your first audit
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setVerdictFilter("all");
                  setTypeFilter("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((audit) => {
            const criticals = audit.result.issues.filter(
              (i) => i.severity === "critical"
            ).length;
            const warnings = audit.result.issues.length - criticals;
            const verdict = verdictForScore(audit.result.overallScore);
            return (
              <li key={audit.id}>
                <div className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
                  <ScoreRing
                    score={audit.result.overallScore}
                    size={64}
                    showVerdict={false}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/audits/${audit.id}`}
                        className="font-semibold hover:text-accent-fg"
                      >
                        {audit.input.appName}
                      </Link>
                      {audit.isDemo && <Badge variant="secondary">Demo</Badge>}
                      {audit.agency.clientName && (
                        <Badge variant="outline">{audit.agency.clientName}</Badge>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-fg">
                      {audit.input.appUrl} ·{" "}
                      {APP_TYPES.find((t) => t.value === audit.input.appType)?.label} ·
                      built with{" "}
                      {BUILT_WITH.find((b) => b.value === audit.input.builtWith)?.label}{" "}
                      · {formatDate(audit.createdAt)}
                    </p>
                    <p className="mt-1 text-xs">
                      <span className="font-medium">{verdict.label}</span>
                      <span className="text-muted-fg">
                        {" "}
                        · {criticals} critical · {warnings} warning
                        {warnings === 1 ? "" : "s"}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                    <Link
                      href={`/audits/${audit.id}`}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Open
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete audit for ${audit.input.appName}`}
                      onClick={() => setPendingDelete(audit.id)}
                    >
                      <Trash2 className="text-muted-fg" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteAudit(pendingDelete);
            toast({
              kind: "success",
              title: "Audit deleted",
              description: toDelete
                ? `Removed the audit for ${toDelete.input.appName}.`
                : undefined,
            });
          }
        }}
        title={`Delete audit for ${toDelete?.input.appName ?? "this app"}?`}
        description="This permanently removes the audit and any prompt packs saved from it. This cannot be undone."
        confirmLabel="Delete audit"
        destructive
      />
    </div>
  );
}
