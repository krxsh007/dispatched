import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { synthesizeClonedVoice } from "@/lib/sarvam/voiceClone";

export const runtime = "nodejs";
export const maxDuration = 45;

const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data request." },
      { status: 400 }
    );
  }

  const text = String(formData.get("text") || "").trim();
  const languageCode = String(formData.get("language_code") || "en-IN").trim();
  const useSample = String(formData.get("use_sample") || "") === "true";
  const refFile = formData.get("ref_audio");

  if (!text) {
    return NextResponse.json(
      { error: "Draft text is empty." },
      { status: 400 }
    );
  }

  let refAudioBytes: Uint8Array;
  let filename = "reference.wav";
  let mimeType = "audio/wav";

  if (refFile instanceof File && refFile.size > 0 && !useSample) {
    if (refFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Reference audio exceeds 12 MB limit." },
        { status: 413 }
      );
    }
    refAudioBytes = new Uint8Array(await refFile.arrayBuffer());
    filename = refFile.name || "reference.wav";
    mimeType = refFile.type || "audio/wav";
  } else {
    // Fallback to bundled sample voice note so judges can test Content Studio cloning in 1 click.
    const samplePath = path.resolve(process.cwd(), "public/samples/sample-voice-note.wav");
    if (!fs.existsSync(samplePath)) {
      return NextResponse.json(
        { error: "Upload or record a short voice clip first." },
        { status: 400 }
      );
    }
    refAudioBytes = new Uint8Array(fs.readFileSync(samplePath));
    filename = "sample-voice-note.wav";
    mimeType = "audio/wav";
  }

  try {
    const result = await synthesizeClonedVoice({
      refAudioBytes,
      filename,
      mimeType,
      text,
      languageCode,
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
      { error: "Unexpected Content Studio voice cloning error." },
      { status: 500 }
    );
  }
}
