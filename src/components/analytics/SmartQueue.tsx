"use client";

import * as React from "react";
import { CalendarPlus, Check, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadPeakSlotIcs } from "@/lib/export/calendar";
import type { PeakSlot, PlatformDrafts, PlatformKey } from "@/types/dispatched";

interface SmartQueueProps {
  platform: PlatformKey;
  slots: PeakSlot[];
  topTopics: string[];
  drafts: PlatformDrafts | null;
}

export function SmartQueue({ platform, slots, topTopics, drafts }: SmartQueueProps) {
  const [downloadedIdx, setDownloadedIdx] = React.useState<number | null>(null);

  const recommendedText = React.useMemo(() => {
    if (!drafts) return "Your next Dispatched draft";
    if (platform === "x") return drafts.x.single || drafts.x.thread[0];
    if (platform === "reddit") return drafts.reddit.title;
    if (platform === "linkedin") return drafts.linkedin.post.slice(0, 120);
    return drafts.instagram.slides[0]?.headline || drafts.instagram.caption;
  }, [drafts, platform]);

  const handleDownload = async (slot: PeakSlot, idx: number) => {
    await downloadPeakSlotIcs({
      slot,
      platform,
      title: `Post on ${platform.toUpperCase()} — Dispatched`,
      description: `${recommendedText}\n\nScheduled peak window: ${slot.label}`,
    });
    setDownloadedIdx(idx);
    window.setTimeout(() => setDownloadedIdx(null), 1800);
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Smart Queue</CardTitle>
          <Badge variant="marigold" className="font-mono text-[10px]">
            .ICS Export
          </Badge>
        </div>
        <p className="text-xs font-medium text-muted-foreground">
          Best upcoming local posting windows for{" "}
          <strong className="font-semibold text-foreground uppercase">{platform}</strong>.
        </p>
      </CardHeader>

      <CardContent className="space-y-3">
        {slots.map((slot, idx) => (
          <div
            key={`${slot.day}-${slot.hourStart}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft font-mono text-[10px] font-semibold text-primary-soft-foreground">
                  {idx + 1}
                </span>
                <span className="text-xs font-semibold text-foreground">{slot.label}</span>
              </div>
              <p className="truncate pl-7 font-mono text-[10px] text-muted-foreground">
                {slot.isColdStart ? "Default benchmark" : `Score ${slot.score}`} ·{" "}
                {new Date(slot.nextDateIso).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </div>

            <Button
              size="sm"
              variant={downloadedIdx === idx ? "emerald" : "outline"}
              onClick={() => void handleDownload(slot, idx)}
            >
              {downloadedIdx === idx ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <CalendarPlus className="h-3.5 w-3.5" />
              )}
              <span>{downloadedIdx === idx ? "Saved .ics" : "Remind"}</span>
            </Button>
          </div>
        ))}

        {topTopics.length > 0 && (
          <div className="space-y-2 border-t border-border-soft pt-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-success" />
              <span>Top performing topics (fed to Sarvam Prism)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topTopics.map((topic) => (
                <Badge key={topic} variant="outline" className="font-mono text-[10px]">
                  {topic}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
