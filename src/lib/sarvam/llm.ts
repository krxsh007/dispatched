import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import {
  type ChatMessage,
  buildDraftsMessages,
  buildHooksMessages,
  buildRepoBreakdownMessages,
  buildTightenMessages,
} from "@/lib/sarvam/prompts";
import type {
  InstagramDraft,
  LinkedInDraft,
  MediaAttachment,
  PlatformDrafts,
  PlatformKey,
  PostIntent,
  RedditDraft,
  UrlContext,
  XDraft,
} from "@/types/dispatched";

const CHAT_ENDPOINT = `${SARVAM_API_BASE}/v2/chat/completions`;
const CHAT_MODEL = "sarvam-105b";
const CHAT_TIMEOUT_MS = 50_000;

const chatResponseSchema = z.object({
  model: z.string().default(CHAT_MODEL),
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      })
    )
    .min(1),
});

const draftsPayloadSchema = z.object({
  x: z.object({
    single: z.string().min(1),
    thread: z.array(z.string().min(1)).min(2).max(5),
  }),
  reddit: z.object({
    subreddit: z.string().min(1),
    title: z.string().min(1),
    body: z.string().min(1),
  }),
  linkedin: z.object({
    post: z.string().min(1),
  }),
  instagram: z.object({
    slides: z
      .array(
        z.object({
          headline: z.string().min(1),
          body: z.string().min(1),
          footnote: z.string().optional(),
        })
      )
      .min(3)
      .max(6),
    caption: z.string().min(1),
  }),
});

const hooksPayloadSchema = z.object({
  hooks: z.array(z.string().min(1)).min(3).max(5),
});

const breakdownPayloadSchema = z.object({
  breakdown: z.string().min(1),
});

function clampTweet(raw: string): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= 280) return clean;
  const sliced = clean.slice(0, 279);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > 180 ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.replace(/[,;:\s]+$/, "")}…`;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];

  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenceMatch?.[1]) {
    candidates.unshift(fenceMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Try next extraction strategy.
    }
  }

  throw new SarvamApiError({
    status: 502,
    message: "Sarvam 105B returned content that could not be parsed as JSON.",
    details: trimmed.slice(0, 400),
  });
}

async function callSarvam105B(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<{ content: string; model: string }> {
  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  let response: Response;
  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages,
        temperature: options?.temperature ?? 0.6,
        reasoning_effort: "none",
        max_tokens: options?.maxTokens ?? 3200,
        stream: false,
      }),
      signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new SarvamApiError({
        status: 504,
        message: "Sarvam 105B timed out while generating drafts. Please try again.",
      });
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Sarvam 105B: ${error.message}`
          : "Could not reach Sarvam 105B.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Sarvam 105B request failed (${response.status}).`
    );
  }

  const rawJson = await response.json();
  const parsed = chatResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam 105B returned an unexpected response envelope.",
      details: parsed.error.message,
    });
  }

  const content = parsed.data.choices[0]?.message?.content?.trim();
  if (!content) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam 105B returned an empty message.",
    });
  }

  return { content, model: parsed.data.model };
}

export async function generatePlatformDrafts(input: {
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  mediaAttachments?: MediaAttachment[];
  styleSample?: string;
  prismFlags?: string[];
  postIntent?: PostIntent;
}): Promise<PlatformDrafts> {
  const messages = buildDraftsMessages(input);
  const { content, model } = await callSarvam105B(messages, {
    temperature: 0.65,
    maxTokens: 3600,
  });

  const decoded = extractJsonObject(content);
  const parsed = draftsPayloadSchema.safeParse(decoded);

  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam 105B draft output did not match the expected schema.",
      details: parsed.error.message,
    });
  }

  const data = parsed.data;
  const cleanSubreddit = data.reddit.subreddit.replace(/^r\//i, "").trim() || "SideProject";

  return {
    x: {
      single: clampTweet(data.x.single),
      thread: data.x.thread.slice(0, 3).map(clampTweet),
    },
    reddit: {
      subreddit: cleanSubreddit,
      title: data.reddit.title.trim(),
      body: data.reddit.body.trim(),
    },
    linkedin: {
      post: data.linkedin.post.trim(),
    },
    instagram: {
      slides: data.instagram.slides.slice(0, 5).map((s) => ({
        headline: s.headline.trim(),
        body: s.body.trim(),
        footnote: s.footnote?.trim() || undefined,
      })),
      caption: data.instagram.caption.trim(),
    },
    generatedAt: new Date().toISOString(),
    model,
  };
}

export async function generateAlternateHooks(input: {
  platform: PlatformKey;
  currentOpening: string;
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  styleSample?: string;
}): Promise<{ hooks: string[]; model: string }> {
  const messages = buildHooksMessages(input);
  const { content, model } = await callSarvam105B(messages, {
    temperature: 0.8,
    maxTokens: 1000,
  });

  const decoded = extractJsonObject(content);
  const parsed = hooksPayloadSchema.safeParse(decoded);

  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam 105B returned unexpected hook suggestions.",
      details: parsed.error.message,
    });
  }

  const hooks = parsed.data.hooks.slice(0, 3).map((hook) => {
    const clean = hook.trim();
    return input.platform === "x" ? clampTweet(clean) : clean;
  });

  return { hooks, model };
}

export async function generateRepoBreakdown(
  urlContext: UrlContext
): Promise<{ breakdown: string; model: string }> {
  const messages = buildRepoBreakdownMessages(urlContext);
  const { content, model } = await callSarvam105B(messages, {
    temperature: 0.35,
    maxTokens: 1200,
  });

  const decoded = extractJsonObject(content);
  const parsed = breakdownPayloadSchema.safeParse(decoded);

  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam 105B returned an unexpected codebase breakdown format.",
      details: parsed.error.message,
    });
  }

  return { breakdown: parsed.data.breakdown.trim(), model };
}

export type SinglePlatformDraft = XDraft | RedditDraft | LinkedInDraft | InstagramDraft;

export async function tightenPlatformDraft(input: {
  platform: PlatformKey;
  currentDraft: unknown;
  flags: string[];
  flaggedLines?: string[];
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  styleSample?: string;
}): Promise<{ platform: PlatformKey; draft: SinglePlatformDraft; model: string }> {
  const messages = buildTightenMessages(input);
  const { content, model } = await callSarvam105B(messages, {
    temperature: 0.4,
    maxTokens: 1800,
  });

  const decoded = extractJsonObject(content);

  if (input.platform === "x") {
    const schema = draftsPayloadSchema.shape.x;
    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      throw new SarvamApiError({
        status: 502,
        message: "Tightened X draft did not match the expected format.",
        details: parsed.error.message,
      });
    }
    return {
      platform: "x",
      draft: {
        single: clampTweet(parsed.data.single),
        thread: parsed.data.thread.slice(0, 3).map(clampTweet),
      },
      model,
    };
  }

  if (input.platform === "reddit") {
    const schema = draftsPayloadSchema.shape.reddit;
    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      throw new SarvamApiError({
        status: 502,
        message: "Tightened Reddit draft did not match the expected format.",
        details: parsed.error.message,
      });
    }
    return {
      platform: "reddit",
      draft: {
        subreddit: parsed.data.subreddit.replace(/^r\//i, "").trim() || "SideProject",
        title: parsed.data.title.trim(),
        body: parsed.data.body.trim(),
      },
      model,
    };
  }

  if (input.platform === "linkedin") {
    const schema = draftsPayloadSchema.shape.linkedin;
    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      throw new SarvamApiError({
        status: 502,
        message: "Tightened LinkedIn draft did not match the expected format.",
        details: parsed.error.message,
      });
    }
    return {
      platform: "linkedin",
      draft: { post: parsed.data.post.trim() },
      model,
    };
  }

  const schema = draftsPayloadSchema.shape.instagram;
  const parsed = schema.safeParse(decoded);
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Tightened Instagram draft did not match the expected format.",
      details: parsed.error.message,
    });
  }
  return {
    platform: "instagram",
    draft: {
      slides: parsed.data.slides.slice(0, 5).map((s) => ({
        headline: s.headline.trim(),
        body: s.body.trim(),
        footnote: s.footnote?.trim() || undefined,
      })),
      caption: parsed.data.caption.trim(),
    },
    model,
  };
}
