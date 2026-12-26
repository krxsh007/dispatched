import Papa from "papaparse";
import type { AnalyticsPost, PlatformKey } from "@/types/dispatched";

function pickNumber(row: Record<string, string>, candidates: string[]): number {
  for (const key of Object.keys(row)) {
    const norm = key.trim().toLowerCase();
    if (candidates.some((c) => norm.includes(c))) {
      const cleaned = (row[key] || "").replace(/[,%\s]/g, "");
      const num = Number.parseFloat(cleaned);
      if (!Number.isNaN(num) && num >= 0) return Math.round(num);
    }
  }
  return 0;
}

function pickString(row: Record<string, string>, candidates: string[]): string {
  for (const key of Object.keys(row)) {
    const norm = key.trim().toLowerCase();
    if (candidates.some((c) => norm.includes(c))) {
      const val = (row[key] || "").trim();
      if (val) return val;
    }
  }
  return "";
}

function detectPlatform(headers: string[], fallback: PlatformKey): PlatformKey {
  const joined = headers.join(" ").toLowerCase();
  if (joined.includes("repost") || joined.includes("tweet") || joined.includes("bookmark")) {
    return "x";
  }
  if (joined.includes("reaction") || joined.includes("click-through") || joined.includes("linkedin")) {
    return "linkedin";
  }
  if (joined.includes("subreddit") || joined.includes("upvote")) {
    return "reddit";
  }
  return fallback;
}

export function parseAnalyticsCsv(
  csvText: string,
  fallbackPlatform: PlatformKey = "x"
): Promise<{ platform: PlatformKey; posts: AnalyticsPost[] }> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: true,
      complete(results) {
        const headers = results.meta.fields ?? [];
        const platform = detectPlatform(headers, fallbackPlatform);
        const now = new Date();

        const posts: AnalyticsPost[] = [];
        results.data.forEach((row, idx) => {
          const dateStr = pickString(row, ["date", "time", "created", "posted", "timestamp"]);
          const parsed = dateStr ? Date.parse(dateStr) : Number.NaN;
          const date = Number.isNaN(parsed) ? now : new Date(parsed);

          const title =
            pickString(row, ["text", "post", "title", "content", "update", "caption"]) ||
            `CSV post #${idx + 1}`;

          const likes = pickNumber(row, ["like", "reaction", "upvote", "favorite"]);
          const comments = pickNumber(row, ["repl", "comment"]);
          const shares = pickNumber(row, ["repost", "retweet", "share", "save"]);
          const impressions = pickNumber(row, ["impression", "view", "reach"]);

          if (likes === 0 && comments === 0 && shares === 0 && impressions === 0 && !dateStr) {
            return;
          }

          posts.push({
            id: `csv-${platform}-${idx}-${date.getTime()}`,
            platform,
            source: "csv",
            title: title.slice(0, 120),
            postedAt: date.toISOString(),
            dayOfWeek: date.getDay(),
            hour: date.getHours(),
            likes,
            comments,
            shares,
            impressions,
            engagementScore: likes + comments * 3 + shares * 2 + Math.round(impressions / 100),
          });
        });

        resolve({ platform, posts });
      },
      error(err: Error) {
        reject(new Error(`CSV parse failed: ${err.message}`));
      },
    });
  });
}
