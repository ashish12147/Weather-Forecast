import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Dashboard stat tile: label, one hero figure, optional support line. */
export function StatCard({
  label,
  value,
  support,
  icon: Icon,
  tone,
  className,
}: {
  label: string;
  value: string | number;
  support?: string;
  icon?: LucideIcon;
  tone?: "good" | "warning" | "critical" | "accent";
  className?: string;
}) {
  const toneColor =
    tone === "good"
      ? "text-[#4ecb5c]"
      : tone === "warning"
        ? "text-warn"
        : tone === "critical"
          ? "text-[#f07373]"
          : tone === "accent"
            ? "text-accent-fg"
            : "text-foreground";
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-fg">
          {label}
        </p>
        {Icon && <Icon className="size-4 text-muted-fg" aria-hidden />}
      </div>
      <p className={cn("mt-2 text-3xl font-semibold leading-none", toneColor)}>
        {value}
      </p>
      {support && <p className="mt-2 text-xs text-secondary-fg">{support}</p>}
    </Card>
  );
}
