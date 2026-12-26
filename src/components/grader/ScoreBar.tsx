import { cn } from "@/lib/utils";

interface ScoreBarProps {
  label: string;
  value: number; // 0..1
  previousValue?: number; // 0..1
  /** "higher" means 100% is good (Hook Strength). "lower" means 0% is good (Generic Risk). */
  direction: "higher" | "lower";
}

export function ScoreBar({ label, value, previousValue, direction }: ScoreBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const prevPct =
    typeof previousValue === "number"
      ? Math.round(Math.max(0, Math.min(1, previousValue)) * 100)
      : null;

  const isGood = direction === "higher" ? pct >= 68 : pct <= 35;
  const isWarn = direction === "higher" ? pct >= 45 && pct < 68 : pct > 35 && pct <= 60;

  const barClass = isGood
    ? "bg-success"
    : isWarn
      ? "bg-warning"
      : "bg-danger";

  const improved =
    prevPct !== null &&
    (direction === "higher" ? pct > prevPct : pct < prevPct);

  const delta = prevPct !== null ? pct - prevPct : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          {prevPct !== null && delta !== 0 && (
            <span
              className={cn(
                "rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none",
                improved
                  ? "border-success/25 bg-success-soft text-success"
                  : "border-danger/25 bg-danger-soft text-danger"
              )}
            >
              {prevPct}% → {pct}%
            </span>
          )}
          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
            {pct}%
          </span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-[width] duration-300", barClass)}
          style={{
            width: `${Math.max(3, pct)}%`,
          }}
        />
      </div>
    </div>
  );
}
