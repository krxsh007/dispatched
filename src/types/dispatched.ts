export type PlatformKey = "x" | "reddit" | "linkedin" | "instagram";

export type PostIntent = "build" | "til" | "pr" | "take";

export type TokenFactoryModel = "gemma4" | "qwen38-27b" | "deepseekv4.1-flash-1017";

export type DictateMode = "transcribe" | "codemix" | "translit";

export interface DictateResult {
  requestId: string;
  model: string;
  transcript: string;
  text: string;
  languageCode: string | null;
  degraded: string | null;
  createdAt: string;
}

export interface MediaAttachment {
  id: string;
  name: string;
  dataUrl: string;
  caption: string;
}

export interface RepoLanguage {
  name: string;
  percent: number;
}

export interface RepoBreakdown {
  owner: string;
  repo: string;
  fullName: string;
  defaultBranch: string;
  stars: number;
  homepage: string | null;
  topics: string[];
  languages: RepoLanguage[];
  dependencies: string[];
  fileTree: string[];
  recentCommits: string[];
  readmeExcerpt: string;
}

export interface GitHubActivityBreakdown {
  kind: "pr" | "commit" | "issue";
  owner: string;
  repo: string;
  fullName: string;
  number?: number;
  sha?: string;
  title: string;
  state?: string;
  author?: string;
  bodyExcerpt: string;
  additions?: number;
  deletions?: number;
  changedFilesCount?: number;
  changedFiles: string[];
  labels?: string[];
}

export interface VoiceAgentTurn {
  role: "assistant" | "user";
  text: string;
  createdAt: string;
}

export interface UrlContext {
  url: string;
  title: string;
  description: string;
  headings: string[];
  bodyExcerpt?: string;
  limitedContext?: boolean;
  contextNotice?: string;
  previewImageDataUrl: string | null;
  repoBreakdown?: RepoBreakdown | null;
  activityBreakdown?: GitHubActivityBreakdown | null;
}

export interface VoiceProfile {
  id: string;
  name: string;
  sample: string;
  builtIn?: boolean;
}

export interface XDraft {
  single: string;
  thread: string[];
}

export interface RedditDraft {
  subreddit: string;
  title: string;
  body: string;
}

export interface LinkedInDraft {
  post: string;
}

export interface InstagramSlide {
  headline: string;
  body: string;
  footnote?: string;
}

export interface InstagramDraft {
  slides: InstagramSlide[];
  caption: string;
}

export interface PlatformDrafts {
  x: XDraft;
  reddit: RedditDraft;
  linkedin: LinkedInDraft;
  instagram: InstagramDraft;
  generatedAt: string;
  model: string;
}

export type PrismMetricKey =
  | "hookStrength"
  | "genericRisk"
  | "selfPromoRisk"
  | "topicAlignment"
  | "groundedInSource";

export interface PrismLineIssue {
  index: number;
  text: string;
  risk: number;
}

export interface PrismFlag {
  id: string;
  metric: PrismMetricKey;
  severity: "warn" | "risk";
  message: string;
}

export interface PrismGrade {
  platform: PlatformKey;
  model: string;
  hookStrength: number;
  genericRisk: number;
  selfPromoRisk: number;
  topicAlignment: number;
  groundedInSource: number;
  flags: PrismFlag[];
  lineIssues: PrismLineIssue[];
  gradedAt: string;
}

export type AnalyticsSource = "sample" | "reddit" | "csv" | "document-ai";

export interface AnalyticsPost {
  id: string;
  platform: PlatformKey;
  source: AnalyticsSource;
  title: string;
  postedAt: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  hour: number; // 0..23 local hour
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
  engagementScore: number;
  subreddit?: string;
}

export interface HeatmapCell {
  day: number; // 0 = Sun .. 6 = Sat
  bucketIndex: number; // 0..11 (2-hour buckets)
  hourStart: number;
  hourEnd: number;
  avgScore: number;
  postCount: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  isColdStart: boolean;
}

export interface PeakSlot {
  day: number;
  dayLabel: string;
  hourStart: number;
  hourEnd: number;
  score: number;
  nextDateIso: string;
  label: string;
  isColdStart: boolean;
}

export interface TranslationResult {
  translatedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  model: string;
  requestId: string;
}

export interface DraftSession {
  id: string;
  postIntent?: PostIntent;
  cleanedIdea: string;
  rawTranscript: string;
  lastDictate: DictateResult | null;
  vocabularyTerms: string[];
  styleSample: string;
  activeVoiceProfileId: string | null;
  mediaAttachments: MediaAttachment[];
  urlContext: UrlContext | null;
  drafts: PlatformDrafts | null;
  grades: Partial<Record<PlatformKey, PrismGrade>>;
  updatedAt: string;
}
