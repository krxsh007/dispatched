import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { LANGUAGE_CODES } from "@/lib/sarvam/languages";
import { translateTextWithSarvam } from "@/lib/sarvam/translate";

export const runtime = "nodejs";

const requestSchema = z.object({
  text: z.string().trim().min(1, "Nothing to translate.").max(6000),
  targetLanguageCode: z
    .string()
    .trim()
    .refine((val) => LANGUAGE_CODES.has(val), "Unsupported target language code."),
  sourceLanguageCode: z.string().trim().optional().default("auto"),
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
      { error: parsed.error.issues[0]?.message || "Invalid translate payload." },
      { status: 400 }
    );
  }

  try {
    const result = await translateTextWithSarvam(parsed.data);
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
      { error: "Unexpected error while translating text." },
      { status: 500 }
    );
  }
}
