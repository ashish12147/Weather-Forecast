import type { EvidenceSource, RawFinding, ScanCheck } from "./types";

/**
 * Accumulates the two outputs every analyzer produces: rule-level findings
 * (confirmed/cleared) and human-readable log entries. `confirm` records a
 * defect; `clear` records that a check ran and passed — which is what lets
 * the engine treat a category as authoritatively verified rather than
 * unknown.
 */
export class Collector {
  readonly findings: RawFinding[] = [];
  readonly log: ScanCheck[] = [];
  readonly notes: string[] = [];
  private seen = new Set<string>();

  private record(
    ruleId: string,
    status: "confirmed" | "cleared",
    source: EvidenceSource,
    label: string,
    detail: string
  ) {
    // First writer wins per rule, so a confirmed finding from a stronger
    // signal isn't overwritten by a later "cleared".
    if (this.seen.has(ruleId)) return;
    this.seen.add(ruleId);
    this.findings.push({ ruleId, status, evidence: detail, source });
    this.log.push({
      id: ruleId,
      source,
      label,
      ok: status === "cleared",
      detail,
    });
  }

  confirm(ruleId: string, source: EvidenceSource, label: string, detail: string) {
    this.record(ruleId, "confirmed", source, label, detail);
  }

  clear(ruleId: string, source: EvidenceSource, label: string, detail: string) {
    this.record(ruleId, "cleared", source, label, detail);
  }

  /** Record a log line that isn't tied to a rule (context for the report). */
  note(source: EvidenceSource, label: string, ok: boolean, detail: string) {
    this.log.push({ id: `note:${label}`, source, label, ok, detail });
  }

  addNote(text: string) {
    this.notes.push(text);
  }

  has(ruleId: string) {
    return this.seen.has(ruleId);
  }
}
