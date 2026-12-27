import { z } from "zod";
import { trimWavToMaxSeconds } from "@/lib/audio/wavTrim";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";

export { trimWavToMaxSeconds };

const CLONE_ENDPOINT = `${SARVAM_API_BASE}/voices/clone`;
const CLONE_TIMEOUT_MS = 35_000;

const cloneResponseSchema = z.object({
  audio_b64: z.string().min(1),
});

export async function synthesizeClonedVoice(input: {
  refAudioBytes: Uint8Array;
  filename: string;
  mimeType: string;
  text: string;
  languageCode: string;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  languageCode: string;
  model: string;
}> {
  const isWav =
    input.mimeType.includes("wav") || input.filename.toLowerCase().endsWith(".wav");
  const prepared = isWav ? trimWavToMaxSeconds(input.refAudioBytes, 12) : input.refAudioBytes;

  const formData = new FormData();
  const safeBytes = new Uint8Array(prepared.byteLength);
  safeBytes.set(prepared);
  formData.append(
    "ref_audio",
    new Blob([safeBytes], { type: isWav ? "audio/wav" : input.mimeType || "audio/webm" }),
    input.filename || "reference.wav"
  );
  formData.append("text", input.text.trim().slice(0, 600));
  formData.append("language_code", input.languageCode || "en-IN");

  let response: Response;
  const headers = getSarvamAuthHeaders();
  try {
    response = await fetch(CLONE_ENDPOINT, {
      method: "POST",
      headers,
      body: formData,
      signal: AbortSignal.timeout(CLONE_TIMEOUT_MS),
    });
  } catch (error) {
    throw new SarvamApiError({
      status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502,
      message: "Content Studio timed out while cloning voice.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Content Studio voice clone failed (${response.status}).`
    );
  }

  const parsed = cloneResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Content Studio returned an unexpected voice-clone response.",
    });
  }

  return {
    audioBase64: parsed.data.audio_b64,
    mimeType: "audio/wav",
    languageCode: input.languageCode || "en-IN",
    model: "content-studio-voice-clone",
  };
}
