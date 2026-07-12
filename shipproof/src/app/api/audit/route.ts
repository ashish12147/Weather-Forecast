import { NextRequest } from "next/server";
import { runAudit } from "@/lib/engine";
import { runScan } from "@/lib/scan";
import type { AuditInput } from "@/lib/types";

/**
 * Live audit endpoint.
 *
 * Streams newline-delimited JSON: a series of {type:"progress"} events while
 * the scanner works, then one {type:"result"} with the scored AuditResult
 * (or {type:"error"}). The Node runtime is required — the scanner uses DNS
 * resolution and a headless browser, neither of which run on the edge.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function validate(body: unknown): AuditInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Partial<AuditInput>;
  if (typeof b.appUrl !== "string" || !b.appUrl.trim()) return null;
  if (!Array.isArray(b.flows) || !b.risk || !b.stack) return null;
  return b as AuditInput;
}

export async function POST(req: NextRequest) {
  let input: AuditInput | null = null;
  try {
    input = validate(await req.json());
  } catch {
    input = null;
  }
  if (!input) {
    return new Response(JSON.stringify({ error: "Invalid audit input." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  const auditInput = input;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        } catch {
          /* client disconnected */
        }
      };
      try {
        const scan = await runScan(auditInput, (p) => send({ type: "progress", ...p }));
        const result = runAudit(auditInput, scan);
        send({ type: "result", result });
      } catch (err) {
        send({
          type: "error",
          message: err instanceof Error ? err.message : "The audit failed unexpectedly.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
