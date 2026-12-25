import type { DraftSession, VoiceProfile } from "@/types/dispatched";

const STORAGE_KEY = "dispatched:session:v1";
const VOICE_PROFILES_KEY = "dispatched:voice-profiles:v1";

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
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "default",
    cleanedIdea: "",
    rawTranscript: "",
    lastDictate: null,
    vocabularyTerms: [],
    styleSample: "",
    activeVoiceProfileId: null,
    mediaAttachments: [],
    urlContext: null,
    drafts: null,
    updatedAt: new Date().toISOString(),
  };
}

export function loadDraftSession(): DraftSession {
  if (typeof window === "undefined") {
    return createEmptySession();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySession();

    const parsed = JSON.parse(raw) as Partial<DraftSession>;
    return {
      ...createEmptySession(),
      ...parsed,
      cleanedIdea: typeof parsed.cleanedIdea === "string" ? parsed.cleanedIdea : "",
      rawTranscript: typeof parsed.rawTranscript === "string" ? parsed.rawTranscript : "",
      vocabularyTerms: Array.isArray(parsed.vocabularyTerms)
        ? parsed.vocabularyTerms.filter((t): t is string => typeof t === "string")
        : [],
      styleSample: typeof parsed.styleSample === "string" ? parsed.styleSample : "",
      activeVoiceProfileId:
        typeof parsed.activeVoiceProfileId === "string"
          ? parsed.activeVoiceProfileId
          : null,
      mediaAttachments: Array.isArray(parsed.mediaAttachments) ? parsed.mediaAttachments : [],
      urlContext: parsed.urlContext ?? null,
      lastDictate: parsed.lastDictate ?? null,
      drafts: parsed.drafts ?? null,
    };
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
