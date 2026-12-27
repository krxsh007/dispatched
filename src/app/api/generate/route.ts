import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import {
  generateAlternateHooks,
  generatePlatformDrafts,
  generateRepoBreakdown,
  tightenPlatformDraft,
} from "@/lib/sarvam/llm";

export const runtime = "nodejs";
export const maxDuration = 60;

const repoBreakdownSchema = z.object({
  owner: z.string(),
  repo: z.string(),
  fullName: z.string(),
  defaultBranch: z.string(),
  stars: z.number(),
  homepage: z.string().nullable(),
  topics: z.array(z.string()),
  languages: z.array(z.object({ name: z.string(), percent: z.number() })),
  dependencies: z.array(z.string()),
  fileTree: z.array(z.string()),
  recentCommits: z.array(z.string()),
  readmeExcerpt: z.string(),
});

const activityBreakdownSchema = z.object({
  kind: z.enum(["pr", "commit", "issue"]),
  owner: z.string(),
  repo: z.string(),
  fullName: z.string(),
  number: z.number().optional(),
  sha: z.string().optional(),
  title: z.string(),
  state: z.string().optional(),
  author: z.string().optional(),
  bodyExcerpt: z.string(),
  additions: z.number().optional(),
  deletions: z.number().optional(),
  changedFilesCount: z.number().optional(),
  changedFiles: z.array(z.string()),
  labels: z.array(z.string()).optional(),
});

const postIntentSchema = z.enum(["build", "til", "pr", "take"]).optional();

const urlContextSchema = z.object({
  url: z.string(),
  title: z.string(),
  description: z.string(),
  headings: z.array(z.string()),
  bodyExcerpt: z.string().max(1500).optional(),
  limitedContext: z.boolean().optional(),
  contextNotice: z.string().max(500).optional(),
  // Never pass large image Data URLs to the LLM route.
  previewImageDataUrl: z.string().nullable().optional().transform(() => null),
  repoBreakdown: repoBreakdownSchema.nullable().optional(),
  activityBreakdown: activityBreakdownSchema.nullable().optional(),
});

const mediaCaptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  caption: z.string().default(""),
  dataUrl: z.string().optional().transform(() => ""),
});

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("drafts"),
    cleanedIdea: z.string().optional().default(""),
    urlContext: urlContextSchema.nullable().optional(),
    mediaAttachments: z.array(mediaCaptionSchema).max(6).optional(),
    styleSample: z.string().max(2500).optional(),
    prismFlags: z.array(z.string().max(300)).max(10).optional(),
    postIntent: postIntentSchema,
  }),
  z.object({
    action: z.literal("hooks"),
    platform: z.enum(["x", "reddit", "linkedin", "instagram"]),
    currentOpening: z.string().min(1).max(1200),
    cleanedIdea: z.string().optional().default(""),
    urlContext: urlContextSchema.nullable().optional(),
    styleSample: z.string().max(2500).optional(),
  }),
  z.object({
    action: z.literal("breakdown"),
    urlContext: urlContextSchema,
  }),
  z.object({
    action: z.literal("tighten"),
    platform: z.enum(["x", "reddit", "linkedin", "instagram"]),
    currentDraft: z.unknown(),
    flags: z.array(z.string().max(320)).max(10).default([]),
    flaggedLines: z.array(z.string().max(600)).max(8).optional(),
    cleanedIdea: z.string().optional().default(""),
    urlContext: urlContextSchema.nullable().optional(),
    styleSample: z.string().max(2500).optional(),
  }),
]);

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Default action to "drafts" for convenience.
  const normalizedBody =
    rawBody && typeof rawBody === "object" && !("action" in rawBody)
      ? { action: "drafts", ...(rawBody as Record<string, unknown>) }
      : rawBody;

  const parsed = requestSchema.safeParse(normalizedBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request payload." },
      { status: 400 }
    );
  }

  try {
    const payload = parsed.data;

    if (payload.action === "breakdown") {
      if (!payload.urlContext.repoBreakdown && !payload.urlContext.activityBreakdown) {
        return NextResponse.json(
          { error: "Fetch a public GitHub repo, PR, commit, or issue URL before running a breakdown." },
          { status: 400 }
        );
      }
      const result = await generateRepoBreakdown(payload.urlContext);
      return NextResponse.json(result, { status: 200 });
    }

    if (payload.action === "hooks") {
      const result = await generateAlternateHooks({
        platform: payload.platform,
        currentOpening: payload.currentOpening,
        cleanedIdea: payload.cleanedIdea,
        urlContext: payload.urlContext,
        styleSample: payload.styleSample,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (payload.action === "tighten") {
      const result = await tightenPlatformDraft({
        platform: payload.platform,
        currentDraft: payload.currentDraft,
        flags: payload.flags,
        flaggedLines: payload.flaggedLines,
        cleanedIdea: payload.cleanedIdea,
        urlContext: payload.urlContext,
        styleSample: payload.styleSample,
      });
      return NextResponse.json(result, { status: 200 });
    }

    const hasIdea = payload.cleanedIdea.trim().length > 0;
    const hasContext = Boolean(payload.urlContext);
    if (!hasIdea && !hasContext) {
      return NextResponse.json(
        {
          error:
            "Record a voice note, type an idea, or link a public website/GitHub repo before generating drafts.",
        },
        { status: 400 }
      );
    }

    if (payload.urlContext && !payload.urlContext.repoBreakdown && !payload.urlContext.activityBreakdown) {
      const signalLength =
        payload.urlContext.description.trim().length +
        payload.urlContext.headings.join(" ").trim().length +
        (payload.urlContext.bodyExcerpt?.trim().length ?? 0);
      const isThinUrl = Boolean(payload.urlContext.limitedContext) || signalLength < 120;
      const captionChars = (payload.mediaAttachments ?? []).reduce(
        (sum, m) => sum + m.caption.trim().length,
        0
      );

      if (isThinUrl && payload.cleanedIdea.trim().length < 20 && captionChars < 20) {
        return NextResponse.json(
          {
            error: `Only the page title could be read from ${payload.urlContext.url} (it looks like a JavaScript-rendered app with no public HTML description). Record a quick voice note, type 1–2 sentences about what your product does in Cleaned Idea, or paste its public GitHub repo URL instead.`,
          },
          { status: 422 }
        );
      }
    }

    const drafts = await generatePlatformDrafts({
      cleanedIdea: payload.cleanedIdea,
      urlContext: payload.urlContext,
      mediaAttachments: payload.mediaAttachments,
      styleSample: payload.styleSample,
      prismFlags: payload.prismFlags,
      postIntent: payload.postIntent,
    });
    return NextResponse.json(drafts, { status: 200 });
  } catch (error) {
    if (error instanceof SarvamConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof SarvamApiError) {
      const status = error.status >= 400 && error.status < 600 ? error.status : 502;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return NextResponse.json(
      { error: "Unexpected error while generating content." },
      { status: 500 }
    );
  }
}
