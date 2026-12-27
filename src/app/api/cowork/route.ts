import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { runCoworkStrategistTurn } from "@/lib/sarvam/cowork";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty.").max(2000),
  conversationId: z.string().max(120).nullable().optional(),
  postIntent: z.enum(["build", "til", "pr", "take"]).optional(),
  cleanedIdea: z.string().max(3500).optional(),
  urlContext: z
    .object({
      url: z.string(),
      title: z.string(),
      description: z.string(),
      headings: z.array(z.string()),
      previewImageDataUrl: z.string().nullable().optional().transform(() => null),
    })
    .nullable()
    .optional(),
});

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
      { error: parsed.error.issues[0]?.message || "Invalid Cowork payload." },
      { status: 400 }
    );
  }

  try {
    const result = await runCoworkStrategistTurn(parsed.data);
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
      { error: "Unexpected Cowork strategist error." },
      { status: 500 }
    );
  }
}
