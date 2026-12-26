import type { AnalyticsPost, PlatformKey } from "@/types/dispatched";

interface SampleSpec {
  platform: PlatformKey;
  daysAgo: number;
  hour: number;
  title: string;
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
  subreddit?: string;
}

// Realistic 60-day multi-platform builder activity with clear peak windows.
const SPECS: SampleSpec[] = [
  // X — peaks Tue/Thu mornings (9–11) & evening (19–21)
  { platform: "x", daysAgo: 3, hour: 9, title: "Split every LLM step into its own Next.js route to avoid timeouts", likes: 184, comments: 28, shares: 34, impressions: 14200 },
  { platform: "x", daysAgo: 6, hour: 20, title: "Voice notes to grounded threads without corporate phrasing", likes: 210, comments: 31, shares: 41, impressions: 18600 },
  { platform: "x", daysAgo: 10, hour: 10, title: "Why our pre-post grader checks grounding against GitHub repos", likes: 156, comments: 22, shares: 27, impressions: 11800 },
  { platform: "x", daysAgo: 13, hour: 19, title: "Hard-won CSS lesson: hard offset shadows beat soft glass cards", likes: 132, comments: 19, shares: 18, impressions: 9400 },
  { platform: "x", daysAgo: 17, hour: 15, title: "Small afternoon update on localStorage backups", likes: 28, comments: 4, shares: 2, impressions: 1800 },
  { platform: "x", daysAgo: 21, hour: 9, title: "Replaced 5-tweet X threads with 3 richer tweets — retention jumped", likes: 172, comments: 24, shares: 29, impressions: 13100 },
  { platform: "x", daysAgo: 26, hour: 20, title: "SSRF protections for public URL preview fetchers in Node", likes: 198, comments: 26, shares: 39, impressions: 16200 },
  { platform: "x", daysAgo: 31, hour: 14, title: "Quick bug fix push for audio MIME detection on Safari", likes: 22, comments: 3, shares: 1, impressions: 1500 },
  { platform: "x", daysAgo: 35, hour: 10, title: "Why we skipped OAuth and went guest-first for MVP", likes: 145, comments: 18, shares: 21, impressions: 10400 },
  { platform: "x", daysAgo: 41, hour: 9, title: "Mapping 10 Indian languages across TTS and translation APIs", likes: 164, comments: 21, shares: 33, impressions: 12900 },
  { platform: "x", daysAgo: 47, hour: 23, title: "Late night commit log screenshot", likes: 19, comments: 2, shares: 1, impressions: 1200 },
  { platform: "x", daysAgo: 52, hour: 19, title: "Using word-level LCS diffs so writers see every rewrite change", likes: 140, comments: 17, shares: 24, impressions: 9800 },

  // Reddit — peaks Sat/Sun & Wed evenings (17–21)
  { platform: "reddit", daysAgo: 2, hour: 19, subreddit: "SideProject", title: "Built an audio-first publishing desk with Next.js + localStorage", likes: 248, comments: 64, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 8, hour: 18, subreddit: "nextjs", title: "Zero-clone GitHub codebase analyzer using public REST APIs", likes: 192, comments: 41, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 15, hour: 20, subreddit: "webdev", title: "Practical SSRF checklist when fetching user-supplied og:images", likes: 312, comments: 78, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 22, hour: 11, subreddit: "SideProject", title: "Client-side PNG and ZIP carousel export with html-to-image", likes: 118, comments: 23, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 29, hour: 19, subreddit: "indiehackers", title: "Honest trade-offs of shipping guest-mode apps without a database", likes: 164, comments: 49, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 37, hour: 7, subreddit: "webdev", title: "Morning test post on Safari WebM quirks", likes: 14, comments: 3, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 44, hour: 18, subreddit: "nextjs", title: "How we keep API latency low by disabling unnecessary reasoning tokens", likes: 274, comments: 58, shares: 0, impressions: 0 },
  { platform: "reddit", daysAgo: 53, hour: 13, subreddit: "SideProject", title: "Weekend prototype feedback thread", likes: 26, comments: 7, shares: 0, impressions: 0 },

  // LinkedIn — peaks Tue/Wed/Thu mornings (8–11)
  { platform: "linkedin", daysAgo: 4, hour: 9, title: "Why the first 210 characters decide whether your engineering post gets read", likes: 162, comments: 29, shares: 22, impressions: 9800 },
  { platform: "linkedin", daysAgo: 11, hour: 10, title: "Shipping multilingual tools for 10 Indian languages from day one", likes: 208, comments: 34, shares: 36, impressions: 12400 },
  { platform: "linkedin", daysAgo: 18, hour: 8, title: "Three mistakes builders make when announcing repos on Reddit", likes: 184, comments: 31, shares: 28, impressions: 11100 },
  { platform: "linkedin", daysAgo: 25, hour: 17, title: "Friday release notes and small UI wins", likes: 38, comments: 5, shares: 2, impressions: 2200 },
  { platform: "linkedin", daysAgo: 32, hour: 9, title: "Turning spoken founder updates into grounded launch posts", likes: 148, comments: 22, shares: 19, impressions: 8700 },
  { platform: "linkedin", daysAgo: 39, hour: 10, title: "Fast calibrated scoring vs open-ended chat feedback", likes: 176, comments: 27, shares: 25, impressions: 10600 },
  { platform: "linkedin", daysAgo: 48, hour: 16, title: "Midweek thoughts on keeping MVPs audio-only", likes: 44, comments: 6, shares: 4, impressions: 2600 },

  // Instagram — peaks Thu/Sat evenings (18–21) & Sun midday (12–14)
  { platform: "instagram", daysAgo: 1, hour: 19, title: "5-slide carousel: From 30s voice note to launch card", likes: 324, comments: 42, shares: 68, impressions: 15200 },
  { platform: "instagram", daysAgo: 7, hour: 20, title: "Before vs after: rewriting promo copy with red-pen highlights", likes: 288, comments: 37, shares: 54, impressions: 13800 },
  { platform: "instagram", daysAgo: 14, hour: 12, title: "4 bold poster card palettes for dev launches", likes: 262, comments: 31, shares: 49, impressions: 11900 },
  { platform: "instagram", daysAgo: 20, hour: 19, title: "GitHub repo breakdown turned into visual slides", likes: 298, comments: 39, shares: 62, impressions: 14100 },
  { platform: "instagram", daysAgo: 28, hour: 10, title: "Quick morning tip carousel", likes: 74, comments: 8, shares: 11, impressions: 3200 },
  { platform: "instagram", daysAgo: 36, hour: 20, title: "Translating one dev thread into 10 Indian languages", likes: 342, comments: 46, shares: 74, impressions: 16400 },
  { platform: "instagram", daysAgo: 45, hour: 13, title: "Posting timing heatmap walkthrough", likes: 236, comments: 28, shares: 44, impressions: 10800 },
];

export function generateSampleAnalytics(): AnalyticsPost[] {
  const now = new Date();
  return SPECS.map((spec, idx) => {
    const date = new Date(now);
    date.setDate(now.getDate() - spec.daysAgo);
    date.setHours(spec.hour, (idx * 7) % 50, 0, 0);

    return {
      id: `sample-${spec.platform}-${idx}`,
      platform: spec.platform,
      source: "sample",
      title: spec.title,
      postedAt: date.toISOString(),
      dayOfWeek: date.getDay(),
      hour: date.getHours(),
      likes: spec.likes,
      comments: spec.comments,
      shares: spec.shares,
      impressions: spec.impressions,
      engagementScore:
        spec.likes +
        spec.comments * 3 +
        spec.shares * 2 +
        Math.round(spec.impressions / 100),
      subreddit: spec.subreddit,
    };
  });
}
