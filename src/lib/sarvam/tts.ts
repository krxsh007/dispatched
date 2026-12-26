import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { toSarvamLanguageCode } from "@/lib/sarvam/languages";

const TTS_ENDPOINT = `${SARVAM_API_BASE}/text-to-speech`;
const TTS_MODEL = "bulbul:v3";
const TTS_SPEAKER = "shubh";
const TTS_TIMEOUT_MS = 25_000;

const ttsResponseSchema = z.object({
  request_id: z.string().default(""),
  audios: z.array(z.string().min(1)).min(1),
});

export interface SynthesizeSpeechResult {
  requestId: string;
  model: string;
  speaker: string;
  languageCode: string;
  audioBase64: string;
  mimeType: string;
}

export async function synthesizeWithBulbul(input: {
  text: string;
  languageCode?: string;
  speaker?: string;
}): Promise<SynthesizeSpeechResult> {
  const cleanText = input.text.trim().slice(0, 2400);
  const languageCode = toSarvamLanguageCode(input.languageCode || "en-IN");
  const speaker = input.speaker?.trim() || TTS_SPEAKER;

  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  let response: Response;
  try {
    response = await fetch(TTS_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: cleanText,
        language_code: languageCode,
        model: TTS_MODEL,
        speaker,
        pace: 1.0,
        temperature: 0.6,
        speech_sample_rate: 22050,
        output_audio_codec: "wav",
      }),
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new SarvamApiError({
        status: 504,
        message: "Bulbul TTS timed out while synthesizing audio.",
      });
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Bulbul TTS: ${error.message}`
          : "Could not reach Bulbul TTS.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Bulbul TTS request failed (${response.status}).`
    );
  }

  const rawJson = await response.json();
  const parsed = ttsResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Bulbul TTS returned an unexpected response format.",
      details: parsed.error.message,
    });
  }

  return {
    requestId: parsed.data.request_id,
    model: TTS_MODEL,
    speaker,
    languageCode,
    audioBase64: parsed.data.audios[0],
    mimeType: "audio/wav",
  };
}
