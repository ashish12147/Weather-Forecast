import { verdictForScore } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function scoreColor(score: number): string {
  if (score >= 90) return "var(--color-good)";
  if (score >= 75) return "var(--color-warn)";
  if (score >= 60) return "var(--color-serious)";
  return "var(--color-critical)";
}

/** Circular launch-score gauge. */
export function ScoreRing({
  score,
  size = 120,
  showVerdict = true,
  className,
}: {
  score: number;
  size?: number;
  showVerdict?: boolean;
  className?: string;
}) {
  const stroke = size >= 100 ? 9 : 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = (score / 100) * c;
  const color = scoreColor(score);
  const verdict = verdictForScore(score);

  return (
    <figure
      className={cn("flex flex-col items-center gap-2", className)}
      aria-label={`Launch score ${score} out of 100 — ${verdict.label}`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-surface-3)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${c - filled}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-semibold leading-none"
            style={{ fontSize: size / 3.4 }}
          >
            {score}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-wider text-muted-fg">
            / 100
          </span>
        </div>
      </div>
      {showVerdict && (
        <figcaption className="text-sm font-medium" style={{ color }}>
          {verdict.label}
        </figcaption>
      )}
    </figure>
  );
}
