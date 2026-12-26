"use client";

import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { EngagementHeatmap } from "@/components/analytics/EngagementHeatmap";
import { IngestionPanel } from "@/components/analytics/IngestionPanel";
import { SmartQueue } from "@/components/analytics/SmartQueue";
import { Button } from "@/components/ui/button";
import {
  buildPlatformHeatmap,
  extractTopPerformingTopics,
  getUpcomingPeakSlots,
} from "@/lib/analytics/heatmap";
import type { AnalyticsPost, PlatformDrafts, PlatformKey } from "@/types/dispatched";

interface AnalyticsWorkspaceProps {
  posts: AnalyticsPost[];
  drafts: PlatformDrafts | null;
  onReplacePosts: (next: AnalyticsPost[]) => void;
  onMergePosts: (incoming: AnalyticsPost[]) => void;
  onClearPosts: () => void;
  onBack: () => void;
}

export function AnalyticsWorkspace({
  posts,
  drafts,
  onReplacePosts,
  onMergePosts,
  onClearPosts,
  onBack,
}: AnalyticsWorkspaceProps) {
  const [platform, setPlatform] = React.useState<PlatformKey>("x");

  const { cells, isColdStart, postCount } = React.useMemo(
    () => buildPlatformHeatmap(posts, platform),
    [posts, platform]
  );

  const peakSlots = React.useMemo(() => getUpcomingPeakSlots(cells, 4), [cells]);
  const topTopics = React.useMemo(() => extractTopPerformingTopics(posts, 6), [posts]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Cards</span>
        </Button>
      </div>

      <IngestionPanel
        posts={posts}
        activePlatform={platform}
        onReplacePosts={onReplacePosts}
        onMergePosts={onMergePosts}
        onClearPosts={onClearPosts}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <EngagementHeatmap
            activePlatform={platform}
            cells={cells}
            isColdStart={isColdStart}
            postCount={postCount}
            onPlatformChange={setPlatform}
          />
        </div>
        <div className="lg:col-span-4">
          <SmartQueue
            platform={platform}
            slots={peakSlots}
            topTopics={topTopics}
            drafts={drafts}
          />
        </div>
      </div>
    </div>
  );
}
