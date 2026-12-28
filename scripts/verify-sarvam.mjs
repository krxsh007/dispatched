import fs from "node:fs";
import path from "node:path";

const SARVAM_BASE = "https://api.sarvam.ai";
const COWORK_BASE = "https://chat.sarvamclaw.sarvam.ai";

function loadSarvamApiKey() {
  if (process.env.SARVAM_API_KEY?.trim()) {
    return process.env.SARVAM_API_KEY.trim();
  }
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return "";

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    if (trimmed.slice(0, eqIdx).trim() !== "SARVAM_API_KEY") continue;
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1).trim();
    }
    return value;
  }
  return "";
}

async function probe(name, url, init) {
  const start = Date.now();
  try {
    const res = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(20_000),
    });
    const ms = Date.now() - start;
    await res.text().catch(() => "");
    return {
      name,
      status: res.status,
      ok: res.ok,
      ms,
    };
  } catch (err) {
    return {
      name,
      status: "ERR",
      ok: false,
      ms: Date.now() - start,
      note: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main() {
  const key = loadSarvamApiKey();
  if (!key) {
    console.error("SARVAM_API_KEY not found in environment or .env.local.");
    process.exit(1);
  }

  const jsonHeaders = {
    "api-subscription-key": key,
    "Content-Type": "application/json",
  };
  const authHeaders = {
    "api-subscription-key": key,
  };

  const checks = await Promise.all([
    probe("Token Factory · /v2/models", `${SARVAM_BASE}/v2/models`, {
      method: "GET",
      headers: authHeaders,
    }),
    probe("Sarvam 105B · /v2/chat/completions", `${SARVAM_BASE}/v2/chat/completions`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        model: "sarvam-105b",
        reasoning_effort: "none",
        max_tokens: 16,
        messages: [{ role: "user", content: "Reply with OK" }],
      }),
    }),
    probe("Token Factory Vision · gemma4", `${SARVAM_BASE}/v2/chat/completions`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        model: "gemma4",
        reasoning_effort: "none",
        max_tokens: 16,
        messages: [{ role: "user", content: "Reply with OK" }],
      }),
    }),
    probe("Token Factory Embeddings · embeddinggemma-2", `${SARVAM_BASE}/v2/embeddings`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        model: "embeddinggemma-2",
        input: ["voice notes for devs"],
      }),
    }),
    probe("Voice Agents · sarvam-105b-conversations", `${SARVAM_BASE}/v2/chat/completions`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        model: "sarvam-105b-conversations",
        max_tokens: 24,
        messages: [{ role: "user", content: "Ask one short question about a PR." }],
      }),
    }),
    probe("Sarvam Prism · /v2/systemone", `${SARVAM_BASE}/v2/systemone`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        model: "sarvam-prism",
        state: { draft: "Split voice capture and grading into separate routes." },
        questions: {
          hook: { type: "noul", instructions: "Is this opening concrete?" },
        },
      }),
    }),
    probe("Mayura / Translate · /translate", `${SARVAM_BASE}/translate`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        input: "Ship sharp posts.",
        source_language_code: "en-IN",
        target_language_code: "hi-IN",
        model: "mayura:v1",
      }),
    }),
    probe("Bulbul v3 · /text-to-speech", `${SARVAM_BASE}/text-to-speech`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        text: "Dispatched ready.",
        language_code: "en-IN",
        model: "bulbul:v3",
        speaker: "shubh",
      }),
    }),
    probe("Content Studio · /voices", `${SARVAM_BASE}/voices?limit=2`, {
      method: "GET",
      headers: authHeaders,
    }),
    probe("Cowork · /v2/agents", `${COWORK_BASE}/v2/agents?limit=5&offset=0`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        "X-Panja-Origin": "managed_agents",
      },
    }),
  ]);

  console.log("| Sarvam Check | HTTP | Latency | Status |");
  console.log("| --- | :---: | :---: | :---: |");
  for (const row of checks) {
    console.log(
      `| ${row.name} | ${row.status} | ${row.ms} ms | ${row.ok ? "PASS" : "FAIL"} |`
    );
  }

  const failed = checks.filter((c) => !c.ok);
  console.log(`\nPassed: ${checks.length - failed.length}/${checks.length}`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
