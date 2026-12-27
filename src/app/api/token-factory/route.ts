import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import {
  captionScreenshotWithTokenFactory,
  computeSemanticTopicAlignment,
  generateSecondOpinionWithTokenFactory,
} from "@/lib/sarvam/tokenFactory";

export const runtime = "nodejs";
export const maxDuration = 45;

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("caption"),
    imageDataUrl: z
      .string()
      .min(30)
      .refine((v) => /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(v), {
        message: "Expected a base64 PNG, JPG, or WebP data URL.",
      }),
    contextHint: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("second-opinion"),
    model: z.enum(["gemma4", "qwen38-27b", "deepseekv4.1-flash-1017"]),
    platform: z.enum(["x", "reddit", "linkedin", "instagram"]),
    currentDraft: z.string().min(1).max(3500),
    cleanedIdea: z.string().max(3500).optional(),
    postIntent: z.enum(["build", "til", "pr", "take"]).optional(),
  }),
  z.object({
    action: z.literal("similarity"),
    draftText: z.string().min(1).max(3000),
    referenceTexts: z.array(z.string().min(1).max(500)).min(1).max(6),
  }),
]);

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Token Factory payload." },
      { status: 400 }
    );
  }

  try {
    const payload = parsed.data;
    if (payload.action === "caption") {
      const result = await captionScreenshotWithTokenFactory(
        payload.imageDataUrl,
        payload.contextHint
      );
      return NextResponse.json(result, { status: 200 });
    }
    if (payload.action === "second-opinion") {
      const result = await generateSecondOpinionWithTokenFactory({
        model: payload.model,
        platform: payload.platform,
        currentDraft: payload.currentDraft,
        cleanedIdea: payload.cleanedIdea,
        postIntent: payload.postIntent,
      });
      return NextResponse.json(result, { status: 200 });
    }
    const result = await computeSemanticTopicAlignment(
      payload.draftText,
      payload.referenceTexts
    );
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
      { error: "Unexpected Token Factory error." },
      { status: 500 }
    );
  }
}
