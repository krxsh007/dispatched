import { z } from "zod";
import {
  SARVAM_API_BASE,
  SarvamApiError,
  getSarvamAuthHeaders,
  parseSarvamErrorResponse,
} from "@/lib/sarvam/client";
import type {
  PlatformKey,
  PrismFlag,
  PrismGrade,
  PrismLineIssue,
  UrlContext,
} from "@/types/dispatched";

const PRISM_ENDPOINT = `${SARVAM_API_BASE}/v2/systemone`;
const PRISM_MODEL = "sarvam-prism";
const PRISM_TIMEOUT_MS = 25_000;
const MAX_CHECKED_LINES = 5;

const prismResponseSchema = z.object({
  model: z.string().default(PRISM_MODEL),
  answers: z.record(
    z.object({
      noul: z.number().optional(),
      choice: z.string().optional(),
      score: z.number().optional(),
      probabilities: z.record(z.number()).optional(),
    })
  ),
});

export interface GradeDraftInput {
  platform: PlatformKey;
  draftText: string;
  lines?: string[];
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  historicalTopTopics?: string[];
}

function clampProb(value: number | undefined, fallback = 0.5): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function summarizeContext(urlContext?: UrlContext | null): string {
  if (!urlContext) return "";
  const parts: string[] = [`URL: ${urlContext.url}`, `Title: ${urlContext.title}`];
  if (urlContext.description) parts.push(`Description: ${urlContext.description}`);
  if (urlContext.activityBreakdown) {
    const a = urlContext.activityBreakdown;
    parts.push(`GitHub ${a.kind.toUpperCase()}: ${a.fullName}${a.number ? ` #${a.number}` : ""}${a.sha ? ` @${a.sha}` : ""} — ${a.title}`);
    if (a.state) parts.push(`State: ${a.state}`);
    if (typeof a.additions === "number" || typeof a.deletions === "number") {
      parts.push(`Diff: +${a.additions ?? 0}/-${a.deletions ?? 0} (${a.changedFilesCount ?? a.changedFiles.length} files)`);
    }
    if (a.changedFiles.length > 0) parts.push(`Files: ${a.changedFiles.slice(0, 15).join(", ")}`);
    if (a.bodyExcerpt) parts.push(`Description: ${a.bodyExcerpt.slice(0, 1200)}`);
  } else if (urlContext.repoBreakdown) {
    const r = urlContext.repoBreakdown;
    if (r.languages.length > 0) {
      parts.push(`Languages: ${r.languages.map((l) => `${l.name} ${l.percent}%`).join(", ")}`);
    }
    if (r.dependencies.length > 0) {
      parts.push(`Dependencies: ${r.dependencies.slice(0, 15).join(", ")}`);
    }
    if (r.fileTree.length > 0) {
      parts.push(`Files: ${r.fileTree.slice(0, 25).join(", ")}`);
    }
    if (r.recentCommits.length > 0) {
      parts.push(`Commits: ${r.recentCommits.join(" | ")}`);
    }
    if (r.readmeExcerpt) {
      parts.push(`README: ${r.readmeExcerpt.slice(0, 1400)}`);
    }
  } else {
    if (urlContext.headings.length > 0) {
      parts.push(`Headings: ${urlContext.headings.join(" | ")}`);
    }
    if (urlContext.bodyExcerpt?.trim()) {
      parts.push(`Excerpt: ${urlContext.bodyExcerpt.trim().slice(0, 1000)}`);
    }
  }
  return parts.join("\n");
}

export async function gradeDraftWithPrism(
  input: GradeDraftInput
): Promise<PrismGrade> {
  const checkedLines = (input.lines ?? [])
    .map((line) => line.trim())
    .filter((line) => line.length >= 12)
    .slice(0, MAX_CHECKED_LINES);

  const sourceContext = summarizeContext(input.urlContext);
  const hasSource = Boolean(input.cleanedIdea?.trim() || sourceContext);

  const statePayload = {
    platform: input.platform,
    source_idea: (input.cleanedIdea ?? "").trim().slice(0, 2500),
    linked_context: sourceContext.slice(0, 2500),
    historical_top_topics: (input.historicalTopTopics ?? []).slice(0, 8),
    draft_text: input.draftText.trim().slice(0, 4000),
    lines: checkedLines,
  };

  const questions: Record<string, { type: "noul"; instructions: string }> = {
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
    topic_alignment: {
      type: "noul",
      instructions:
        input.historicalTopTopics && input.historicalTopTopics.length > 0
          ? "Does `draft_text` stay focused and align strongly with `historical_top_topics` and the core `source_idea`?"
          : "Does `draft_text` stay tightly focused on a single concrete topic and takeaway from `source_idea` or `linked_context`?",
    },
    grounded_in_source: {
      type: "noul",
      instructions: hasSource
        ? "Are ALL factual claims, numbers, user counts, metrics, and features mentioned in `draft_text` explicitly supported by `source_idea` or `linked_context` (with NO invented stats, fake praise, or unverified features)?"
        : "Does `draft_text` avoid inventing specific unverifiable metrics, user counts, or fake testimonials?",
    },
  };

  checkedLines.forEach((_, idx) => {
    questions[`line_issue_${idx}`] = {
      type: "noul",
      instructions: `Does \`lines[${idx}]\` contain either (a) generic buzzwords/hype, (b) overly promotional phrasing, OR (c) a specific claim/number/feature NOT supported by \`source_idea\` or \`linked_context\`?`,
    };
  });

  const headers: HeadersInit = {
    ...getSarvamAuthHeaders(),
    "Content-Type": "application/json",
  };

  let response: Response;
  try {
    response = await fetch(PRISM_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: PRISM_MODEL,
        state: statePayload,
        questions,
      }),
      signal: AbortSignal.timeout(PRISM_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new SarvamApiError({
        status: 504,
        message: "Sarvam Prism timed out while grading this draft.",
      });
    }
    throw new SarvamApiError({
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach Sarvam Prism: ${error.message}`
          : "Could not reach Sarvam Prism.",
    });
  }

  if (!response.ok) {
    throw await parseSarvamErrorResponse(
      response,
      `Sarvam Prism request failed (${response.status}).`
    );
  }

  const rawJson = await response.json();
  const parsed = prismResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new SarvamApiError({
      status: 502,
      message: "Sarvam Prism returned an unexpected response format.",
      details: parsed.error.message,
    });
  }

  const answers = parsed.data.answers;
  const hookStrength = clampProb(answers.hook_strength?.noul, 0.5);
  const genericRisk = clampProb(answers.generic_risk?.noul, 0.2);
  const selfPromoRisk = clampProb(answers.self_promo_risk?.noul, 0.2);
  const topicAlignment = clampProb(answers.topic_alignment?.noul, 0.7);
  const groundedInSource = clampProb(answers.grounded_in_source?.noul, 0.8);

  const lineIssues: PrismLineIssue[] = [];
  checkedLines.forEach((text, index) => {
    const risk = clampProb(answers[`line_issue_${index}`]?.noul, 0);
    if (risk >= 0.55) {
      lineIssues.push({ index, text, risk });
    }
  });

  const flags: PrismFlag[] = [];
  if (hookStrength < 0.65) {
    flags.push({
      id: "hook",
      metric: "hookStrength",
      severity: hookStrength < 0.4 ? "risk" : "warn",
      message:
        "Opening hook is soft — lead with a concrete detail, result, or sharp tension.",
    });
  }
  if (genericRisk >= 0.45) {
    flags.push({
      id: "generic",
      metric: "genericRisk",
      severity: genericRisk >= 0.7 ? "risk" : "warn",
      message:
        "Generic buzzwords or template phrasing detected — swap for plain, specific language.",
    });
  }
  const promoThreshold = input.platform === "reddit" ? 0.4 : 0.55;
  if (selfPromoRisk >= promoThreshold) {
    flags.push({
      id: "promo",
      metric: "selfPromoRisk",
      severity: selfPromoRisk >= promoThreshold + 0.25 ? "risk" : "warn",
      message:
        input.platform === "reddit"
          ? "Too promotional for Reddit — add honest trade-offs, architecture details, or remove salesy framing."
          : "Reads overly promotional — ground it in what you built and learned.",
    });
  }
  if (groundedInSource < 0.72) {
    flags.push({
      id: "grounded",
      metric: "groundedInSource",
      severity: "risk",
      message:
        "Possible ungrounded claim — remove any number, user count, or feature not present in your voice note or repo.",
    });
  }
  if (topicAlignment < 0.55) {
    flags.push({
      id: "topic",
      metric: "topicAlignment",
      severity: "warn",
      message:
        "Drifts from the core topic — tighten the draft around one clear takeaway.",
    });
  }

  return {
    platform: input.platform,
    model: parsed.data.model,
    hookStrength,
    genericRisk,
    selfPromoRisk,
    topicAlignment,
    groundedInSource,
    flags,
    lineIssues: lineIssues.sort((a, b) => b.risk - a.risk),
    gradedAt: new Date().toISOString(),
  };
}
