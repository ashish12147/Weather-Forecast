"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Radar,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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
import { streamAudit } from "@/lib/scan/client";
import type { ScanProgress } from "@/lib/scan/types";
import { Progress } from "@/components/ui/progress";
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
  3: [], // risk booleans are always valid — nothing to block advancing
  4: [],
};

export default function NewAuditPage() {
  const router = useRouter();
  const { addAudit, settings } = useStore();
  const { toast } = useToast();
  const [step, setStep] = React.useState(1);
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState<ScanProgress | null>(null);
  const [progressLog, setProgressLog] = React.useState<string[]>([]);
  // The Run Audit button is armed shortly after step 4 mounts, so a click
  // that lands as step 3's Continue morphs into it can't start a scan.
  const [canSubmit, setCanSubmit] = React.useState(false);
  React.useEffect(() => {
    if (step !== 4) {
      setCanSubmit(false);
      return;
    }
    const t = window.setTimeout(() => setCanSubmit(true), 350);
    return () => window.clearTimeout(t);
  }, [step]);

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
    const fields = STEP_FIELDS[step];
    const valid = fields.length === 0 ? true : await trigger(fields, { shouldFocus: true });
    if (valid) setStep((s) => Math.min(4, s + 1));
  };

  const onSubmit = handleSubmit(async (values) => {
    // Guard against a submit firing before the final step, or the instant
    // step 4 mounts (the Continue button morphing into the submit button
    // under the cursor). Only a deliberate "Run Audit" click starts a scan.
    if (step !== 4) {
      setStep(4);
      return;
    }
    if (!canSubmit) return;
    const input = values as unknown as AuditInput;
    setRunning(true);
    setProgress({ phase: "validate", message: "Starting the live scan…", pct: 2 });
    setProgressLog([]);
    try {
      const result = await streamAudit(input, (p) => {
        setProgress(p);
        setProgressLog((log) =>
          log[log.length - 1] === p.message ? log : [...log, p.message].slice(-9)
        );
      });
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
        kind: result.scan.reachable ? "success" : "info",
        title: result.scan.reachable ? "Audit complete" : "Audit complete (app not reached)",
        description: result.scan.reachable
          ? `${input.appName} scored ${result.overallScore}/100 — ${result.scan.confirmedCount} confirmed, ${result.scan.advisoryCount} to verify.`
          : `Scored ${result.overallScore}/100 from your answers. The live app couldn't be reached to confirm findings.`,
      });
      router.push(`/audits/${audit.id}`);
    } catch (err) {
      setRunning(false);
      setProgress(null);
      toast({
        kind: "error",
        title: "Audit failed",
        description:
          err instanceof Error ? err.message : "The audit service could not be reached.",
      });
    }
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

      {running ? (
        <RunningPanel progress={progress} log={progressLog} />
      ) : (
        <>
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
                    permission to test it. ShipProof scans passively — it fetches
                    your pages, reads response headers, and renders in a browser,
                    but never attacks, fuzzes, or submits data to your app.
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
            <Button key="wizard-continue" onClick={nextStep}>
              Continue
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button key="wizard-submit" type="submit" disabled={running}>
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
        </>
      )}
    </div>
  );
}

const PHASE_LABEL: Record<ScanProgress["phase"], string> = {
  validate: "Validating URL",
  fetch: "Fetching the page",
  headers: "Response headers",
  html: "HTML & metadata",
  assets: "Scripts & secrets",
  discovery: "Route probes",
  links: "Internal links",
  browser: "Real-browser render",
  repo: "Repository analysis",
  score: "Scoring",
  done: "Done",
  error: "Error",
};

function RunningPanel({
  progress,
  log,
}: {
  progress: ScanProgress | null;
  log: string[];
}) {
  const pct = progress?.pct ?? 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radar className="size-5 animate-pulse text-accent" aria-hidden />
          Scanning your app live
        </CardTitle>
        <CardDescription>
          Fetching pages, reading headers, scanning scripts, and rendering in a
          real browser. This usually takes 15–40 seconds.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium">
              {progress ? PHASE_LABEL[progress.phase] : "Starting…"}
            </span>
            <span className="text-muted-fg">{Math.round(pct)}%</span>
          </div>
          <Progress value={pct} />
          <p className="mt-2 text-sm text-secondary-fg" aria-live="polite">
            {progress?.message ?? "Preparing the scan…"}
          </p>
        </div>
        <ul className="space-y-1.5 rounded-lg border border-border bg-surface-2 p-3">
          {log.length === 0 ? (
            <li className="flex items-center gap-2 text-sm text-muted-fg">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Connecting…
            </li>
          ) : (
            log.map((line, i) => (
              <li
                key={`${i}-${line}`}
                className="flex items-start gap-2 text-sm text-secondary-fg"
              >
                {i === log.length - 1 ? (
                  <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin text-accent" aria-hidden />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-good" aria-hidden />
                )}
                {line}
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}
