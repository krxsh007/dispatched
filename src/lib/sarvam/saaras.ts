import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { toSarvamLanguageCode } from "@/lib/sarvam/languages";
import type { DictateResult } from "@/types/dispatched";

const SAARAS_ENDPOINT = `${SARVAM_API_BASE}/speech-to-text`;
const SAARAS_MODEL = "saaras:v4";
const SAARAS_TIMEOUT_MS = 25_000;

const saarasResponseSchema = z.object({
  request_id: z.string().default(""),
  transcript: z.string().default(""),
  language_code: z.string().nullable().optional().default(null),
  language_probability: z.number().nullable().optional().default(null),
});

export interface TranslateSpeechWithSaarasInput {
  file: Blob;
  filename: string;
  mimeType: string;
  languageCode?: string;
  keyterms?: string[];
}

export async function translateSpeechWithSaaras(
  input: TranslateSpeechWithSaarasInput
): Promise<DictateResult> {
  const formData = new FormData();
  const normalizedBlob = new Blob([await input.file.arrayBuffer()], {
    type: input.mimeType || "audio/webm",
  });

  formData.append("file", normalizedBlob, input.filename || "voice-note.webm");
  formData.append("model", SAARAS_MODEL);
  formData.append("mode", "translate");

  const code =
    !input.languageCode || input.languageCode === "auto"
      ? "unknown"
      : toSarvamLanguageCode(input.languageCode);
  formData.append("language_code", code);

  if (input.keyterms && input.keyterms.length > 0) {
    const cleanTerms = input.keyterms
      .map((raw) => raw.split("=")[0]?.trim())
      .filter((t): t is string => Boolean(t))
      .slice(0, 50);
    if (cleanTerms.length > 0) {
      formData.append("keyterms", JSON.stringify(cleanTerms));
    }
  }

  const headers = getSarvamAuthHeaders();

  let response: Response;
  try {
    response = await fetch(SAARAS_ENDPOINT, {
      method: "POST",
      headers,
      body: formData,
      signal: AbortSignal.timeout(SAARAS_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new SarvamApiError({
        status: 504,
        message: "Saaras v4 timed out. Try a shorter audio clip (under 30s).",
      });
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Saaras v4: ${error.message}`
          : "Could not reach Saaras v4.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Saaras v4 request failed (${response.status}).`
    );
  }

  const rawJson = await response.json();
  const parsed = saarasResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Saaras v4 returned an unexpected response format.",
      details: parsed.error.message,
    });
  }

  const text = parsed.data.transcript.trim();
  return {
    requestId: parsed.data.request_id,
    model: SAARAS_MODEL,
    transcript: text,
    text,
    languageCode: parsed.data.language_code ?? null,
    degraded: null,
    createdAt: new Date().toISOString(),
  };
}
