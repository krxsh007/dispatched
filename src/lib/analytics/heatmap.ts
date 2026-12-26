import type {
  AnalyticsPost,
  HeatmapCell,
  PeakSlot,
  PlatformKey,
} from "@/types/dispatched";

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const BUCKET_COUNT = 12; // 12 two-hour buckets: 00–02 .. 22–24

const COLD_START_PEAKS: Record<PlatformKey, Array<[number, number, number]>> = {
  // [dayOfWeek, bucketIndex (hour/2), relativeScore]
  x: [
    [2, 4, 88],
    [2, 9, 82],
    [3, 4, 79],
    [4, 4, 92],
    [4, 9, 85],
    [1, 5, 70],
    [5, 4, 68],
  ],
  reddit: [
    [0, 9, 90],
    [3, 9, 84],
    [6, 5, 78],
    [6, 9, 95],
    [2, 9, 76],
    [4, 9, 74],
  ],
  linkedin: [
    [2, 4, 94],
    [3, 4, 90],
    [4, 4, 86],
    [2, 5, 80],
    [3, 5, 78],
    [1, 4, 72],
  ],
  instagram: [
    [0, 6, 86],
    [3, 9, 84],
    [4, 9, 92],
    [6, 9, 90],
    [5, 9, 80],
    [2, 9, 74],
  ],
};

export function formatHourRange(hourStart: number, hourEnd: number): string {
  const fmt = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
  return `${fmt(hourStart)}–${fmt(hourEnd)}`;
}

export function buildPlatformHeatmap(
  allPosts: AnalyticsPost[],
  platform: PlatformKey
): { cells: HeatmapCell[]; isColdStart: boolean; postCount: number } {
  const filtered = allPosts.filter((p) => p.platform === platform);
  const isColdStart = filtered.length === 0;

  if (isColdStart) {
    const defaults = new Map<string, number>();
    for (const [day, bucket, score] of COLD_START_PEAKS[platform]) {
      defaults.set(`${day}-${bucket}`, score);
    }

    const cells: HeatmapCell[] = [];
    for (let day = 0; day < 7; day++) {
      for (let bucketIndex = 0; bucketIndex < BUCKET_COUNT; bucketIndex++) {
        const score = defaults.get(`${day}-${bucketIndex}`) ?? 18;
        const intensity: 0 | 1 | 2 | 3 | 4 =
          score >= 90 ? 4 : score >= 80 ? 3 : score >= 68 ? 2 : score >= 40 ? 1 : 0;
        cells.push({
          day,
          bucketIndex,
          hourStart: bucketIndex * 2,
          hourEnd: bucketIndex * 2 + 2,
          avgScore: score,
          postCount: 0,
          intensity,
          isColdStart: true,
        });
      }
    }
    return { cells, isColdStart: true, postCount: 0 };
  }

  const buckets = new Map<string, { total: number; count: number }>();
  for (const post of filtered) {
    const bucketIndex = Math.max(0, Math.min(BUCKET_COUNT - 1, Math.floor(post.hour / 2)));
    const key = `${post.dayOfWeek}-${bucketIndex}`;
    const prev = buckets.get(key) ?? { total: 0, count: 0 };
    buckets.set(key, { total: prev.total + post.engagementScore, count: prev.count + 1 });
  }

  let maxAvg = 0;
  for (const val of buckets.values()) {
    const avg = val.total / val.count;
    if (avg > maxAvg) maxAvg = avg;
  }

  const cells: HeatmapCell[] = [];
  for (let day = 0; day < 7; day++) {
    for (let bucketIndex = 0; bucketIndex < BUCKET_COUNT; bucketIndex++) {
      const entry = buckets.get(`${day}-${bucketIndex}`);
      const avgScore = entry ? Math.round(entry.total / entry.count) : 0;
      const ratio = maxAvg > 0 ? avgScore / maxAvg : 0;
      const intensity: 0 | 1 | 2 | 3 | 4 =
        !entry
          ? 0
          : ratio >= 0.8
            ? 4
            : ratio >= 0.55
              ? 3
              : ratio >= 0.3
                ? 2
                : 1;

      cells.push({
        day,
        bucketIndex,
        hourStart: bucketIndex * 2,
        hourEnd: bucketIndex * 2 + 2,
        avgScore,
        postCount: entry?.count ?? 0,
        intensity,
        isColdStart: false,
      });
    }
  }

  return { cells, isColdStart: false, postCount: filtered.length };
}

export function getUpcomingPeakSlots(cells: HeatmapCell[], count = 4): PeakSlot[] {
  const ranked = [...cells]
    .filter((c) => c.avgScore > 0)
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, count);

  const now = new Date();
  return ranked.map((cell) => {
    const target = new Date(now);
    let deltaDays = (cell.day - now.getDay() + 7) % 7;
    if (deltaDays === 0 && now.getHours() >= cell.hourStart) {
      deltaDays = 7;
    }
    target.setDate(now.getDate() + deltaDays);
    target.setHours(cell.hourStart, 0, 0, 0);

    const dayLabel = DAY_LABELS[cell.day];
    return {
      day: cell.day,
      dayLabel,
      hourStart: cell.hourStart,
      hourEnd: cell.hourEnd,
      score: cell.avgScore,
      nextDateIso: target.toISOString(),
      label: `${dayLabel} · ${formatHourRange(cell.hourStart, cell.hourEnd)}`,
      isColdStart: cell.isColdStart,
    };
  });
}

const STOPWORDS = new Set([
  "about", "after", "again", "against", "because", "built", "building", "could",
  "every", "first", "from", "have", "here", "into", "just", "keep", "make", "more",
  "most", "next", "only", "over", "quick", "really", "ship", "shipped", "shipping",
  "should", "some", "that", "their", "them", "then", "there", "these", "this", "today",
  "using", "what", "when", "where", "which", "while", "with", "work", "your", "post",
  "posts", "thread", "threads", "update", "notes", "note",
]);

export function extractTopPerformingTopics(
  posts: AnalyticsPost[],
  limit = 6
): string[] {
  if (posts.length === 0) return [];
  const topPosts = [...posts]
    .sort((a, b) => b.engagementScore - a.engagementScore)
    .slice(0, 10);

  const counts = new Map<string, number>();
  for (const post of topPosts) {
    const words = post.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    for (const word of words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}
