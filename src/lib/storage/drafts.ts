import type { AnalyticsPost, DraftSession, VoiceProfile } from "@/types/dispatched";

const STORAGE_KEY = "dispatched:session:v1";
const HISTORY_KEY = "dispatched:history:v1";
const ANALYTICS_KEY = "dispatched:analytics:v1";
const VOICE_PROFILES_KEY = "dispatched:voice-profiles:v1";
const MAX_HISTORY_ITEMS = 10;

export const BUILT_IN_VOICE_PROFILES: VoiceProfile[] = [
  {
    id: "builder-direct",
    name: "Builder — Direct",
    builtIn: true,
    sample:
      "Shipped the first pass of Dispatched today. You drop a messy 20s voice note, it cleans filler words without flattening your phrasing, and outputs drafts you can actually publish. Still rough around multi-minute audio, so capping clips at 30s for now.",
  },
  {
    id: "technical-ship-log",
    name: "Technical Ship Log",
    builtIn: true,
    sample:
      "Split each model step into its own serverless route so nothing hits cold-start timeouts. Audio goes to /api/dictate, URL metadata uses an SSRF-safe HTML/GitHub fetcher in /api/context, and keys never leave the server. Next up: inline diffing on rewrites.",
  },
  {
    id: "short-punchy",
    name: "Short & Punchy",
    builtIn: true,
    sample:
      "Most drafts die in the gap between having an idea and opening the editor. Talk for 20 seconds. Cut the fluff. Ship the thread before you overthink it.",
  },
];

export function createEmptySession(): DraftSession {
  return {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cleanedIdea: "",
    rawTranscript: "",
    lastDictate: null,
    vocabularyTerms: [],
    styleSample: "",
    activeVoiceProfileId: null,
    mediaAttachments: [],
    urlContext: null,
    drafts: null,
    grades: {},
    updatedAt: new Date().toISOString(),
  };
}

function normalizeSession(raw: Partial<DraftSession>): DraftSession {
  return {
    ...createEmptySession(),
    ...raw,
    id: typeof raw.id === "string" && raw.id ? raw.id : createEmptySession().id,
    cleanedIdea: typeof raw.cleanedIdea === "string" ? raw.cleanedIdea : "",
    rawTranscript: typeof raw.rawTranscript === "string" ? raw.rawTranscript : "",
    vocabularyTerms: Array.isArray(raw.vocabularyTerms)
      ? raw.vocabularyTerms.filter((t): t is string => typeof t === "string")
      : [],
    styleSample: typeof raw.styleSample === "string" ? raw.styleSample : "",
    activeVoiceProfileId:
      typeof raw.activeVoiceProfileId === "string" ? raw.activeVoiceProfileId : null,
    mediaAttachments: Array.isArray(raw.mediaAttachments) ? raw.mediaAttachments : [],
    urlContext: raw.urlContext ?? null,
    lastDictate: raw.lastDictate ?? null,
    drafts: raw.drafts ?? null,
    grades: raw.grades && typeof raw.grades === "object" ? raw.grades : {},
  };
}

export function isSessionWorthArchiving(session: DraftSession): boolean {
  return Boolean(
    session.cleanedIdea.trim() ||
      session.rawTranscript.trim() ||
      session.urlContext ||
      session.drafts ||
      session.mediaAttachments.length > 0
  );
}

export function loadDraftSession(): DraftSession {
  if (typeof window === "undefined") {
    return createEmptySession();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySession();
    return normalizeSession(JSON.parse(raw) as Partial<DraftSession>);
  } catch {
    return createEmptySession();
  }
}

export function saveDraftSession(session: DraftSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...session,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore quota or private-browsing storage errors.
  }
}

export function resetDraftSession(): DraftSession {
  const empty = createEmptySession();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
  return empty;
}

function stripHeavyMedia(session: DraftSession): DraftSession {
  return {
    ...session,
    mediaAttachments: session.mediaAttachments.map((m) => ({ ...m, dataUrl: "" })),
    urlContext: session.urlContext
      ? { ...session.urlContext, previewImageDataUrl: null }
      : null,
  };
}

export function loadDraftHistory(): DraftSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Partial<DraftSession> => Boolean(item) && typeof item === "object")
      .map(normalizeSession)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function upsertDraftInHistory(session: DraftSession): DraftSession[] {
  if (typeof window === "undefined") return [];
  if (!isSessionWorthArchiving(session)) return loadDraftHistory();

  const existing = loadDraftHistory().filter((item) => item.id !== session.id);
  const updated: DraftSession = {
    ...session,
    updatedAt: new Date().toISOString(),
  };
  const next = [updated, ...existing].slice(0, MAX_HISTORY_ITEMS);

  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Retry after stripping heavy base64 images from archived entries so text/drafts always persist.
    const compact = [
      stripHeavyMedia(updated),
      ...existing.map(stripHeavyMedia),
    ].slice(0, MAX_HISTORY_ITEMS);
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
      return compact;
    } catch {
      return existing;
    }
  }

  return next;
}

export function deleteDraftFromHistory(id: string): DraftSession[] {
  if (typeof window === "undefined") return [];
  const next = loadDraftHistory().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
  return next;
}

export function saveDraftHistory(items: DraftSession[]): DraftSession[] {
  if (typeof window === "undefined") return [];
  const normalized = items.map(normalizeSession).slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(normalized));
  } catch {
    const compact = normalized.map(stripHeavyMedia);
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
      return compact;
    } catch {
      return [];
    }
  }
  return normalized;
}

export function loadVoiceProfiles(): VoiceProfile[] {
  if (typeof window === "undefined") {
    return BUILT_IN_VOICE_PROFILES;
  }

  try {
    const raw = window.localStorage.getItem(VOICE_PROFILES_KEY);
    if (!raw) return BUILT_IN_VOICE_PROFILES;
    const custom = JSON.parse(raw) as unknown;
    if (!Array.isArray(custom)) return BUILT_IN_VOICE_PROFILES;
    const validCustom = custom.filter(
      (item): item is VoiceProfile =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as VoiceProfile).id === "string" &&
        typeof (item as VoiceProfile).name === "string" &&
        typeof (item as VoiceProfile).sample === "string"
    );
    return [...BUILT_IN_VOICE_PROFILES, ...validCustom];
  } catch {
    return BUILT_IN_VOICE_PROFILES;
  }
}

export function saveCustomVoiceProfiles(profiles: VoiceProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    const customOnly = profiles.filter((profile) => !profile.builtIn);
    window.localStorage.setItem(VOICE_PROFILES_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage errors.
  }
}

export function loadAnalyticsPosts(): AnalyticsPost[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AnalyticsPost[]) : [];
  } catch {
    return [];
  }
}

export function saveAnalyticsPosts(posts: AnalyticsPost[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(posts.slice(0, 300)));
  } catch {
    // Ignore storage errors.
  }
}
