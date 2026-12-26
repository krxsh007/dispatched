import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { transcribeWithDictate } from "@/lib/sarvam/dictate";

export const runtime = "nodejs";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS = new Set([
  "webm",
  "wav",
  "mp3",
  "m4a",
  "mp4",
  "ogg",
  "opus",
  "aac",
  "flac",
  "aiff",
  "amr",
  "wma",
]);

const modeSchema = z.enum(["transcribe", "codemix", "translit"]).default("transcribe");
const languageSchema = z
  .string()
  .trim()
  .regex(/^(auto|[a-z]{2,3}-IN)$/, "Invalid language_code format.")
  .default("auto");
const vocabularySchema = z.array(z.string().trim().min(1).max(160)).max(50);

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function isSupportedAudioFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  const ext = getFileExtension(file.name);
  if (mime.startsWith("audio/")) return true;
  if (mime === "video/webm" || mime === "video/mp4") return true;
  if (ALLOWED_EXTENSIONS.has(ext)) return true;
  return false;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file. Record a clip or upload a .wav, .mp3, or .webm file." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The uploaded audio file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file is too large. Please keep uploads under 15 MB." },
        { status: 400 }
      );
    }

    if (!isSupportedAudioFile(file)) {
      return NextResponse.json(
        {
          error:
            "Unsupported audio format. Please upload .webm, .wav, .mp3, .m4a, .ogg, .aac, or .flac.",
        },
        { status: 400 }
      );
    }

    const parsedMode = modeSchema.safeParse(formData.get("mode") ?? undefined);
    if (!parsedMode.success) {
      return NextResponse.json(
        { error: "Invalid mode. Choose transcribe, codemix, or translit." },
        { status: 400 }
      );
    }

    const parsedLanguage = languageSchema.safeParse(
      formData.get("language_code") ?? undefined
    );
    if (!parsedLanguage.success) {
      return NextResponse.json(
        { error: "Invalid language code. Use auto or a BCP-47 code such as en-IN or hi-IN." },
        { status: 400 }
      );
    }

    const rawVocabulary = formData.get("vocabulary");
    let vocabulary: string[] | undefined;
    if (typeof rawVocabulary === "string" && rawVocabulary.trim().length > 0) {
      let decoded: unknown;
      try {
        decoded = JSON.parse(rawVocabulary);
      } catch {
        return NextResponse.json(
          { error: "Invalid vocabulary JSON. Expected an array of strings." },
          { status: 400 }
        );
      }
      const parsedVocab = vocabularySchema.safeParse(decoded);
      if (!parsedVocab.success) {
        return NextResponse.json(
          { error: "Vocabulary must be an array of up to 50 short terms (max 80 chars each)." },
          { status: 400 }
        );
      }
      vocabulary = parsedVocab.data;
    }

    const result = await transcribeWithDictate({
      file,
      filename: file.name || "voice-note.webm",
      mimeType: file.type || "audio/webm",
      languageCode: parsedLanguage.data,
      mode: parsedMode.data,
      vocabulary,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SarvamConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof SarvamApiError) {
      const status = error.status >= 400 && error.status < 600 ? error.status : 502;
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error while processing audio." },
      { status: 500 }
    );
  }
}
