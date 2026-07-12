import { CheckCircle2, OctagonAlert, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SEVERITY_LABEL } from "@/lib/constants";
import type { Severity } from "@/lib/types";

/** Severity chip — always icon + label so state is never color-alone. */
export function SeverityBadge({ severity }: { severity: Severity }) {
  const variant =
    severity === "pass" ? "good" : severity === "warning" ? "warning" : "critical";
  const Icon =
    severity === "pass"
      ? CheckCircle2
      : severity === "warning"
        ? TriangleAlert
        : OctagonAlert;
  return (
    <Badge variant={variant}>
      <Icon aria-hidden />
      {SEVERITY_LABEL[severity]}
    </Badge>
  );
}
