import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import type { AnalyticsPost, PlatformKey } from "@/types/dispatched";

const DOC_AI_BASE = `${SARVAM_API_BASE}/doc-ai/v1/job`;
const POLL_INTERVAL_MS = 1_500;
const MAX_POLL_MS = 28_000;

const ANALYTICS_EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    platform: {
      type: "string",
      description: "Detected social platform: x, reddit, linkedin, or instagram.",
    },
    posts: {
      type: "array",
      description: "List of posts or performance entries visible in the analytics screenshot or PDF.",
      items: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Post caption, headline, or short identifier.",
          },
          posted_at: {
            type: "string",
            description: "ISO date/time string or visible timestamp if shown.",
          },
          day_of_week: {
            type: "number",
            description: "0 for Sunday through 6 for Saturday if inferable.",
          },
          hour_24: {
            type: "number",
            description: "Hour of day in 24-hour format (0-23) if shown.",
          },
          likes: { type: "number", description: "Likes, reactions, or upvotes." },
          comments: { type: "number", description: "Comments or replies." },
          shares: { type: "number", description: "Shares, reposts, or saves." },
          impressions: { type: "number", description: "Views, reach, or impressions." },
        },
      },
    },
  },
};

const submitResponseSchema = z.object({
  job_id: z.string().min(1),
});

const statusResponseSchema = z.object({
  job_id: z.string().optional(),
  status: z.string(),
});

const resultsResponseSchema = z.object({
  job_id: z.string().optional(),
  status: z.string().optional(),
  result: z
    .object({
      platform: z.string().nullable().optional(),
      posts: z
        .array(
          z.object({
            title: z.string().nullable().optional(),
            posted_at: z.string().nullable().optional(),
            day_of_week: z.number().nullable().optional(),
            hour_24: z.number().nullable().optional(),
            likes: z.number().nullable().optional(),
            comments: z.number().nullable().optional(),
            shares: z.number().nullable().optional(),
            impressions: z.number().nullable().optional(),
          })
        )
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

function normalizePlatform(raw?: string | null, fallback?: PlatformKey): PlatformKey {
  const value = (raw || "").toLowerCase();
  if (value.includes("reddit")) return "reddit";
  if (value.includes("linkedin")) return "linkedin";
  if (value.includes("instagram") || value.includes("ig")) return "instagram";
  if (value.includes("x") || value.includes("twitter")) return "x";
  return fallback || "instagram";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function extractAnalyticsWithDocumentAI(input: {
  file: Blob;
  filename: string;
  mimeType: string;
  fallbackPlatform?: PlatformKey;
}): Promise<{ jobId: string; status: string; posts: AnalyticsPost[] }> {
  const formData = new FormData();
  const normalizedBlob = new Blob([await input.file.arrayBuffer()], {
    type: input.mimeType || "application/octet-stream",
  });

  formData.append("file", normalizedBlob, input.filename || "analytics.png");
  formData.append("schema", JSON.stringify(ANALYTICS_EXTRACTION_SCHEMA));
  formData.append(
    "instructions",
    "Extract every visible social media post performance row or metric summary from this analytics screenshot or PDF. If only aggregate numbers are visible without individual timestamps, still return one summary entry in posts with the visible impressions/likes/comments/shares."
  );

  const authHeaders = getSarvamAuthHeaders();

  let submitResp: Response;
  try {
    submitResp = await fetch(`${DOC_AI_BASE}/extract`, {
      method: "POST",
      headers: authHeaders,
      body: formData,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Sarvam Document AI: ${error.message}`
          : "Could not reach Sarvam Document AI.",
    });
  }

  if (!submitResp.ok) {
    throw await parseSarvamErrorResponse(
      submitResp,
      `Sarvam Document AI submission failed (${submitResp.status}).`
    );
  }

  const submitted = submitResponseSchema.safeParse(await submitResp.json());
  if (!submitted.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam Document AI did not return a valid job_id.",
    });
  }

  const jobId = submitted.data.job_id;
  const startedAt = Date.now();
  let status = "pending";

  while (Date.now() - startedAt < MAX_POLL_MS) {
    const statusResp = await fetch(`${DOC_AI_BASE}/${encodeURIComponent(jobId)}/status`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(10_000),
    });
    if (!statusResp.ok) {
      throw await parseSarvamErrorResponse(
        statusResp,
        `Document AI status check failed (${statusResp.status}).`
      );
    }
    const statusParsed = statusResponseSchema.safeParse(await statusResp.json());
    status = statusParsed.success ? statusParsed.data.status.toLowerCase() : "failed";

    if (
      status === "completed" ||
      status === "partially_completed" ||
      status === "failed" ||
      status === "rejected"
    ) {
      break;
    }
    await sleep(POLL_INTERVAL_MS);
  }

  if (status === "failed" || status === "rejected") {
    throw new SarvamApiError({
      status: 422,
      message: `Document AI job ended with status "${status}". Try a clearer screenshot or PDF.`,
    });
  }

  if (status !== "completed" && status !== "partially_completed") {
    throw new SarvamApiError({
      status: 504,
      message: "Document AI is still processing this file. Try a smaller screenshot or single-page PDF.",
    });
  }

  const resultsResp = await fetch(`${DOC_AI_BASE}/${encodeURIComponent(jobId)}/results`, {
    headers: authHeaders,
    signal: AbortSignal.timeout(10_000),
  });
  if (!resultsResp.ok) {
    throw await parseSarvamErrorResponse(
      resultsResp,
      `Document AI results fetch failed (${resultsResp.status}).`
    );
  }

  const parsedResults = resultsResponseSchema.safeParse(await resultsResp.json());
  if (!parsedResults.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Document AI returned an unexpected results format.",
      details: parsedResults.error.message,
    });
  }

  const platform = normalizePlatform(
    parsedResults.data.result?.platform,
    input.fallbackPlatform
  );
  const rawPosts = parsedResults.data.result?.posts ?? [];
  const now = new Date();

  const posts: AnalyticsPost[] = rawPosts.map((row, idx) => {
    const parsedDate = row.posted_at ? Date.parse(row.posted_at) : Number.NaN;
    const dateObj = Number.isNaN(parsedDate) ? now : new Date(parsedDate);
    const likes = Math.max(0, Number(row.likes ?? 0) || 0);
    const comments = Math.max(0, Number(row.comments ?? 0) || 0);
    const shares = Math.max(0, Number(row.shares ?? 0) || 0);
    const impressions = Math.max(0, Number(row.impressions ?? 0) || 0);

    const dayOfWeek =
      typeof row.day_of_week === "number" && row.day_of_week >= 0 && row.day_of_week <= 6
        ? Math.floor(row.day_of_week)
        : dateObj.getDay();

    const hour =
      typeof row.hour_24 === "number" && row.hour_24 >= 0 && row.hour_24 <= 23
        ? Math.floor(row.hour_24)
        : dateObj.getHours();

    return {
      id: `docai-${jobId}-${idx}`,
      platform,
      source: "document-ai",
      title: (row.title || `Imported metric #${idx + 1}`).trim(),
      postedAt: dateObj.toISOString(),
      dayOfWeek,
      hour,
      likes,
      comments,
      shares,
      impressions,
      engagementScore: likes + comments * 3 + shares * 2 + Math.round(impressions / 100),
    };
  });

  return { jobId, status, posts };
}
