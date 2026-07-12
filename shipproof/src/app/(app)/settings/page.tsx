"use client";

import * as React from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/store-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

const SAFETY_POINTS = [
  "Only audit apps you own or have permission to test.",
  "Do not upload secrets in demo mode — data lives in this browser's localStorage.",
  "ShipProof is not a guarantee of security.",
  "Reports are educational and defensive.",
  "Use a professional security review for sensitive production systems.",
  "Do not run active or intrusive scans against third-party systems.",
];

export default function SettingsPage() {
  const { ready, settings, updateSettings, resetDemoData, audits } = useStore();
  const { toast } = useToast();
  const [confirmReset, setConfirmReset] = React.useState(false);

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-56" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-secondary-fg">
          Defaults for agency reports, and demo-data controls.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agency defaults</CardTitle>
          <CardDescription>
            Pre-filled on new audits and used in branded client reports.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="agency-name">Agency name</Label>
            <Input
              id="agency-name"
              placeholder="e.g. Northlane Digital"
              value={settings.agencyName}
              onChange={(e) => updateSettings({ agencyName: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reviewer-name">Reviewer name</Label>
            <Input
              id="reviewer-name"
              placeholder="e.g. Priya Raman"
              value={settings.reviewerName}
              onChange={(e) => updateSettings({ reviewerName: e.target.value })}
            />
          </div>
          <p className="text-xs text-muted-fg">Changes save automatically.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo data</CardTitle>
          <CardDescription>
            You currently have {audits.length} audit
            {audits.length === 1 ? "" : "s"} stored in this browser. Resetting
            clears everything and re-seeds the six demo audits.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirmReset(true)}>
            <RotateCcw aria-hidden />
            Reset demo data
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-accent" aria-hidden />
            Privacy &amp; safety
          </CardTitle>
          <CardDescription>How to use ShipProof responsibly.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-secondary-fg">
            {SAFETY_POINTS.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          toast({
            kind: "success",
            title: "Demo data reset",
            description: "All audits were cleared and the six demo audits re-seeded.",
          });
        }}
        title="Reset all data?"
        description="This deletes every audit and prompt pack in this browser — including your own — and restores the demo audits. This cannot be undone."
        confirmLabel="Reset everything"
        destructive
      />
    </div>
  );
}
