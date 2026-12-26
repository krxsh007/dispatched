import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { LANGUAGE_CODES } from "@/lib/sarvam/languages";
import { synthesizeWithBulbul } from "@/lib/sarvam/tts";

export const runtime = "nodejs";

const requestSchema = z.object({
  text: z.string().trim().min(1, "Draft text is empty.").max(2500),
  languageCode: z
    .string()
    .trim()
    .refine((val) => val === "auto" || LANGUAGE_CODES.has(val), "Unsupported language code.")
    .optional()
    .default("en-IN"),
  speaker: z.string().trim().max(40).optional(),
});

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
      { error: parsed.error.issues[0]?.message || "Invalid TTS payload." },
      { status: 400 }
    );
  }

  try {
    const result = await synthesizeWithBulbul(parsed.data);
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
      { error: "Unexpected error while synthesizing speech." },
      { status: 500 }
    );
  }
}
