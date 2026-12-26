import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { toDictateLanguageCode } from "@/lib/sarvam/languages";
import type { DictateMode, DictateResult } from "@/types/dispatched";

const DICTATE_ENDPOINT = `${SARVAM_API_BASE}/v2/dictate`;
const DICTATE_TIMEOUT_MS = 25_000;

const dictateResponseSchema = z.object({
  request_id: z.string().default(""),
  model: z.string().default("dictate"),
  transcript: z.string().default(""),
  text: z.string().default(""),
  language_code: z.string().nullable().optional().default(null),
  degraded: z.string().nullable().optional().default(null),
});

export interface TranscribeWithDictateInput {
  file: Blob;
  filename: string;
  mimeType: string;
  languageCode?: string;
  mode?: DictateMode;
  vocabulary?: string[];
}

export interface VocabularyEntry {
  word: string;
  sounds_like?: string[];
}

/**
 * Parses both plain terms ("Sarvam") and phonetic hint syntax ("Dispatched = Dispatch, Despatch").
 */
export function sanitizeVocabulary(terms?: string[]): VocabularyEntry[] {
  if (!terms || terms.length === 0) return [];
  const seen = new Map<string, VocabularyEntry>();

  for (const raw of terms) {
    const cleaned = raw.trim();
    if (!cleaned) continue;

    const eqIndex = cleaned.indexOf("=");
    const word = (eqIndex === -1 ? cleaned : cleaned.slice(0, eqIndex)).trim().slice(0, 80);
    if (!word) continue;

    const hints =
      eqIndex === -1
        ? []
        : cleaned
            .slice(eqIndex + 1)
            .split(/[;|]/)
            .map((h) => h.trim().slice(0, 80))
            .filter((h) => h.length > 0 && h.toLowerCase() !== word.toLowerCase());

    const key = word.toLowerCase();
    const existing = seen.get(key);
    if (existing) {
      if (hints.length > 0) {
        const merged = new Set([...(existing.sounds_like ?? []), ...hints]);
        existing.sounds_like = Array.from(merged).slice(0, 8);
      }
      continue;
    }

    const entry: VocabularyEntry = { word };
    if (hints.length > 0) {
      entry.sounds_like = Array.from(new Set(hints)).slice(0, 8);
    }
    seen.set(key, entry);
    if (seen.size >= 50) break;
  }

  return Array.from(seen.values());
}

export async function transcribeWithDictate(
  input: TranscribeWithDictateInput
): Promise<DictateResult> {
  const formData = new FormData();
  const normalizedBlob = new Blob([await input.file.arrayBuffer()], {
    type: input.mimeType || "audio/webm",
  });

  formData.append("file", normalizedBlob, input.filename || "voice-note.webm");
  formData.append("language_code", toDictateLanguageCode(input.languageCode || "auto"));
  formData.append("mode", input.mode || "transcribe");

  const vocabItems = sanitizeVocabulary(input.vocabulary);
  if (vocabItems.length > 0) {
    formData.append("vocabulary", JSON.stringify(vocabItems));
  }

  const headers = getSarvamAuthHeaders();

  let response: Response;
  try {
    response = await fetch(DICTATE_ENDPOINT, {
      method: "POST",
      headers,
      body: formData,
      signal: AbortSignal.timeout(DICTATE_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new SarvamApiError({
        status: 504,
        message: "Sarvam Dictate timed out. Try a shorter clip (under 30 seconds).",
      });
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Sarvam Dictate: ${error.message}`
          : "Could not reach Sarvam Dictate.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Sarvam Dictate request failed (${response.status}).`
    );
  }

  const rawJson = await response.json();
  const parsed = dictateResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam Dictate returned an unexpected response format.",
      details: parsed.error.message,
    });
  }

  const data = parsed.data;
  const cleanedText = data.text.trim() || data.transcript.trim();

  return {
    requestId: data.request_id,
    model: data.model,
    transcript: data.transcript.trim(),
    text: cleanedText,
    languageCode: data.language_code ?? null,
    degraded: data.degraded ?? null,
    createdAt: new Date().toISOString(),
  };
}
