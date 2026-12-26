"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BUCKET_COUNT,
  DAY_LABELS,
  formatHourRange,
} from "@/lib/analytics/heatmap";
import { cn } from "@/lib/utils";
import type { HeatmapCell, PlatformKey } from "@/types/dispatched";

const PLATFORMS: Array<{ key: PlatformKey; label: string }> = [
  { key: "x", label: "X" },
  { key: "reddit", label: "Reddit" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "instagram", label: "Instagram" },
];

const INTENSITY_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-muted",
  1: "bg-primary/15",
  2: "bg-primary/35",
  3: "bg-primary/60",
  4: "bg-primary",
};

interface EngagementHeatmapProps {
  activePlatform: PlatformKey;
  cells: HeatmapCell[];
  isColdStart: boolean;
  postCount: number;
  onPlatformChange: (p: PlatformKey) => void;
}

export function EngagementHeatmap({
  activePlatform,
  cells,
  isColdStart,
  postCount,
  onPlatformChange,
}: EngagementHeatmapProps) {
  const [selected, setSelected] = React.useState<HeatmapCell | null>(null);

  const cellMap = new Map<string, HeatmapCell>();
  for (const c of cells) {
    cellMap.set(`${c.day}-${c.bucketIndex}`, c);
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="flex items-center gap-2">
          <CardTitle>Engagement Heatmap</CardTitle>
          {isColdStart ? (
            <Badge variant="marigold" className="text-[10px]">
              Default windows
            </Badge>
          ) : (
            <Badge variant="lime" className="font-mono text-[10px]">
              {postCount} posts analyzed
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-muted p-1">
          {PLATFORMS.map((p) => {
            const active = activePlatform === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  onPlatformChange(p.key);
                  setSelected(null);
                }}
                className={cn(
                  "rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-primary-soft text-primary-soft-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[520px] space-y-1.5">
            {/* Hour header */}
            <div className="grid grid-cols-[44px_repeat(12,1fr)] gap-1 font-mono text-[10px] font-medium text-muted-foreground">
              <span />
              {Array.from({ length: BUCKET_COUNT }, (_, b) => (
                <span key={b} className="text-center">
                  {String(b * 2).padStart(2, "0")}h
                </span>
              ))}
            </div>

            {DAY_LABELS.map((dayName, dayIdx) => (
              <div
                key={dayName}
                className="grid grid-cols-[44px_repeat(12,1fr)] items-center gap-1"
              >
                <span className="font-mono text-[11px] font-medium text-foreground">
                  {dayName}
                </span>
                {Array.from({ length: BUCKET_COUNT }, (_, b) => {
                  const cell = cellMap.get(`${dayIdx}-${b}`);
                  const intensity = cell?.intensity ?? 0;
                  const isActive =
                    selected?.day === dayIdx && selected?.bucketIndex === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => cell && setSelected(cell)}
                      onMouseEnter={() => cell && setSelected(cell)}
                      aria-label={`${dayName} ${formatHourRange(b * 2, b * 2 + 2)}`}
                      className={cn(
                        "h-7 rounded-md border transition-transform hover:scale-105 cursor-pointer",
                        (cell?.isColdStart ?? isColdStart)
                          ? "border-dashed border-border-strong"
                          : "border-transparent",
                        INTENSITY_BG[intensity],
                        isActive && "ring-2 ring-foreground/60 ring-offset-1 ring-offset-card"
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3 text-xs">
          <div className="font-medium text-foreground">
            {selected ? (
              <span>
                <strong>{DAY_LABELS[selected.day]}</strong> ·{" "}
                <span className="font-mono">
                  {formatHourRange(selected.hourStart, selected.hourEnd)}
                </span>{" "}
                —{" "}
                {selected.isColdStart
                  ? `Benchmark score ${selected.avgScore}`
                  : selected.postCount > 0
                    ? `Avg score ${selected.avgScore} (${selected.postCount} ${selected.postCount === 1 ? "post" : "posts"})`
                    : "No posts yet in this window"}
              </span>
            ) : (
              <span className="text-muted-foreground">
                Hover or tap any slot to inspect local engagement strength.
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            <span>Low</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={cn(
                  "h-3.5 w-3.5 rounded-sm border",
                  isColdStart
                    ? "border-dashed border-border-strong"
                    : "border-border",
                  INTENSITY_BG[lvl]
                )}
              />
            ))}
            <span>Peak</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
