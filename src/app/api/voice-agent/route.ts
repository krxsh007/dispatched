import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import {
  compileVoiceAgentInterview,
  runVoiceAgentTurn,
} from "@/lib/sarvam/voiceAgent";

export const runtime = "nodejs";
export const maxDuration = 45;

const turnSchema = z.object({
  role: z.enum(["assistant", "user"]),
  text: z.string().min(1).max(2000),
  createdAt: z.string().default(() => new Date().toISOString()),
});

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("turn"),
    postIntent: z.enum(["build", "til", "pr", "take"]).default("build"),
    history: z.array(turnSchema).max(20).default([]),
    userMessage: z.string().trim().min(1).max(1200),
    languageCode: z.string().max(16).optional(),
    speakReply: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("compile"),
    postIntent: z.enum(["build", "til", "pr", "take"]).default("build"),
    history: z.array(turnSchema).min(1).max(20),
  }),
]);

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Voice Agent payload." },
      { status: 400 }
    );
  }

  try {
    if (parsed.data.action === "compile") {
      const result = await compileVoiceAgentInterview({
        postIntent: parsed.data.postIntent,
        history: parsed.data.history,
      });
      return NextResponse.json(result, { status: 200 });
    }

    const result = await runVoiceAgentTurn({
      postIntent: parsed.data.postIntent,
      history: parsed.data.history,
      userMessage: parsed.data.userMessage,
      languageCode: parsed.data.languageCode,
      speakReply: parsed.data.speakReply,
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
      { error: "Unexpected Voice Agent error." },
      { status: 500 }
    );
  }
}
