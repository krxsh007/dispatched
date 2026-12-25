import type { DraftSession } from "@/types/dispatched";

const STORAGE_KEY = "dispatched:session:v1";

export function createEmptySession(): DraftSession {
  return {
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "default",
    cleanedIdea: "",
    rawTranscript: "",
    lastDictate: null,
    vocabularyTerms: [],
    styleSample: "",
    mediaAttachments: [],
    urlContext: null,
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
      mediaAttachments: Array.isArray(parsed.mediaAttachments) ? parsed.mediaAttachments : [],
      urlContext: parsed.urlContext ?? null,
      lastDictate: parsed.lastDictate ?? null,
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
