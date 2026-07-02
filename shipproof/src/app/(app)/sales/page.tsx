"use client";

import * as React from "react";
import { Megaphone } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SALES_TEMPLATES, type SalesInputs } from "@/lib/sales-templates";

const FIELDS: {
  key: keyof SalesInputs;
  label: string;
  placeholder: string;
}[] = [
  { key: "yourName", label: "Your name", placeholder: "e.g. Alex Rivera" },
  { key: "businessName", label: "Business name (optional)", placeholder: "e.g. Northlane Digital" },
  { key: "price", label: "Price (optional)", placeholder: "e.g. $299" },
  { key: "turnaround", label: "Turnaround", placeholder: "e.g. 48 hours" },
  { key: "niche", label: "Niche / their tool (optional)", placeholder: "e.g. Lovable-built SaaS apps" },
];

export default function SalesModePage() {
  const [inputs, setInputs] = React.useState<SalesInputs>({
    yourName: "",
    businessName: "",
    price: "",
    turnaround: "48 hours",
    niche: "",
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Megaphone className="size-6 text-accent" aria-hidden />
          Sales Mode
        </h1>
        <p className="mt-1 text-sm text-secondary-fg">
          Ready-to-send offers for selling launch-readiness audits. Fill in
          your details and every template personalizes instantly.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your offer details</CardTitle>
          <CardDescription>
            Used across all templates below. Empty optional fields are handled
            gracefully.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FIELDS.map((f) => (
            <div key={f.key} className="space-y-2">
              <Label htmlFor={`sales-${f.key}`}>{f.label}</Label>
              <Input
                id={`sales-${f.key}`}
                placeholder={f.placeholder}
                value={inputs[f.key]}
                onChange={(e) =>
                  setInputs((prev) => ({ ...prev, [f.key]: e.target.value }))
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {SALES_TEMPLATES.map((template) => {
          const text = template.build(inputs);
          return (
            <Card key={template.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle>{template.label}</CardTitle>
                  <CardDescription className="mt-1">
                    {template.description}
                  </CardDescription>
                  <Badge variant="secondary" className="mt-2">
                    {template.channel}
                  </Badge>
                </div>
                <CopyButton
                  text={text}
                  toastTitle={`${template.label} copied`}
                  className="shrink-0"
                />
              </CardHeader>
              <CardContent>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-4 font-mono text-xs leading-relaxed text-secondary-fg">
                  {text}
                </pre>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-fg">
        Keep it honest: only promise what the audit actually delivers, and only
        audit apps your prospect owns or has permission to test.
      </p>
    </div>
  );
}
