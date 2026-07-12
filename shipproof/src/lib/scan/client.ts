import type { AuditInput, AuditResult } from "../types";
import type { ScanProgress } from "./types";

/**
 * Browser-side client for the live audit endpoint. Posts the audit input and
 * reads the NDJSON progress stream, invoking onProgress for each phase and
 * resolving with the final scored result. Kept free of any server-only
 * imports so it can run in the wizard component.
 */
export async function streamAudit(
  input: AuditInput,
  onProgress: (p: ScanProgress) => void,
  signal?: AbortSignal
): Promise<AuditResult> {
  const res = await fetch("/api/audit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });

  if (!res.ok || !res.body) {
    let message = `The audit service returned ${res.status}.`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: AuditResult | null = null;

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let evt: { type: string; result?: AuditResult; message?: string } & Partial<ScanProgress>;
    try {
      evt = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (evt.type === "progress") {
      onProgress({
        phase: evt.phase ?? "fetch",
        message: evt.message ?? "",
        pct: evt.pct ?? 0,
      });
    } else if (evt.type === "result" && evt.result) {
      result = evt.result;
    } else if (evt.type === "error") {
      throw new Error(evt.message || "The audit failed.");
    }
  };

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      handleLine(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 1);
    }
  }
  handleLine(buffer);

  if (!result) throw new Error("The audit finished without returning a result.");
  return result;
}
