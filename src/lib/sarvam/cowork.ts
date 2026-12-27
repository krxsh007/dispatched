import { randomUUID } from "node:crypto";
import { SarvamApiError, SarvamConfigError } from "@/lib/sarvam/client";
import { formatSourceContext } from "@/lib/sarvam/prompts";
import type { PostIntent, UrlContext } from "@/types/dispatched";

const COWORK_BASE_URL = "https://chat.sarvamclaw.sarvam.ai";
const AGENT_NAME = "dispatched-strategist";
const POLL_INTERVAL_MS = 900;
const MAX_POLL_MS = 40_000;

let cachedAgentId: string | null = null;

function getCoworkHeaders(): Record<string, string> {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    throw new SarvamConfigError(
      "SARVAM_API_KEY is not configured on the server."
    );
  }
  return {
    Authorization: `Bearer ${apiKey}`,
    "X-Panja-Origin": "managed_agents",
    "Content-Type": "application/json",
  };
}

interface CoworkAgentSummary {
  id?: string;
  name?: string;
  deployState?: string;
  liveVersion?: number | null;
}

interface CoworkMessagePart {
  type?: string;
  text?: string;
  state?: string;
}

interface CoworkMessage {
  id?: string;
  role?: string;
  parts?: CoworkMessagePart[];
}

function extractAssistantText(msg: CoworkMessage | undefined): string {
  if (!msg?.parts || !Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter((p) => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text!.trim())
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

async function ensureStrategistAgent(headers: Record<string, string>): Promise<string> {
  if (cachedAgentId) return cachedAgentId;

  // Reuse an existing deployed strategist agent in the workspace if present.
  const listRes = await fetch(`${COWORK_BASE_URL}/v2/agents?limit=50&offset=0`, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (listRes.ok) {
    const listJson = (await listRes.json()) as { data?: CoworkAgentSummary[] };
    const found = (listJson.data ?? []).find((a) => a.name === AGENT_NAME && a.id);
    if (found?.id) {
      if (found.deployState !== "live" && !found.liveVersion) {
        await fetch(`${COWORK_BASE_URL}/v2/agents/${found.id}/versions`, {
          method: "POST",
          headers,
          body: JSON.stringify({ note: "Initial release" }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => {});
        await fetch(`${COWORK_BASE_URL}/v2/agents/${found.id}/deploy`, {
          method: "POST",
          headers,
          body: JSON.stringify({ version: 1 }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => {});
      }
      cachedAgentId = found.id;
      return found.id;
    }
  }

  // Otherwise create, snapshot version 1, and deploy it.
  const createRes = await fetch(`${COWORK_BASE_URL}/v2/agents`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: AGENT_NAME,
      description: "Tech content strategist for Dispatched",
      instructions:
        "You are a crisp, practical tech content strategist helping developers turn builds, TIL notes, merged PRs, and engineering observations into sharp posts. Stay grounded in the context provided, never invent metrics, avoid generic buzzwords, and keep replies concise and immediately usable.",
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!createRes.ok) {
    throw new SarvamApiError({
      status: createRes.status,
      message: `Cowork agent setup failed (${createRes.status}).`,
    });
  }

  const created = (await createRes.json()) as { id?: string };
  if (!created.id) {
    throw new SarvamApiError({
      status: 502,
      message: "Cowork did not return an agent ID.",
    });
  }

  await fetch(`${COWORK_BASE_URL}/v2/agents/${created.id}/versions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ note: "Initial release" }),
    signal: AbortSignal.timeout(10_000),
  });

  const deployRes = await fetch(`${COWORK_BASE_URL}/v2/agents/${created.id}/deploy`, {
    method: "POST",
    headers,
    body: JSON.stringify({ version: 1 }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!deployRes.ok) {
    throw new SarvamApiError({
      status: deployRes.status,
      message: `Cowork agent deployment failed (${deployRes.status}).`,
    });
  }

  cachedAgentId = created.id;
  return created.id;
}

export async function runCoworkStrategistTurn(input: {
  message: string;
  conversationId?: string | null;
  postIntent?: PostIntent;
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
}): Promise<{
  reply: string;
  conversationId: string;
  agentId: string;
  model: string;
}> {
  const headers = getCoworkHeaders();

  let agentId: string;
  let conversationId = input.conversationId?.trim() || "";
  try {
    agentId = await ensureStrategistAgent(headers);

    if (!conversationId) {
      const convRes = await fetch(`${COWORK_BASE_URL}/v1/conversations`, {
        method: "POST",
        headers,
        body: JSON.stringify({ agentId }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!convRes.ok) {
        throw new SarvamApiError({
          status: convRes.status,
          message: `Could not start Cowork session (${convRes.status}).`,
        });
      }
      const convJson = (await convRes.json()) as { id?: string };
      conversationId = convJson.id || "";
      if (!conversationId) {
        throw new SarvamApiError({
          status: 502,
          message: "Cowork did not return a conversation ID.",
        });
      }
    }

    const contextBlock = !input.conversationId
      ? formatSourceContext({
          cleanedIdea: input.cleanedIdea,
          urlContext: input.urlContext,
        })
      : "";

    const composedPrompt = contextBlock
      ? `Post intent: ${input.postIntent ?? "build"}\n\n${contextBlock}\n\nRequest:\n${input.message.trim()}`
      : input.message.trim();

    const respRes = await fetch(`${COWORK_BASE_URL}/v1/responses`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: conversationId,
        stream: false,
        message: {
          id: randomUUID(),
          role: "user",
          parts: [{ type: "text", text: composedPrompt.slice(0, 6000) }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!respRes.ok) {
      throw new SarvamApiError({
        status: respRes.status,
        message: `Cowork turn failed (${respRes.status}).`,
      });
    }

    const respJson = (await respRes.json()) as { responseId?: string };
    const targetResponseId = respJson.responseId;

    const deadline = Date.now() + MAX_POLL_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));

      const msgRes = await fetch(
        `${COWORK_BASE_URL}/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!msgRes.ok) continue;

      const msgJson = (await msgRes.json()) as { data?: CoworkMessage[] };
      const messages = Array.isArray(msgJson.data) ? msgJson.data : [];
      const assistantMsg = targetResponseId
        ? messages.find((m) => m.id === targetResponseId)
        : [...messages].reverse().find((m) => m.role === "assistant");

      if (!assistantMsg?.parts) continue;
      const textParts = assistantMsg.parts.filter((p) => p.type === "text");
      const allDone =
        textParts.length > 0 && textParts.every((p) => !p.state || p.state === "done");

      if (allDone) {
        const reply = extractAssistantText(assistantMsg);
        if (reply) {
          return {
            reply,
            conversationId,
            agentId,
            model: "sarvam-cowork",
          };
        }
      }
    }

    throw new SarvamApiError({
      status: 504,
      message: "Cowork strategist took too long to reply. Please try again.",
    });
  } catch (error) {
    if (error instanceof SarvamConfigError || error instanceof SarvamApiError) {
      throw error;
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Sarvam Cowork: ${error.message}`
          : "Could not reach Sarvam Cowork.",
    });
  }
}
