import type {
  MediaAttachment,
  PlatformKey,
  PostIntent,
  UrlContext,
} from "@/types/dispatched";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const POST_INTENT_GUIDES: Record<PostIntent, { label: string; guide: string }> = {
  build: {
    label: "Build / Ship",
    guide:
      "Focus on what the project or feature does, how it works under the hood, and how it helps the user.",
  },
  til: {
    label: "TIL / Learning",
    guide:
      "Frame as a crisp 'Today I learned' / concept breakdown: what clicked, the mental model or concrete example from the source, and why it helps other developers.",
  },
  pr: {
    label: "Merged PR / Bug Fix",
    guide:
      "Frame around the merged change or bug fix: the problem or symptom, the exact fix/code change visible in the source, and the concrete improvement for users or maintainability.",
  },
  take: {
    label: "Tech Take / Breakdown",
    guide:
      "Frame as a sharp, grounded engineering observation or breakdown backed directly by specifics in the source — zero hot-take clickbait.",
  },
};

const EDITORIAL_RULES = `You are the editor of Dispatched, a minimal publishing desk for builders and creators.

Strict rules:
1. ZERO invented claims: never invent user counts, benchmarks, metrics, pricing, customer quotes, or features that are not explicitly stated in the provided voice note, screenshot captions, website metadata, or GitHub codebase breakdown. NEVER guess what a product does, its storage model, tech stack, or features from its name, title, or URL alone.
2. ZERO corporate clichés: avoid generic buzzwords such as "game-changing", "revolutionary", "excited to announce", "thrilled to share", "seamless", "unlock", "supercharge", "delve", "elevate", "cutting-edge", "harness", "landscape", "in today's fast-paced world", or "let's dive in".
3. Write like a real builder sharing concrete work: plain verbs, specific technical details from the source, crisp rhythm, and a clear focus on what the project does and how it helps the user. Do NOT mention trade-offs, limitations, missing features, or upcoming/planned roadmap items.
4. Return ONLY valid JSON matching the exact requested schema — no markdown prose outside the JSON.`;

export function formatSourceContext(input: {
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  mediaAttachments?: MediaAttachment[];
  styleSample?: string;
}): string {
  const sections: string[] = [];

  if (input.cleanedIdea?.trim()) {
    sections.push(`## Builder's Voice Note / Core Idea\n${input.cleanedIdea.trim()}`);
  }

  if (input.urlContext) {
    const u = input.urlContext;
    const lines: string[] = [
      `URL: ${u.url}`,
      `Title: ${u.title}`,
    ];
    if (u.description) lines.push(`Description: ${u.description}`);
    if (u.activityBreakdown) {
      const a = u.activityBreakdown;
      lines.push(
        `GitHub ${a.kind.toUpperCase()}: ${a.fullName}${a.number ? ` #${a.number}` : ""}${a.sha ? ` @${a.sha}` : ""}`
      );
      if (a.state) lines.push(`State: ${a.state}`);
      if (a.author) lines.push(`Author: ${a.author}`);
      if (a.labels && a.labels.length > 0) lines.push(`Labels: ${a.labels.join(", ")}`);
      if (typeof a.additions === "number" || typeof a.deletions === "number") {
        lines.push(
          `Diff stats: +${a.additions ?? 0} / -${a.deletions ?? 0} across ${a.changedFilesCount ?? a.changedFiles.length} files`
        );
      }
      if (a.changedFiles.length > 0) {
        lines.push(`Changed files:\n- ${a.changedFiles.slice(0, 20).join("\n- ")}`);
      }
      if (a.bodyExcerpt) {
        lines.push(`Description:\n${a.bodyExcerpt.slice(0, 2000)}`);
      }
    } else if (u.repoBreakdown) {
      const r = u.repoBreakdown;
      if (r.homepage) lines.push(`Live Homepage: ${r.homepage}`);
      if (r.topics.length > 0) lines.push(`Topics: ${r.topics.join(", ")}`);
      if (r.languages.length > 0) {
        lines.push(
          `Languages: ${r.languages.map((l) => `${l.name} (${l.percent}%)`).join(", ")}`
        );
      }
      if (r.dependencies.length > 0) {
        lines.push(`Key Dependencies: ${r.dependencies.join(", ")}`);
      }
      if (r.fileTree.length > 0) {
        lines.push(`Source File Tree (sample):\n${r.fileTree.slice(0, 60).join("\n")}`);
      }
      if (r.recentCommits.length > 0) {
        lines.push(`Recent Commits:\n- ${r.recentCommits.join("\n- ")}`);
      }
      if (r.readmeExcerpt) {
        lines.push(`README Excerpt:\n${r.readmeExcerpt.slice(0, 2600)}`);
      }
    } else {
      if (u.headings.length > 0) {
        lines.push(`Key Page Headings: ${u.headings.join(" | ")}`);
      }
      if (u.bodyExcerpt?.trim()) {
        lines.push(`Page Excerpt:\n${u.bodyExcerpt.trim().slice(0, 1200)}`);
      }
    }
    sections.push(`## Linked Project / Repository Context\n${lines.join("\n")}`);
  }

  if (input.mediaAttachments && input.mediaAttachments.length > 0) {
    const captioned = input.mediaAttachments.map(
      (m, idx) =>
        `Screenshot ${idx + 1} (${m.name})${m.caption.trim() ? `: ${m.caption.trim()}` : ""}`
    );
    sections.push(`## Attached Screenshots\n${captioned.join("\n")}`);
  }

  if (input.styleSample?.trim()) {
    sections.push(
      `## Target Writing Style Sample (match this tone, sentence length, and restraint — do NOT copy its facts)\n${input.styleSample.trim()}`
    );
  }

  return sections.join("\n\n");
}

export function buildDraftsMessages(input: {
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  mediaAttachments?: MediaAttachment[];
  styleSample?: string;
  prismFlags?: string[];
  postIntent?: PostIntent;
}): ChatMessage[] {
  const sourceBlock = formatSourceContext(input);
  const intent = POST_INTENT_GUIDES[input.postIntent ?? "build"];
  const flagBlock =
    input.prismFlags && input.prismFlags.length > 0
      ? `\n\n## Specific Issues to Fix\n${input.prismFlags.map((f) => `- ${f}`).join("\n")}`
      : "";

  const linkRule = input.urlContext?.repoBreakdown?.homepage
    ? `You may mention the live URL (${input.urlContext.repoBreakdown.homepage}) or repo (${input.urlContext.url}) on X (last tweet) and LinkedIn. Keep Reddit link-light (at most one plain reference at the bottom, or none).`
    : input.urlContext?.url
      ? `You may mention the URL (${input.urlContext.url}) on X (last tweet) and LinkedIn. Keep Reddit link-light.`
      : "No URL was provided — do not invent any links.";

  return [
    { role: "system", content: EDITORIAL_RULES },
    {
      role: "user",
      content: `${sourceBlock}${flagBlock}

Post intent: **${intent.label}**
Angle rule: ${intent.guide}

Generate platform-native drafts across all four platforms based STRICTLY on the source above.
${linkRule}

Platform specifications:
- "x.single": One crisp, standalone launch post, ~180 to 255 characters (HARD MAX 280 characters), zero hashtags.
- "x.thread": Array of EXACTLY 3 connected tweets (main launch tweet + 2 slightly more detailed follow-ups):
  - Tweet 1 (main post): Strong specific hook summarizing what the project does and the problem it solves for the user (160–245 chars, HARD MAX 280).
  - Tweet 2 (details & how it works): Richer breakdown of the core features and how it works in practice, grounded in the source (210–265 chars, HARD MAX 280).
  - Tweet 3 (benefit & link): Concrete user benefit, real-world use case, or key highlight plus the live URL/repo if provided (190–265 chars, HARD MAX 280). Do NOT mention trade-offs, limitations, or upcoming/next-step plans.
  Zero hashtags, no "1/" numbering prefixes.
- "reddit.subreddit": Best matching realistic subreddit name without the "r/" prefix (e.g. "SideProject", "webdev", "nextjs", "indiehackers").
- "reddit.title": Honest, specific, zero-clickbait builder title (<= 110 chars).
- "reddit.body": Authentic 2-4 short paragraphs covering the problem it solves, what the project does, how it works (grounded in real architecture/stack), and how it helps the user. Do NOT include trade-offs, limitations, or upcoming roadmap items. No hype, no CTA spam.
- "linkedin.post": Crisp narrative post (120-220 words) focused on the problem, how the project works, and the concrete value it delivers to users. The FIRST 190 characters must form a complete, intriguing hook BEFORE LinkedIn's "...see more" fold. End with one concrete takeaway on why it helps users (no trade-offs or upcoming roadmap fluff). No engagement-bait questions like "Agree?" or hashtag walls.
- "instagram.slides": Array of EXACTLY 5 slides for a 1080x1350 carousel. Slide 1 is the cover hook; slides 2-4 break down the core features and how it helps the user; slide 5 is the crisp takeaway on why it is useful (never a "coming soon" or trade-off slide). Each slide has "headline" (<= 55 chars), "body" (<= 145 chars), and optional "footnote" (<= 40 chars).
- "instagram.caption": Short grounded caption (<= 260 chars, max 2 subtle hashtags or none).

Respond with ONLY this exact JSON shape:
{
  "x": {
    "single": "string",
    "thread": ["string", "string", "string"]
  },
  "reddit": {
    "subreddit": "string",
    "title": "string",
    "body": "string"
  },
  "linkedin": {
    "post": "string"
  },
  "instagram": {
    "slides": [
      { "headline": "string", "body": "string", "footnote": "string" }
    ],
    "caption": "string"
  }
}`,
    },
  ];
}

export function buildHooksMessages(input: {
  platform: PlatformKey;
  currentOpening: string;
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  styleSample?: string;
}): ChatMessage[] {
  const sourceBlock = formatSourceContext({
    cleanedIdea: input.cleanedIdea,
    urlContext: input.urlContext,
    styleSample: input.styleSample,
  });

  const platformRules: Record<PlatformKey, string> = {
    x: "X opening tweet: max 240 chars, zero hashtags, punchy concrete observation or sharp contrast.",
    reddit:
      "Reddit post title: max 100 chars, honest builder tone, zero clickbait or self-promo phrasing.",
    linkedin:
      "LinkedIn opening lines (MUST stand strong within the first 190 characters before the '...see more' fold): crisp, concrete, no fluff.",
    instagram:
      "Instagram carousel Slide 1 cover headline: max 52 chars, editorial, concrete, zero hype.",
  };

  return [
    { role: "system", content: EDITORIAL_RULES },
    {
      role: "user",
      content: `${sourceBlock}

Platform rule: ${platformRules[input.platform]}

Current opening:
"""
${input.currentOpening.trim()}
"""

Write EXACTLY 3 genuinely distinct alternate opening hooks (e.g. one specific technical detail, one sharp problem/contrast, one direct observation). Stay 100% grounded in the source facts.

Respond with ONLY this exact JSON shape:
{
  "hooks": ["string", "string", "string"]
}`,
    },
  ];
}

export function buildRepoBreakdownMessages(urlContext: UrlContext): ChatMessage[] {
  const sourceBlock = formatSourceContext({ urlContext });
  const isActivity = Boolean(urlContext.activityBreakdown);

  return [
    { role: "system", content: EDITORIAL_RULES },
    {
      role: "user",
      content: `${sourceBlock}

${
  isActivity
    ? `Write a crisp, factual 90–150 word summary of this GitHub ${urlContext.activityBreakdown?.kind.toUpperCase()} ready to serve as the core source note for tech posts and X threads. Cover:
1. What changed or what problem was solved in one plain sentence.
2. Which files or components were touched and how the fix works (from the diff stats, changed files, and description).
3. Why it improves the project or helps developers.`
    : `Write a crisp, factual 110–170 word project & codebase breakdown ready to serve as the core source note for launch posts and X threads. Cover:
1. What the project does in one plain sentence.
2. How it is actually built (real stack, architecture, notable routes/modules visible in the file tree and dependencies).
3. What was recently shipped or improved (from README and recent commits, if present).`
}

Write in plain, grounded builder prose (no markdown headers, no bullet spam, no invented metrics).

Respond with ONLY this exact JSON shape:
{
  "breakdown": "string"
}`,
    },
  ];
}

export function buildTightenMessages(input: {
  platform: PlatformKey;
  currentDraft: unknown;
  flags: string[];
  flaggedLines?: string[];
  cleanedIdea?: string;
  urlContext?: UrlContext | null;
  styleSample?: string;
}): ChatMessage[] {
  const sourceBlock = formatSourceContext({
    cleanedIdea: input.cleanedIdea,
    urlContext: input.urlContext,
    styleSample: input.styleSample,
  });

  const shapeByPlatform: Record<PlatformKey, string> = {
    x: `{ "single": "string (<=265 chars, zero hashtags)", "thread": ["string (main hook)", "string (detailed follow-up, 200-265 chars)", "string (detailed takeaway + link, 190-265 chars)"] }`,
    reddit: `{ "subreddit": "string (no r/ prefix)", "title": "string (<=110 chars)", "body": "string" }`,
    linkedin: `{ "post": "string (hook lands in first 190 chars)" }`,
    instagram: `{ "slides": [{ "headline": "string (<=55 chars)", "body": "string (<=145 chars)", "footnote": "string" }], "caption": "string (<=260 chars)" }`,
  };

  const issuesBlock =
    input.flags.length > 0
      ? input.flags.map((f) => `- ${f}`).join("\n")
      : "- Tighten phrasing, cut generic buzzwords, and remove any ungrounded claims.";

  const linesBlock =
    input.flaggedLines && input.flaggedLines.length > 0
      ? `\n\n## Specific Flagged Lines to Rewrite or Remove\n${input.flaggedLines.map((l) => `- "${l}"`).join("\n")}`
      : "";

  return [
    { role: "system", content: EDITORIAL_RULES },
    {
      role: "user",
      content: `${sourceBlock}

## Current ${input.platform.toUpperCase()} Draft (JSON)
${JSON.stringify(input.currentDraft, null, 2)}

## Issues Flagged by Pre-Post Check
${issuesBlock}${linesBlock}

Revise ONLY this ${input.platform.toUpperCase()} draft so every flagged issue is completely resolved:
- Strip any buzzwords, hype, promotional fluff, or salesy tone.
- Remove every claim, number, user count, or feature that is NOT explicitly present in the source above.
- Sharpen the opening line so it leads with a concrete detail.
- Focus strictly on what the project does and how it helps the user; remove any trade-offs, limitations, or upcoming roadmap filler.
- Preserve the writer's natural voice and keep the same structure/slide count.

Respond with ONLY this exact JSON shape:
${shapeByPlatform[input.platform]}`,
    },
  ];
}
