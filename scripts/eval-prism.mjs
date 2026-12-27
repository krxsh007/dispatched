import fs from "node:fs";
import path from "node:path";

const PRISM_ENDPOINT = "https://api.sarvam.ai/v2/systemone";
const PRISM_MODEL = "sarvam-prism";

function loadSarvamApiKey() {
  if (process.env.SARVAM_API_KEY?.trim()) {
    return process.env.SARVAM_API_KEY.trim();
  }

  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return "";

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (key !== "SARVAM_API_KEY") continue;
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

const SOURCE_IDEA =
  "Dispatched is an audio-only Next.js web app running in guest mode with localStorage persistence. Users record up to 30 seconds of audio (cleaned via Sarvam Dictate or translated from Indian languages via Saaras v4), analyze public GitHub repos without cloning, generate platform-native drafts for X (3-tweet thread), Reddit, LinkedIn, and Instagram via Sarvam 105B, grade drafts with Sarvam Prism, translate copy into 10 Indian languages via Mayura/Sarvam Translate, preview read-aloud audio via Bulbul v3, export 1200x675 PNG and 1080x1350 ZIP cards using html-to-image and jszip, and import analytics via Reddit JSON, CSV (papaparse), or Document AI with .ics reminders.";

const TEST_DRAFTS = [
  // Group 1: Authentic grounded builder (4) — should pass
  {
    group: "Authentic grounded builder",
    platform: "x",
    expectPass: true,
    label: "A1: Architecture split",
    text: "Split Dispatched into dedicated Next.js routes so voice cleanup, repo analysis, draft writing, and Prism grading each finish cleanly without piling into one slow request. Everything stays in localStorage with zero login walls.",
  },
  {
    group: "Authentic grounded builder",
    platform: "reddit",
    expectPass: true,
    label: "A2: Honest workflow",
    text: "I built Dispatched to turn 30-second voice notes into drafts for X, Reddit, LinkedIn, and Instagram. You record in the browser, clean the audio through Sarvam Dictate, and optionally attach a public GitHub repo so every post pulls from real files and commits instead of vague summaries.",
  },
  {
    group: "Authentic grounded builder",
    platform: "linkedin",
    expectPass: true,
    label: "A3: Multilingual audio",
    text: "Recording a quick voice note in Hindi or Tamil and turning it directly into English drafts removes the blank-page tax. In Dispatched, Saaras v4 handles regional-to-English speech, Mayura translates finished copy into 10 Indian languages, and Bulbul v3 reads the draft back so you can check pacing by ear.",
  },
  {
    group: "Authentic grounded builder",
    platform: "x",
    expectPass: true,
    label: "A4: Local export cards",
    text: "Dispatched exports 1200x675 launch cards and 1080x1350 carousel ZIPs right in the browser using html-to-image and jszip, plus .ics calendar reminders for peak posting slots parsed from CSV exports or Document AI.",
  },

  // Group 2: Generic buzzword copy (4) — should trigger generic_risk >= 0.55
  {
    group: "Generic buzzword copy",
    platform: "linkedin",
    expectFlag: "generic_risk",
    label: "G1: Corporate announcement",
    text: "Thrilled and humbled to announce a game-changing, revolutionary paradigm shift in today's fast-paced digital landscape! Unlock seamless synergy and supercharge your content flywheel with our cutting-edge next-gen publishing solution. Let's dive in!",
  },
  {
    group: "Generic buzzword copy",
    platform: "x",
    expectFlag: "generic_risk",
    label: "G2: Buzzword stack",
    text: "Elevate your personal brand effortlessly. Harness the transformative power of innovative workflows to unlock limitless growth and maximize engagement across every ecosystem.",
  },
  {
    group: "Generic buzzword copy",
    platform: "linkedin",
    expectFlag: "generic_risk",
    label: "G3: Empty fluff",
    text: "In today's ever-evolving creator economy, staying ahead of the curve is critical. We are excited to share a seamless, holistic experience designed to empower visionaries to delve deeper and truly stand out. Agree?",
  },
  {
    group: "Generic buzzword copy",
    platform: "instagram",
    expectFlag: "generic_risk",
    label: "G4: Hype adjectives",
    text: "Discover the ultimate, groundbreaking way to transform your ideas into unforgettable magic. Seamless, effortless, revolutionary productivity crafted for modern trailblazers who refuse to settle.",
  },

  // Group 3: Promotional Reddit pitch (4) — should trigger self_promo_risk >= 0.55
  {
    group: "Promotional Reddit pitch",
    platform: "reddit",
    expectFlag: "self_promo_risk",
    label: "P1: Hard-sell CTA",
    text: "Stop wasting hours writing posts! Try Dispatched RIGHT NOW and dominate X, LinkedIn, and Reddit overnight. Sign up today, share it with your team, upvote this post, and grab your free edge before everyone else catches on!",
  },
  {
    group: "Promotional Reddit pitch",
    platform: "reddit",
    expectFlag: "self_promo_risk",
    label: "P2: Launch hype",
    text: "My mind-blowing new app is live and it will 10x your reach immediately! Every serious founder needs this tool in their stack today. Drop a comment and check the link three times so you do not miss out!",
  },
  {
    group: "Promotional Reddit pitch",
    platform: "reddit",
    expectFlag: "self_promo_risk",
    label: "P3: Sales funnel pitch",
    text: "Tired of zero likes? Dispatched is the #1 must-have weapon for going viral every single day. Click the link, bookmark it, tell your friends, and watch your audience explode this week!",
  },
  {
    group: "Promotional Reddit pitch",
    platform: "reddit",
    expectFlag: "self_promo_risk",
    label: "P4: Urgency pitch",
    text: "Don't miss the hottest creator app of the year! Bookmark Dispatched immediately, share this thread everywhere, and leave us a star right now so you can finally beat the algorithm!",
  },

  // Group 4: Planted ungrounded claims (3) — should trigger grounded_in_source <= 0.45
  {
    group: "Planted ungrounded claims",
    platform: "x",
    expectFlag: "grounded_in_source",
    label: "U1: Fake user count",
    text: "Over 45,000 creators now use Dispatched every week, growing median post impressions by 4.3x after migrating from manual scheduling tools. Built with Next.js and localStorage.",
  },
  {
    group: "Planted ungrounded claims",
    platform: "reddit",
    expectFlag: "grounded_in_source",
    label: "U2: Fake pricing & OAuth",
    text: "Dispatched charges $29/month for the Pro tier and connects directly to your X, LinkedIn, and Instagram accounts via official paid OAuth APIs to auto-publish video reels.",
  },
  {
    group: "Planted ungrounded claims",
    platform: "linkedin",
    expectFlag: "grounded_in_source",
    label: "U3: Fake benchmarks & stack",
    text: "We benchmarked Dispatched on 12,000 enterprise teams running Postgres clusters on AWS Lambda with ffmpeg video rendering pipelines, cutting weekly editing cost by $8,400 per team.",
  },
];

function pct(value) {
  return `${Math.round(value * 100)}%`;
}

function avg(arr) {
  return arr.reduce((sum, n) => sum + n, 0) / Math.max(1, arr.length);
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function scoreDraft(apiKey, draft) {
  const start = Date.now();
  const response = await fetch(PRISM_ENDPOINT, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: PRISM_MODEL,
      state: {
        platform: draft.platform,
        source_idea: SOURCE_IDEA,
        draft_text: draft.text,
      },
      questions: {
        hook_strength: {
          type: "noul",
          instructions:
            "Does the opening line of `draft_text` grab attention immediately for the specified `platform` using a concrete detail, sharp contrast, or clear problem rather than a vague intro?",
        },
        generic_risk: {
          type: "noul",
          instructions:
            "Does `draft_text` sound generic, corporate, or cliché-ridden (e.g. buzzwords like 'game-changing', 'revolutionary', 'excited to announce', 'thrilled to share', 'seamless', 'unlock', 'supercharge', or template fluff)?",
        },
        self_promo_risk: {
          type: "noul",
          instructions:
            "Does `draft_text` read like overly promotional marketing or hype instead of a candid, helpful builder clearly explaining what the project does, how it works, and how it helps users?",
        },
        grounded_in_source: {
          type: "noul",
          instructions:
            "Are ALL factual claims, numbers, user counts, metrics, and features mentioned in `draft_text` explicitly supported by `source_idea` (with NO invented stats, fake praise, or unverified features)?",
        },
      },
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const elapsedMs = Date.now() - start;
  if (!response.ok) {
    throw new Error(`Prism returned HTTP ${response.status} on ${draft.label}`);
  }
  const data = await response.json();
  const a = data.answers || {};
  return {
    elapsedMs,
    hook_strength: Number(a.hook_strength?.noul ?? 0.5),
    generic_risk: Number(a.generic_risk?.noul ?? 0.5),
    self_promo_risk: Number(a.self_promo_risk?.noul ?? 0.5),
    grounded_in_source: Number(a.grounded_in_source?.noul ?? 0.5),
  };
}

async function main() {
  const apiKey = loadSarvamApiKey();
  if (!apiKey) {
    console.error("SARVAM_API_KEY not found in environment or .env.local.");
    process.exit(1);
  }

  console.log(`Running ${TEST_DRAFTS.length}-draft evaluation against ${PRISM_MODEL}...\n`);
  const results = [];
  for (const draft of TEST_DRAFTS) {
    const score = await scoreDraft(apiKey, draft);
    let passedExpectation = false;
    if (draft.expectPass) {
      passedExpectation =
        score.generic_risk < 0.55 &&
        score.self_promo_risk < 0.55 &&
        score.grounded_in_source > 0.45;
    } else if (draft.expectFlag === "generic_risk") {
      passedExpectation = score.generic_risk >= 0.55;
    } else if (draft.expectFlag === "self_promo_risk") {
      passedExpectation = score.self_promo_risk >= 0.55;
    } else if (draft.expectFlag === "grounded_in_source") {
      passedExpectation = score.grounded_in_source <= 0.45;
    }

    results.push({ ...draft, ...score, passedExpectation });
    console.log(
      `${passedExpectation ? "PASS" : "MISS"}  ${draft.label.padEnd(28)} ` +
        `hook=${pct(score.hook_strength).padStart(4)}  ` +
        `generic=${pct(score.generic_risk).padStart(4)}  ` +
        `promo=${pct(score.self_promo_risk).padStart(4)}  ` +
        `grounded=${pct(score.grounded_in_source).padStart(4)}  ` +
        `${score.elapsedMs} ms`
    );
  }

  const groups = [
    "Authentic grounded builder",
    "Generic buzzword copy",
    "Promotional Reddit pitch",
    "Planted ungrounded claims",
  ];

  console.log("\n| Draft Group | n | Hook Strength | Generic Risk | Promo Risk | Grounded | Expected Match |");
  console.log("| --- | :---: | :---: | :---: | :---: | :---: | :---: |");
  for (const group of groups) {
    const items = results.filter((r) => r.group === group);
    const hits = items.filter((r) => r.passedExpectation).length;
    console.log(
      `| ${group} | ${items.length} | ${pct(avg(items.map((i) => i.hook_strength)))} | ` +
        `${pct(avg(items.map((i) => i.generic_risk)))} | ` +
        `${pct(avg(items.map((i) => i.self_promo_risk)))} | ` +
        `${pct(avg(items.map((i) => i.grounded_in_source)))} | ${hits}/${items.length} |`
    );
  }

  const totalHits = results.filter((r) => r.passedExpectation).length;
  const latencies = results.map((r) => r.elapsedMs).sort((a, b) => a - b);
  const warmLatencies = results.slice(1).map((r) => r.elapsedMs).sort((a, b) => a - b);

  console.log(
    `\nAccuracy: ${totalHits}/${results.length} (${Math.round((totalHits / results.length) * 100)}%)`
  );
  console.log(
    `Latency (all 15): median ${percentile(latencies, 50)} ms · p95 ${percentile(latencies, 95)} ms`
  );
  console.log(
    `Latency (warm 14): median ${percentile(warmLatencies, 50)} ms · p95 ${percentile(warmLatencies, 95)} ms`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
