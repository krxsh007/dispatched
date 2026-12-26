import { NextResponse } from "next/server";
import { z } from "zod";
import { RedditFetchError, fetchRedditUserPosts } from "@/lib/analytics/reddit";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { extractAnalyticsWithDocumentAI } from "@/lib/sarvam/document";
import type { PlatformKey } from "@/types/dispatched";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOC_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp", "tiff", "tif"]);

const redditBodySchema = z.object({
  source: z.literal("reddit"),
  username: z.string().trim().min(2).max(120),
});

function getExt(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export async function POST(request: Request) {
  const contentType = (request.headers.get("content-type") || "").toLowerCase();

  // Branch 1: Public Reddit username JSON lookup
  if (contentType.includes("application/json")) {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = redditBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Expected { source: 'reddit', username }." },
        { status: 400 }
      );
    }

    try {
      const result = await fetchRedditUserPosts(parsed.data.username);
      return NextResponse.json(result, { status: 200 });
    } catch (error) {
      if (error instanceof RedditFetchError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      return NextResponse.json(
        { error: "Unexpected error fetching Reddit history." },
        { status: 500 }
      );
    }
  }

  // Branch 2: Screenshot / PDF analytics parsing via Sarvam Document AI
  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Upload a PNG, JPG, WebP, or PDF analytics file." },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > MAX_DOC_BYTES) {
        return NextResponse.json(
          { error: "File must be between 1 byte and 10 MB." },
          { status: 400 }
        );
      }

      const ext = getExt(file.name);
      const mime = file.type.toLowerCase();
      if (
        !mime.startsWith("image/") &&
        mime !== "application/pdf" &&
        !ALLOWED_DOC_EXTENSIONS.has(ext)
      ) {
        return NextResponse.json(
          { error: "Supported formats: PDF, PNG, JPG, WebP, TIFF." },
          { status: 400 }
        );
      }

      const rawPlatform = formData.get("platform");
      const fallbackPlatform: PlatformKey =
        rawPlatform === "x" ||
        rawPlatform === "reddit" ||
        rawPlatform === "linkedin" ||
        rawPlatform === "instagram"
          ? rawPlatform
          : "instagram";

      const result = await extractAnalyticsWithDocumentAI({
        file,
        filename: file.name || "analytics.png",
        mimeType: file.type || "image/png",
        fallbackPlatform,
      });

      return NextResponse.json(result, { status: 200 });
    } catch (error) {
      if (error instanceof SarvamConfigError) {
        return NextResponse.json({ error: error.message }, { status: 503 });
      }
      if (error instanceof SarvamApiError) {
        const status = error.status >= 400 && error.status < 600 ? error.status : 502;
        return NextResponse.json({ error: error.message, code: error.code }, { status });
      }
      return NextResponse.json(
        { error: "Unexpected error while parsing analytics file." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { error: "Unsupported Content-Type. Send JSON (Reddit) or FormData (Document AI)." },
    { status: 415 }
  );
}
