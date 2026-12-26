import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { translateSpeechWithSaaras } from "@/lib/sarvam/saaras";

export const runtime = "nodejs";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const keytermsSchema = z.array(z.string().trim().min(1).max(80)).max(50);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file. Record or upload an audio clip first." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be between 1 byte and 15 MB." },
        { status: 400 }
      );
    }

    const rawLang = formData.get("language_code");
    const languageCode = typeof rawLang === "string" ? rawLang.trim() : "auto";

    let keyterms: string[] | undefined;
    const rawKeyterms = formData.get("vocabulary");
    if (typeof rawKeyterms === "string" && rawKeyterms.trim()) {
      try {
        const parsed = keytermsSchema.safeParse(JSON.parse(rawKeyterms));
        if (parsed.success) keyterms = parsed.data;
      } catch {
        // Ignore malformed optional vocabulary hints.
      }
    }

    const result = await translateSpeechWithSaaras({
      file,
      filename: file.name || "voice-note.webm",
      mimeType: file.type || "audio/webm",
      languageCode,
      keyterms,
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
      { error: "Unexpected error while translating audio with Saaras." },
      { status: 500 }
    );
  }
}
