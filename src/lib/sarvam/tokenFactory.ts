import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { formatSourceContext } from "@/lib/sarvam/prompts";
import type {
  PlatformKey,
  PostIntent,
  TokenFactoryModel,
  UrlContext,
} from "@/types/dispatched";

const CHAT_ENDPOINT = `${SARVAM_API_BASE}/v2/chat/completions`;
const EMBEDDINGS_ENDPOINT = `${SARVAM_API_BASE}/v2/embeddings`;
const EMBEDDING_MODEL = "embeddinggemma-2";
const TIMEOUT_MS = 35_000;

const chatEnvelopeSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      })
    )
    .min(1),
});

const embeddingsEnvelopeSchema = z.object({
  data: z
    .array(
      z.object({
        embedding: z.array(z.number()),
      })
    )
    .min(2),
});

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function captionScreenshotWithTokenFactory(
  imageDataUrl: string,
  contextHint?: string
): Promise<{ caption: string; model: string }> {
  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  let response: Response;
  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "gemma4",
        reasoning_effort: "none",
        max_tokens: 120,
        temperature: 0.2,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Write one crisp, factual sentence (max 140 chars) describing what this tech screenshot shows so it can ground a social post. Focus on visible UI, code, terminal output, diagram, or metrics.${contextHint ? ` Context: ${contextHint.slice(0, 120)}` : ""} Return plain text only.`,
              },
              {
                type: "image_url",
                image_url: { url: imageDataUrl },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new SarvamApiError({
      status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502,
      message: "Token Factory timed out while captioning the screenshot.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Token Factory vision caption failed (${response.status}).`
    );
  }

  const parsed = chatEnvelopeSchema.safeParse(await response.json());
  const caption = parsed.success
    ? parsed.data.choices[0]?.message?.content?.replace(/^["']|["']$/g, "").trim()
    : "";

  if (!caption) {
    throw new SarvamApiError({
      status: 502,
      message: "Token Factory returned an empty screenshot caption.",
    });
  }

  return {
    caption: caption.slice(0, 180),
    model: parsed.success ? parsed.data.model || "gemma4" : "gemma4",
  };
}

export async function generateSecondOpinionWithTokenFactory(input: {
  model: TokenFactoryModel;
  platform: PlatformKey;
  currentDraft: string;
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  postIntent?: PostIntent;
}): Promise<{ text: string; model: string }> {
  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  const sourceBlock = formatSourceContext({
    cleanedIdea: input.cleanedIdea,
    urlContext: input.urlContext,
  });

  const platformNote: Record<PlatformKey, string> = {
    x: "Write one punchy X post under 265 characters. Zero hashtags.",
    reddit:
      "Write a grounded, zero-hype Reddit body (2 short paragraphs) focused on what it does and how it helps developers.",
    linkedin:
      "Write a crisp LinkedIn post (90–160 words) whose first 180 characters form a complete hook. No engagement-bait.",
    instagram:
      "Write a crisp Instagram caption under 240 characters (max 2 subtle hashtags or none).",
  };

  let response: Response;
  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: input.model,
        reasoning_effort: "none",
        max_tokens: 450,
        temperature: 0.65,
        messages: [
          {
            role: "system",
            content:
              "You are a sharp technical editor. Rewrite the draft with fresher phrasing and tighter rhythm. Keep 100% of claims grounded in the source. Do NOT invent numbers, trade-offs, or roadmap fluff. Return plain text only.",
          },
          {
            role: "user",
            content: `${sourceBlock ? `${sourceBlock}\n\n` : ""}Post intent: ${input.postIntent ?? "build"}\nTask: ${platformNote[input.platform]}\n\nCurrent draft:\n${input.currentDraft.trim().slice(0, 2200)}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new SarvamApiError({
      status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502,
      message: "Token Factory timed out while generating a second opinion.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Token Factory request failed (${response.status}).`
    );
  }

  const parsed = chatEnvelopeSchema.safeParse(await response.json());
  const text = parsed.success
    ? parsed.data.choices[0]?.message?.content?.trim()
    : "";

  if (!text) {
    throw new SarvamApiError({
      status: 502,
      message: "Token Factory returned an empty second opinion.",
    });
  }

  return {
    text,
    model: parsed.success ? parsed.data.model || input.model : input.model,
  };
}

export async function computeSemanticTopicAlignment(
  draftText: string,
  referenceTexts: string[]
): Promise<{ alignmentPercent: number; model: string; matches: Array<{ text: string; scorePercent: number }> }> {
  const cleanedRefs = referenceTexts.map((t) => t.trim()).filter(Boolean).slice(0, 6);
  if (cleanedRefs.length === 0) {
    throw new SarvamApiError({
      status: 400,
      message: "Provide at least one reference topic or past post.",
    });
  }

  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  let response: Response;
  try {
    response = await fetch(EMBEDDINGS_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: [draftText.trim().slice(0, 1500), ...cleanedRefs],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new SarvamApiError({
      status: 502,
      message: "Could not reach Token Factory embeddings endpoint.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Token Factory embeddings failed (${response.status}).`
    );
  }

  const parsed = embeddingsEnvelopeSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Token Factory returned an unexpected embeddings envelope.",
    });
  }

  const draftVec = parsed.data.data[0].embedding;
  const matches = cleanedRefs.map((text, idx) => {
    const vec = parsed.data.data[idx + 1]?.embedding ?? [];
    const sim = Math.max(0, Math.min(1, cosineSimilarity(draftVec, vec)));
    return { text, scorePercent: Math.round(sim * 100) };
  });
  matches.sort((a, b) => b.scorePercent - a.scorePercent);

  return {
    alignmentPercent: matches[0]?.scorePercent ?? 0,
    model: EMBEDDING_MODEL,
    matches,
  };
}
