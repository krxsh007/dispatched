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

  const barColor = isGood
    ? "#0b6b3a"
    : isWarn
      ? "#ffc83d"
      : "#ff3b7f";

  const improved =
    prevPct !== null &&
    (direction === "higher" ? pct > prevPct : pct < prevPct);

  const delta = prevPct !== null ? pct - prevPct : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          {prevPct !== null && delta !== 0 && (
            <span
              className={cn(
                "rounded-full border border-[#2b140b] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none",
                improved
                  ? "bg-[#c8f135] text-[#2b140b]"
                  : "bg-[#ff3b7f] text-white"
              )}
            >
              {prevPct}% → {pct}%
            </span>
          )}
          <span className="font-mono text-xs font-bold tabular-nums text-foreground">
            {pct}%
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#2b140b] bg-[#fcefd2] dark:border-[#ffc83d] dark:bg-[#23110b]">
        <div
          className="h-full transition-[width] duration-300"
          style={{
            width: `${Math.max(3, pct)}%`,
            backgroundColor: barColor,
          }}
        />
      </div>
    </div>
  );
}
