import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { parseAnalyticsCsv } from "../src/lib/analytics/csv.ts";
import {
  buildPlatformHeatmap,
  extractTopPerformingTopics,
  getUpcomingPeakSlots,
} from "../src/lib/analytics/heatmap.ts";
import { diffWords } from "../src/lib/diff/words.ts";
import {
  INDIAN_LANGUAGES,
  toDictateLanguageCode,
} from "../src/lib/sarvam/languages.ts";
import {
  WORKSPACE_BACKUP_VERSION,
  createWorkspaceBackupJson,
  parseWorkspaceBackupJson,
} from "../src/lib/storage/backup.ts";
import { parseGitHubTargetUrl } from "../src/lib/context/github.ts";
import { trimWavToMaxSeconds } from "../src/lib/audio/wavTrim.ts";

test("diffWords handles equal text, replacement, insertion, and deletion", () => {
  assert.deepEqual(diffWords("hello world", "hello world"), [
    { type: "equal", text: "hello world" },
  ]);

  const replaced = diffWords("Ship fast today", "Ship sharp today");
  assert.deepEqual(replaced, [
    { type: "equal", text: "Ship " },
    { type: "removed", text: "fast" },
    { type: "added", text: "sharp" },
    { type: "equal", text: " today" },
  ]);

  const inserted = diffWords("Clean draft", "Clean grounded draft");
  assert.equal(inserted.map((t) => t.text).join(""), "Clean grounded draft");
  assert.ok(inserted.some((t) => t.type === "added" && t.text.includes("grounded")));

  const deleted = diffWords("One very noisy draft", "One draft");
  assert.equal(
    deleted.filter((t) => t.type !== "removed").map((t) => t.text).join(""),
    "One draft"
  );
  assert.ok(deleted.some((t) => t.type === "removed" && t.text.includes("noisy")));
});

test("heatmap cold-start, aggregation ramp, peak slots, and topic extraction", () => {
  const cold = buildPlatformHeatmap([], "x");
  assert.equal(cold.isColdStart, true);
  assert.equal(cold.cells.length, 7 * 12);
  assert.equal(cold.postCount, 0);

  const samplePosts = [
    {
      id: "p1",
      platform: "x" as const,
      source: "csv" as const,
      title: "Voice capture benchmarks on serverless routes",
      postedAt: "2026-12-15T09:15:00Z",
      dayOfWeek: 2,
      hour: 9,
      likes: 200,
      comments: 30,
      shares: 40,
      impressions: 5000,
      engagementScore: 420,
    },
    {
      id: "p2",
      platform: "x" as const,
      source: "csv" as const,
      title: "Voice notes produce sharper serverless drafts",
      postedAt: "2026-12-16T14:15:00Z",
      dayOfWeek: 3,
      hour: 14,
      likes: 50,
      comments: 4,
      shares: 6,
      impressions: 1200,
      engagementScore: 86,
    },
    {
      id: "p3",
      platform: "x" as const,
      source: "csv" as const,
      title: "Shipping voice tools with zero login friction",
      postedAt: "2026-12-17T09:30:00Z",
      dayOfWeek: 4,
      hour: 9,
      likes: 180,
      comments: 20,
      shares: 30,
      impressions: 4200,
      engagementScore: 342,
    },
  ];

  const warm = buildPlatformHeatmap(samplePosts, "x");
  assert.equal(warm.isColdStart, false);
  assert.equal(warm.postCount, 3);
  const topCell = warm.cells.find((c) => c.day === 2 && c.bucketIndex === 4);
  const quietCell = warm.cells.find((c) => c.day === 0 && c.bucketIndex === 0);
  assert.equal(topCell?.intensity, 4);
  assert.equal(quietCell?.intensity, 0);

  const peaks = getUpcomingPeakSlots(warm.cells, 2);
  assert.equal(peaks.length, 2);
  assert.equal(peaks[0].isColdStart, false);
  assert.equal(peaks[0].day, 2);

  const topics = extractTopPerformingTopics(samplePosts, 4);
  assert.ok(topics.includes("voice"));
  assert.ok(topics.includes("serverless"));
  assert.ok(!topics.includes("with"));
});

test("language registry covers 10 Indian languages and maps Odia for Dictate", () => {
  assert.equal(INDIAN_LANGUAGES.length, 10);
  const codes = new Set(INDIAN_LANGUAGES.map((l) => l.code));
  for (const code of [
    "hi-IN",
    "ta-IN",
    "te-IN",
    "kn-IN",
    "mr-IN",
    "bn-IN",
    "gu-IN",
    "ml-IN",
    "pa-IN",
    "od-IN",
  ]) {
    assert.ok(codes.has(code), `Missing language ${code}`);
  }
  assert.equal(toDictateLanguageCode("od-IN"), "or-IN");
  assert.equal(toDictateLanguageCode("hi-IN"), "hi-IN");
  assert.equal(toDictateLanguageCode("auto"), "auto");
});

test("parseAnalyticsCsv parses bundled sample-x-analytics.csv cleanly", async () => {
  const csvPath = path.resolve(process.cwd(), "public/samples/sample-x-analytics.csv");
  const csvText = fs.readFileSync(csvPath, "utf8");
  const { platform, posts } = await parseAnalyticsCsv(csvText, "linkedin");

  assert.equal(platform, "x");
  assert.equal(posts.length, 18);
  for (const post of posts) {
    assert.equal(post.platform, "x");
    assert.ok(post.engagementScore > 0);
    assert.ok(post.dayOfWeek >= 0 && post.dayOfWeek <= 6);
    assert.ok(post.hour >= 0 && post.hour <= 23);
  }
});

test("workspace backup round-trips valid data and rejects malformed files", () => {
  const json = createWorkspaceBackupJson({
    session: {
      id: "sess-1",
      cleanedIdea: "Built Dispatched for audio-only publishing.",
      rawTranscript: "",
      lastDictate: null,
      vocabularyTerms: ["Dispatched"],
      styleSample: "",
      activeVoiceProfileId: null,
      mediaAttachments: [],
      urlContext: null,
      drafts: null,
      grades: {},
      updatedAt: "2026-12-27T06:00:00Z",
    },
    history: [],
    customVoiceProfiles: [
      { id: "builtin-1", name: "Built-in", sample: "ignore", builtIn: true },
      { id: "custom-1", name: "My voice", sample: "Crisp builder tone.", builtIn: false },
    ],
    analyticsPosts: [
      {
        id: "a1",
        platform: "x",
        source: "csv",
        title: "Test post",
        postedAt: "2026-12-20T09:00:00Z",
        dayOfWeek: 0,
        hour: 9,
        likes: 12,
        comments: 3,
        shares: 2,
        impressions: 500,
        engagementScore: 30,
      },
    ],
  });

  const restored = parseWorkspaceBackupJson(json);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.data.version, WORKSPACE_BACKUP_VERSION);
    assert.equal(restored.data.session.id, "sess-1");
    assert.equal(restored.data.customVoiceProfiles.length, 1);
    assert.equal(restored.data.customVoiceProfiles[0].id, "custom-1");
    assert.equal(restored.data.analyticsPosts.length, 1);
  }

  assert.equal(parseWorkspaceBackupJson("not-json").ok, false);
  assert.equal(parseWorkspaceBackupJson(JSON.stringify({ version: 99 })).ok, false);
  assert.equal(parseWorkspaceBackupJson(JSON.stringify({ version: 1 })).ok, false);
});

test("parseGitHubTargetUrl detects repo, PR, commit, issue, and ignores non-GitHub URLs", () => {
  assert.deepEqual(parseGitHubTargetUrl("https://github.com/krxsh007/dispatched"), {
    kind: "repo",
    owner: "krxsh007",
    repo: "dispatched",
  });
  assert.deepEqual(parseGitHubTargetUrl("https://github.com/krxsh007/dispatched/pull/42"), {
    kind: "pr",
    owner: "krxsh007",
    repo: "dispatched",
    number: 42,
  });
  assert.deepEqual(
    parseGitHubTargetUrl("https://github.com/krxsh007/dispatched/commit/16f909a"),
    {
      kind: "commit",
      owner: "krxsh007",
      repo: "dispatched",
      sha: "16f909a",
    }
  );
  assert.deepEqual(parseGitHubTargetUrl("https://github.com/krxsh007/dispatched/issues/7"), {
    kind: "issue",
    owner: "krxsh007",
    repo: "dispatched",
    number: 7,
  });
  assert.equal(parseGitHubTargetUrl("https://example.com/krxsh007/dispatched"), null);
});

test("trimWavToMaxSeconds trims long WAV buffers cleanly and preserves RIFF headers", () => {
  const sampleRate = 16000;
  const byteRate = sampleRate * 2;
  const seconds = 16;
  const dataBytes = byteRate * seconds;
  const wav = new Uint8Array(44 + dataBytes);
  const view = new DataView(wav.buffer);

  wav.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  view.setUint32(4, 36 + dataBytes, true);
  wav.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  wav.set([0x66, 0x6d, 0x74, 0x20], 12); // fmt 
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  wav.set([0x64, 0x61, 0x74, 0x61], 36); // data
  view.setUint32(40, dataBytes, true);

  const trimmed = trimWavToMaxSeconds(wav, 10);
  const tView = new DataView(trimmed.buffer, trimmed.byteOffset, trimmed.byteLength);
  assert.equal(trimmed.byteLength, 44 + byteRate * 10);
  assert.equal(tView.getUint32(4, true), 36 + byteRate * 10);
  assert.equal(tView.getUint32(40, true), byteRate * 10);
});
