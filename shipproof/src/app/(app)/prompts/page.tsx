"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Package, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/empty-state";
import { useStore } from "@/components/store-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { AGENTS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default function PromptPacksPage() {
  const { ready, promptPacks, deletePromptPack } = useStore();
  const { toast } = useToast();
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  const toDelete = promptPacks.find((p) => p.id === pendingDelete);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Prompt Packs</h1>
        <p className="mt-1 text-sm text-secondary-fg">
          Fix prompt packs you&apos;ve saved from audits — ready to paste into
          your coding agent.
        </p>
      </div>

      {promptPacks.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No prompt packs saved"
          description="Open any audit, go to the Fix Prompts tab, pick your coding agent, and save the pack. It will show up here for reuse."
          action={
            <Link href="/audits" className={buttonVariants({})}>
              Browse audits
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {promptPacks.map((pack) => {
            const isOpen = expanded === pack.id;
            return (
              <Card key={pack.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle>{pack.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {pack.prompts.length} prompt
                      {pack.prompts.length === 1 ? "" : "s"} ·{" "}
                      {AGENTS.find((a) => a.id === pack.agent)?.label} · from{" "}
                      <Link
                        href={`/audits/${pack.auditId}`}
                        className="text-accent-fg hover:underline"
                      >
                        {pack.auditName}
                      </Link>{" "}
                      · {formatDate(pack.createdAt)}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <CopyButton
                      text={pack.prompts.map((p) => p.text).join("\n\n" + "─".repeat(60) + "\n\n")}
                      label="Copy all"
                      toastTitle="Prompt pack copied"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete pack ${pack.name}`}
                      onClick={() => setPendingDelete(pack.id)}
                    >
                      <Trash2 className="text-muted-fg" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-expanded={isOpen}
                      aria-label={isOpen ? "Collapse pack" : "Expand pack"}
                      onClick={() => setExpanded(isOpen ? null : pack.id)}
                    >
                      {isOpen ? <ChevronUp /> : <ChevronDown />}
                    </Button>
                  </div>
                </CardHeader>
                {isOpen && (
                  <CardContent className="space-y-3">
                    {pack.prompts.map((prompt) => (
                      <div
                        key={prompt.issueId}
                        className="rounded-lg border border-border bg-surface-2 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium">{prompt.title}</p>
                          <CopyButton text={prompt.text} toastTitle="Prompt copied" />
                        </div>
                        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-background p-3 font-mono text-xs leading-relaxed text-secondary-fg">
                          {prompt.text}
                        </pre>
                      </div>
                    ))}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deletePromptPack(pendingDelete);
            toast({ kind: "success", title: "Prompt pack deleted" });
          }
        }}
        title={`Delete “${toDelete?.name ?? "this pack"}”?`}
        description="The saved prompts will be removed. You can regenerate them anytime from the source audit."
        confirmLabel="Delete pack"
        destructive
      />
    </div>
  );
}
