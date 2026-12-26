import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { toSarvamLanguageCode } from "@/lib/sarvam/languages";
import type { TranslationResult } from "@/types/dispatched";

const TRANSLATE_ENDPOINT = `${SARVAM_API_BASE}/translate`;
const TRANSLATE_TIMEOUT_MS = 20_000;
const MAYURA_MAX_CHARS = 950;
const SARVAM_TRANSLATE_MAX_CHARS = 1850;

const translateResponseSchema = z.object({
  request_id: z.string().default(""),
  translated_text: z.string(),
  source_language_code: z.string().default("auto"),
});

function splitIntoChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  const paragraphs = text.split(/\n{2,}/);
  let current = "";

  for (const para of paragraphs) {
    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) {
      chunks.push(current);
      current = "";
    }
    if (para.length <= maxChars) {
      current = para;
      continue;
    }
    // Split oversized single paragraph by sentence/word boundary.
    let remaining = para;
    while (remaining.length > maxChars) {
      const slice = remaining.slice(0, maxChars);
      let cut = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("\n"), slice.lastIndexOf(" "));
      if (cut < 200) cut = maxChars;
      chunks.push(remaining.slice(0, cut + 1).trim());
      remaining = remaining.slice(cut + 1).trim();
    }
    current = remaining;
  }

  if (current) chunks.push(current);
  return chunks;
}

export async function translateTextWithSarvam(input: {
  text: string;
  targetLanguageCode: string;
  sourceLanguageCode?: string;
}): Promise<TranslationResult> {
  const cleanText = input.text.trim();
  const target = toSarvamLanguageCode(input.targetLanguageCode);
  const source =
    !input.sourceLanguageCode || input.sourceLanguageCode === "auto"
      ? "auto"
      : toSarvamLanguageCode(input.sourceLanguageCode);

  const useMayura = cleanText.length <= MAYURA_MAX_CHARS;
  const model = useMayura ? "mayura:v1" : "sarvam-translate:v1";
  const mode = useMayura ? "modern-colloquial" : "formal";
  const chunks = splitIntoChunks(
    cleanText,
    useMayura ? MAYURA_MAX_CHARS : SARVAM_TRANSLATE_MAX_CHARS
  );

  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  const translatedParts: string[] = [];
  let lastRequestId = "";
  let detectedSource = source;

  for (const chunk of chunks) {
    let response: Response;
    try {
      response = await fetch(TRANSLATE_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: chunk,
          source_language_code: source,
          target_language_code: target,
          model,
          mode,
          numerals_format: "international",
        }),
        signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new SarvamApiError({
          status: 504,
          message: "Sarvam Translate timed out. Try translating a shorter section.",
        });
      }
      throw new SarvamApiError({
        status: 502,
        message:
          error instanceof Error
            ? `Could not reach Sarvam Translate: ${error.message}`
            : "Could not reach Sarvam Translate.",
      });
    }

    if (!response.ok) {
      throw await parseSarvamErrorResponse(
        response,
        `Sarvam Translate request failed (${response.status}).`
      );
    }

    const rawJson = await response.json();
    const parsed = translateResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new SarvamApiError({
        status: 502,
        message: "Sarvam Translate returned an unexpected response format.",
        details: parsed.error.message,
      });
    }

    translatedParts.push(parsed.data.translated_text);
    lastRequestId = parsed.data.request_id;
    detectedSource = parsed.data.source_language_code;
  }

  return {
    translatedText: translatedParts.join("\n\n").trim(),
    sourceLanguageCode: detectedSource,
    targetLanguageCode: target,
    model,
    requestId: lastRequestId,
  };
}
