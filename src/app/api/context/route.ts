import { NextResponse } from "next/server";
import { z } from "zod";
import { UrlContextError, fetchUrlContext } from "@/lib/context/url";

export const runtime = "nodejs";

const requestSchema = z.object({
  url: z.string().trim().min(1, "Enter a website or app URL.").max(2048),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Expected { url }." },
      { status: 400 }
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter a valid URL." },
      { status: 400 }
    );
  }

  try {
    const context = await fetchUrlContext(parsed.data.url);
    return NextResponse.json(context, { status: 200 });
  } catch (error) {
    if (error instanceof UrlContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Unexpected error while fetching site metadata." },
      { status: 500 }
    );
  }
}
