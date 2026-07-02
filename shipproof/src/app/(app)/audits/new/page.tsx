"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useStore } from "@/components/store-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  APP_TYPES,
  BUILT_WITH,
  ENV_CHECKLIST,
  FLOWS,
  LAUNCH_STAGES,
  RISK_QUESTIONS,
} from "@/lib/constants";
import { runAudit } from "@/lib/engine";
import { uid } from "@/lib/utils";
import type { Audit, AuditInput } from "@/lib/types";

const APP_TYPE_VALUES = APP_TYPES.map((t) => t.value) as [string, ...string[]];
const BUILT_WITH_VALUES = BUILT_WITH.map((b) => b.value) as [string, ...string[]];
const STAGE_VALUES = LAUNCH_STAGES.map((s) => s.value) as [string, ...string[]];

const wizardSchema = z.object({
  appName: z.string().min(2, "Give your app a name (at least 2 characters)."),
  appUrl: z
    .string()
    .min(1, "Enter the app URL — this is what the audit is about.")
    .url("Enter a full URL, including https://"),
  repoUrl: z
    .string()
    .url("Enter a full repository URL, or leave it empty.")
    .or(z.literal("")),
  appType: z.enum(APP_TYPE_VALUES),
  builtWith: z.enum(BUILT_WITH_VALUES),
  launchStage: z.enum(STAGE_VALUES),
  flows: z.array(z.string()).min(1, "Select at least one flow to audit."),
  risk: z.object({
    collectsUserData: z.boolean(),
    processesPayments: z.boolean(),
    usesAuth: z.boolean(),
    hasAdminFeatures: z.boolean(),
    uploadsFiles: z.boolean(),
    usesAiApis: z.boolean(),
    storesCustomerData: z.boolean(),
    sendsEmails: z.boolean(),
    hasPublicForms: z.boolean(),
    isClientFacing: z.boolean(),
  }),
  stack: z.object({
    framework: z.string(),
    database: z.string(),
    authProvider: z.string(),
    paymentProvider: z.string(),
    hostingProvider: z.string(),
    envChecklist: z.array(z.string()),
    knownIssues: z.string(),
  }),
});

type WizardValues = z.infer<typeof wizardSchema>;

const STEPS = [
  { id: 1, title: "App details", description: "What are we auditing?" },
  { id: 2, title: "Important flows", description: "What must not break?" },
  { id: 3, title: "Risk profile", description: "What could go wrong?" },
  { id: 4, title: "Stack & config", description: "What is it built on?" },
];

const STEP_FIELDS: Record<number, (keyof WizardValues)[]> = {
  1: ["appName", "appUrl", "repoUrl", "appType", "builtWith", "launchStage"],
  2: ["flows"],
  3: ["risk"],
  4: ["stack"],
};

export default function NewAuditPage() {
  const router = useRouter();
  const { addAudit, settings } = useStore();
  const { toast } = useToast();
  const [step, setStep] = React.useState(1);
  const [running, setRunning] = React.useState(false);

  const form = useForm<WizardValues>({
    resolver: zodResolver(wizardSchema),
    mode: "onTouched",
    defaultValues: {
      appName: "",
      appUrl: "",
      repoUrl: "",
      appType: "saas",
      builtWith: "fable",
      launchStage: "beta",
      flows: ["homepage"],
      risk: {
        collectsUserData: false,
        processesPayments: false,
        usesAuth: false,
        hasAdminFeatures: false,
        uploadsFiles: false,
        usesAiApis: false,
        storesCustomerData: false,
        sendsEmails: false,
        hasPublicForms: false,
        isClientFacing: false,
      },
      stack: {
        framework: "",
        database: "",
        authProvider: "",
        paymentProvider: "",
        hostingProvider: "",
        envChecklist: [],
        knownIssues: "",
      },
    },
  });

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors },
  } = form;

  const nextStep = async () => {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    if (valid) setStep((s) => Math.min(4, s + 1));
  };

  const onSubmit = handleSubmit((values) => {
    setRunning(true);
    // Small delay so the "running checks" state is visible — the engine
    // itself is synchronous and instant.
    window.setTimeout(() => {
      const input = values as unknown as AuditInput;
      const result = runAudit(input);
      const now = new Date().toISOString();
      const audit: Audit = {
        id: uid("audit"),
        createdAt: now,
        updatedAt: now,
        isDemo: false,
        input,
        agency: {
          clientName: "",
          agencyName: settings.agencyName,
          reviewerName: settings.reviewerName,
          notes: "",
        },
        result,
      };
      addAudit(audit);
      toast({
        kind: "success",
        title: "Audit complete",
        description: `${input.appName} scored ${result.overallScore}/100.`,
      });
      router.push(`/audits/${audit.id}`);
    }, 1100);
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New Audit</h1>
        <p className="mt-1 text-sm text-secondary-fg">
          Four quick steps, then the engine scores your app across 16
          launch-readiness categories.
        </p>
      </div>

      {/* Step indicator */}
      <ol className="grid grid-cols-4 gap-2" aria-label="Wizard progress">
        {STEPS.map((s) => (
          <li key={s.id}>
            <div
              aria-current={step === s.id ? "step" : undefined}
              className={`rounded-lg border p-2 text-center sm:p-3 ${
                step === s.id
                  ? "border-accent bg-accent-soft"
                  : step > s.id
                    ? "border-border bg-surface-2"
                    : "border-border bg-surface opacity-60"
              }`}
            >
              <p className="text-[10px] uppercase tracking-wider text-muted-fg">
                Step {s.id}
              </p>
              <p className="mt-0.5 truncate text-xs font-medium sm:text-sm">
                {s.title}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <form onSubmit={onSubmit} noValidate>
        <Card>
          <CardHeader>
            <CardTitle>{STEPS[step - 1].title}</CardTitle>
            <CardDescription>{STEPS[step - 1].description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 1 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="appName">App name</Label>
                    <Input
                      id="appName"
                      placeholder="e.g. TaskPilot AI"
                      aria-invalid={!!errors.appName}
                      {...register("appName")}
                    />
                    {errors.appName && (
                      <p role="alert" className="text-xs text-[#f07373]">
                        {errors.appName.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="appUrl">App URL</Label>
                    <Input
                      id="appUrl"
                      type="url"
                      placeholder="https://yourapp.com"
                      aria-invalid={!!errors.appUrl}
                      {...register("appUrl")}
                    />
                    {errors.appUrl && (
                      <p role="alert" className="text-xs text-[#f07373]">
                        {errors.appUrl.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="repoUrl">GitHub repo URL (optional)</Label>
                  <Input
                    id="repoUrl"
                    type="url"
                    placeholder="https://github.com/you/your-app"
                    aria-invalid={!!errors.repoUrl}
                    {...register("repoUrl")}
                  />
                  {errors.repoUrl && (
                    <p role="alert" className="text-xs text-[#f07373]">
                      {errors.repoUrl.message}
                    </p>
                  )}
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="appType">App type</Label>
                    <Select id="appType" {...register("appType")}>
                      {APP_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="builtWith">Built with</Label>
                    <Select id="builtWith" {...register("builtWith")}>
                      {BUILT_WITH.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Launch stage</legend>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {LAUNCH_STAGES.map((stage) => (
                      <label
                        key={stage.value}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong has-checked:border-accent has-checked:bg-accent-soft"
                      >
                        <input
                          type="radio"
                          value={stage.value}
                          className="mt-1 accent-[#6d5df6]"
                          {...register("launchStage")}
                        />
                        <span>
                          <span className="block text-sm font-medium">
                            {stage.label}
                          </span>
                          <span className="block text-xs text-muted-fg">
                            {stage.hint}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            {step === 2 && (
              <fieldset>
                <legend className="text-sm text-secondary-fg">
                  Select every flow that matters for your launch. Each selected
                  flow gets its own journey map and targeted checks.
                </legend>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {FLOWS.map((flow) => (
                    <label
                      key={flow.value}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong has-checked:border-accent has-checked:bg-accent-soft"
                    >
                      <Checkbox
                        value={flow.value}
                        className="mt-0.5"
                        {...register("flows")}
                      />
                      <span>
                        <span className="block text-sm font-medium">
                          {flow.label}
                        </span>
                        <span className="block text-xs text-muted-fg">
                          {flow.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.flows && (
                  <p role="alert" className="mt-3 text-xs text-[#f07373]">
                    {errors.flows.message}
                  </p>
                )}
              </fieldset>
            )}

            {step === 3 && (
              <fieldset>
                <legend className="text-sm text-secondary-fg">
                  Check everything that applies. Each “yes” switches on the
                  matching risk checks — payments, data handling, uploads, and
                  more.
                </legend>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {RISK_QUESTIONS.map((q) => (
                    <label
                      key={q.key}
                      className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong has-checked:border-accent has-checked:bg-accent-soft"
                    >
                      <Checkbox {...register(`risk.${q.key}` as const)} />
                      <span className="text-sm">{q.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {step === 4 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  {(
                    [
                      ["framework", "Framework", "e.g. Next.js"],
                      ["database", "Database", "e.g. Supabase (Postgres)"],
                      ["authProvider", "Auth provider", "e.g. Clerk, Supabase Auth"],
                      ["paymentProvider", "Payment provider", "e.g. Stripe"],
                      ["hostingProvider", "Hosting provider", "e.g. Vercel"],
                    ] as const
                  ).map(([key, label, placeholder]) => (
                    <div key={key} className="space-y-2">
                      <Label htmlFor={key}>{label}</Label>
                      <Input
                        id={key}
                        placeholder={placeholder}
                        {...register(`stack.${key}` as const)}
                      />
                    </div>
                  ))}
                </div>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">
                    Environment variables checklist
                  </legend>
                  <p className="text-xs text-muted-fg">
                    Check what&apos;s already true. Unchecked items feed the
                    deployment-readiness score.
                  </p>
                  <div className="grid gap-2">
                    {ENV_CHECKLIST.map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong has-checked:border-accent"
                      >
                        <Checkbox
                          value={item.id}
                          {...register("stack.envChecklist")}
                        />
                        <span className="text-sm">{item.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="space-y-2">
                  <Label htmlFor="knownIssues">Known issues (optional)</Label>
                  <Textarea
                    id="knownIssues"
                    placeholder="Anything you already know is broken or flaky…"
                    {...register("stack.knownIssues")}
                  />
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-2 p-3 text-xs text-muted-fg">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  <p>
                    By running this audit you confirm you own this app or have
                    permission to test it. ShipProof performs no active scans —
                    the demo engine works entirely from your answers.
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 flex items-center justify-between">
          <Button
            variant="secondary"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || running}
          >
            <ArrowLeft aria-hidden />
            Back
          </Button>
          {step < 4 ? (
            <Button onClick={nextStep}>
              Continue
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button type="submit" disabled={running}>
              {running ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Running 16 category checks…
                </>
              ) : (
                <>
                  <Sparkles aria-hidden />
                  Run Audit
                </>
              )}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
