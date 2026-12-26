import type { AnalyticsPost } from "@/types/dispatched";

if (typeof window !== "undefined") {
  throw new Error("src/lib/analytics/reddit.ts must only be imported on the server.");
}

export class RedditFetchError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RedditFetchError";
    this.status = status;
  }
}

interface RedditListing {
  data?: {
    children?: Array<{
      data?: {
        id?: string;
        title?: string;
        subreddit?: string;
        created_utc?: number;
        ups?: number;
        score?: number;
        num_comments?: number;
      };
    }>;
  };
}

export async function fetchRedditUserPosts(rawUsername: string): Promise<{
  username: string;
  posts: AnalyticsPost[];
}> {
  const cleanUsername = rawUsername
    .trim()
    .replace(/^https?:\/\/(www\.)?reddit\.com\/(u|user)\//i, "")
    .replace(/^\/?(u|user)\//i, "")
    .replace(/\/.*$/, "")
    .trim();

  if (!cleanUsername || !/^[a-zA-Z0-9_-]{2,24}$/.test(cleanUsername)) {
    throw new RedditFetchError(400, "Enter a valid public Reddit username (e.g. spez).");
  }

  const endpoint = `https://www.reddit.com/user/${encodeURIComponent(cleanUsername)}/submitted.json?limit=100`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: "application/json",
        "User-Agent": "DispatchedApp/1.0 (+https://github.com/krxsh007/dispatched)",
      },
      signal: AbortSignal.timeout(9_000),
    });
  } catch (error) {
    throw new RedditFetchError(
      502,
      error instanceof Error
        ? `Could not reach Reddit: ${error.message}`
        : "Could not reach Reddit."
    );
  }

  if (response.status === 404) {
    throw new RedditFetchError(404, `Reddit user "u/${cleanUsername}" was not found.`);
  }
  if (response.status === 403) {
    throw new RedditFetchError(403, `Reddit user "u/${cleanUsername}" is private or restricted.`);
  }
  if (response.status === 429) {
    throw new RedditFetchError(429, "Reddit rate-limited this request. Try again in a moment.");
  }
  if (!response.ok) {
    throw new RedditFetchError(502, `Reddit responded with HTTP ${response.status}.`);
  }

  const json = (await response.json()) as RedditListing;
  const children = json.data?.children ?? [];

  const posts: AnalyticsPost[] = children
    .map((child, idx) => {
      const d = child.data;
      if (!d || typeof d.created_utc !== "number") return null;
      const date = new Date(d.created_utc * 1000);
      const likes = Math.max(0, Number(d.ups ?? d.score ?? 0) || 0);
      const comments = Math.max(0, Number(d.num_comments ?? 0) || 0);
      const post: AnalyticsPost = {
        id: `reddit-${d.id || idx}`,
        platform: "reddit",
        source: "reddit",
        title: (d.title || "Reddit post").trim(),
        postedAt: date.toISOString(),
        dayOfWeek: date.getDay(),
        hour: date.getHours(),
        likes,
        comments,
        shares: 0,
        impressions: 0,
        engagementScore: likes + comments * 3,
        subreddit: d.subreddit || undefined,
      };
      return post;
    })
    .filter((item): item is AnalyticsPost => item !== null);

  return { username: cleanUsername, posts };
}
