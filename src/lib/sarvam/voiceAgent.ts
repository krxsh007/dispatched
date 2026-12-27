import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import { synthesizeWithBulbul } from "@/lib/sarvam/tts";
import type { PostIntent, VoiceAgentTurn } from "@/types/dispatched";

const CHAT_ENDPOINT = `${SARVAM_API_BASE}/v2/chat/completions`;
const VOICE_AGENT_MODEL = "sarvam-105b-conversations";
const TIMEOUT_MS = 30_000;

const chatSchema = z.object({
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

const INTENT_INTERVIEW_FOCUS: Record<PostIntent, string> = {
  build: "what they built, who it helps, and the coolest concrete technical detail",
  til: "what new concept clicked, a quick concrete example, and why another dev would care",
  pr: "what bug or problem existed, the exact code/PR change, and how much cleaner or faster it made things",
  take: "their core engineering observation and one real example from their work that backs it up",
};

async function callConversationalModel(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  maxTokens: number,
  temperature: number
): Promise<{ text: string; model: string }> {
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
        model: VOICE_AGENT_MODEL,
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new SarvamApiError({
      status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502,
      message: "Voice Agent timed out while responding.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Voice Agent request failed (${response.status}).`
    );
  }

  const parsed = chatSchema.safeParse(await response.json());
  const text = parsed.success
    ? parsed.data.choices[0]?.message?.content?.trim()
    : "";

  if (!text) {
    throw new SarvamApiError({
      status: 502,
      message: "Voice Agent returned an empty reply.",
    });
  }

  return {
    text,
    model: parsed.success ? parsed.data.model || VOICE_AGENT_MODEL : VOICE_AGENT_MODEL,
  };
}

export async function runVoiceAgentTurn(input: {
  postIntent: PostIntent;
  history: VoiceAgentTurn[];
  userMessage: string;
  languageCode?: string;
  speakReply?: boolean;
}): Promise<{
  reply: string;
  model: string;
  audioBase64: string | null;
  mimeType: string;
}> {
  const systemPrompt = `You are a crisp, friendly voice interviewer helping a developer talk through a tech post (${input.postIntent.toUpperCase()}). Focus on: ${INTENT_INTERVIEW_FOCUS[input.postIntent]}. Ask EXACTLY one short, natural spoken follow-up question (under 30 words). No bullet points, no markdown, no hype.`;

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt },
    ...input.history.slice(-8).map((t) => ({ role: t.role, content: t.text })),
    { role: "user", content: input.userMessage.trim().slice(0, 1200) },
  ];

  const { text, model } = await callConversationalModel(messages, 90, 0.55);

  let audioBase64: string | null = null;
  if (input.speakReply !== false) {
    try {
      const tts = await synthesizeWithBulbul({
        text: text.slice(0, 400),
        languageCode: input.languageCode || "en-IN",
      });
      audioBase64 = tts.audioBase64;
    } catch {
      // Text reply still succeeds cleanly even if TTS synthesis fails.
      audioBase64 = null;
    }
  }

  return {
    reply: text,
    model,
    audioBase64,
    mimeType: "audio/wav",
  };
}

export async function compileVoiceAgentInterview(input: {
  postIntent: PostIntent;
  history: VoiceAgentTurn[];
}): Promise<{ idea: string; model: string }> {
  const transcript = input.history
    .map((t) => `${t.role === "user" ? "Developer" : "Interviewer"}: ${t.text}`)
    .join("\n");

  const { text, model } = await callConversationalModel(
    [
      {
        role: "system",
        content:
          "Synthesize ONLY the developer's actual statements into a crisp, grounded first-person source note (80–140 words) ready to generate social posts. Preserve every concrete technical fact. Never invent metrics or features. Return plain prose only.",
      },
      {
        role: "user",
        content: `Post intent: ${input.postIntent}\n\nInterview transcript:\n${transcript}`,
      },
    ],
    260,
    0.35
  );

  return { idea: text, model };
}
