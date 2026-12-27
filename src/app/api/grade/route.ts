import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { gradeDraftWithPrism } from "@/lib/sarvam/prism";

export const runtime = "nodejs";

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

const urlContextSchema = z.object({
  url: z.string(),
  title: z.string(),
  description: z.string(),
  headings: z.array(z.string()),
  bodyExcerpt: z.string().max(1500).optional(),
  limitedContext: z.boolean().optional(),
  contextNotice: z.string().max(500).optional(),
  previewImageDataUrl: z.string().nullable().optional().transform(() => null),
  repoBreakdown: repoBreakdownSchema.nullable().optional(),
  activityBreakdown: activityBreakdownSchema.nullable().optional(),
});

const gradeRequestSchema = z.object({
  platform: z.enum(["x", "reddit", "linkedin", "instagram"]),
  draftText: z.string().trim().min(1, "Draft text is empty.").max(6000),
  lines: z.array(z.string().max(600)).max(8).optional(),
  cleanedIdea: z.string().max(4000).optional(),
  urlContext: urlContextSchema.nullable().optional(),
  historicalTopTopics: z.array(z.string().max(100)).max(12).optional(),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = gradeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid grade payload." },
      { status: 400 }
    );
  }

  try {
    const grade = await gradeDraftWithPrism(parsed.data);
    return NextResponse.json(grade, { status: 200 });
  } catch (error) {
    if (error instanceof SarvamConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof SarvamApiError) {
      const status = error.status >= 400 && error.status < 600 ? error.status : 502;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return NextResponse.json(
      { error: "Unexpected error while grading draft." },
      { status: 500 }
    );
  }
}
