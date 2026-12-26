"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  GitBranch,
  ImagePlus,
  Loader2,
  Mic,
  Sparkles,
  Upload,
} from "lucide-react";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import { CardStudio } from "@/components/cards/CardStudio";
import { DraftHistoryDrawer } from "@/components/layout/DraftHistoryDrawer";
import { Header, type StudioStage } from "@/components/layout/Header";
import { PromoStudio } from "@/components/studio/PromoStudio";
import { AudioUploader } from "@/components/voice/AudioUploader";
import {
  RepoUrlPanel,
  ScreenshotsPanel,
  VocabularyChips,
  processScreenshotFiles,
} from "@/components/voice/MediaContextInput";
import { TranscriptEditor } from "@/components/voice/TranscriptEditor";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import { SparkleStar, StarburstBadge, WavyDivider } from "@/components/ui/accents";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { extractTopPerformingTopics } from "@/lib/analytics/heatmap";
import { SUPPORTED_LANGUAGES } from "@/lib/sarvam/languages";
import {
  BUILT_IN_VOICE_PROFILES,
  createEmptySession,
  deleteDraftFromHistory,
  loadAnalyticsPosts,
  loadDraftHistory,
  loadDraftSession,
  loadVoiceProfiles,
  resetDraftSession,
  saveAnalyticsPosts,
  saveCustomVoiceProfiles,
  saveDraftSession,
  upsertDraftInHistory,
} from "@/lib/storage/drafts";
import { cn } from "@/lib/utils";
import type {
  AnalyticsPost,
  DictateMode,
  DictateResult,
  DraftSession,
  MediaAttachment,
  PlatformDrafts,
  PlatformKey,
  PrismGrade,
  UrlContext,
  VoiceProfile,
} from "@/types/dispatched";

type SourceTab = "voice" | "repo" | "screenshots";

const MODE_OPTIONS: Array<{ value: DictateMode; label: string }> = [
  { value: "transcribe", label: "Clean" },
  { value: "codemix", label: "Code-mix" },
  { value: "translit", label: "Romanized" },
];

const BANNER_CONFIG: Record<
  StudioStage,
  {
    bg: string;
    titleColor: string;
    subtitleColor: string;
    headline: string;
    subtitle: string;
    sticker: string;
    stickerBg: string;
    stickerFg: string;
    starColor: string;
  }
> = {
  capture: {
    bg: "#5b2414",
    titleColor: "#ffc83d",
    subtitleColor: "#ffe9c4",
    headline: "Speak it rough. Ship it sharp.",
    subtitle: "30-second voice notes, public GitHub repos & pasted screenshots—all in one place.",
    sticker: "30s Voice + Repo",
    stickerBg: "#c8f135",
    stickerFg: "#2b140b",
    starColor: "#ffc83d",
  },
  studio: {
    bg: "#0b6b3a",
    titleColor: "#c8f135",
    subtitleColor: "#eafff1",
    headline: "Your posts, ready to ship.",
    subtitle: "Grounded drafts for X, Reddit, LinkedIn & Instagram with live feed previews.",
    sticker: "4 Platforms",
    stickerBg: "#ff3b7f",
    stickerFg: "#ffffff",
    starColor: "#ffc83d",
  },
  cards: {
    bg: "#ffc83d",
    titleColor: "#2b140b",
    subtitleColor: "#4f2515",
    headline: "Make it stop the scroll.",
    subtitle: "Bold 16:9 X launch cards & 5-slide 1080×1350 carousels with your screenshots.",
    sticker: "PNG + 5-Slide ZIP",
    stickerBg: "#0b6b3a",
    stickerFg: "#fff7e8",
    starColor: "#ff3b7f",
  },
  timing: {
    bg: "#2748ff",
    titleColor: "#c8f135",
    subtitleColor: "#eef2ff",
    headline: "Post when people listen.",
    subtitle: "Reddit JSON, CSV exports, Document AI screenshot parsing & .ics peak reminders.",
    sticker: "Document AI + .ICS",
    stickerBg: "#ffc83d",
    stickerFg: "#2b140b",
    starColor: "#ff3b7f",
  },
};

const MARQUEE_ITEMS = [
  "Dispatched",
  "Voice to Distribution",
  "Sarvam Dictate",
  "Saaras v4",
  "Sarvam 105B",
  "Mayura Translate",
  "Bulbul v3",
  "Sarvam Prism",
  "Document AI",
  "10 Indian Languages",
];

export function VoiceWorkspace() {
  const [activeStage, setActiveStage] = React.useState<StudioStage>("capture");
  const [sourceTab, setSourceTab] = React.useState<SourceTab>("voice");
  const [captureTab, setCaptureTab] = React.useState<"record" | "upload">("record");

  const [session, setSession] = React.useState<DraftSession>(() => createEmptySession());
  const [analyticsPosts, setAnalyticsPosts] = React.useState<AnalyticsPost[]>([]);
  const [history, setHistory] = React.useState<DraftSession[]>([]);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [voiceProfiles, setVoiceProfiles] = React.useState<VoiceProfile[]>(
    BUILT_IN_VOICE_PROFILES
  );
  const [authorLabel, setAuthorLabel] = React.useState("Dispatched");
  const [hydrated, setHydrated] = React.useState(false);
  const [voiceEngine, setVoiceEngine] = React.useState<"dictate" | "saaras">("dictate");
  const [voiceLang, setVoiceLang] = React.useState("auto");
  const [mode, setMode] = React.useState<DictateMode>("transcribe");

  const [isProcessing, setIsProcessing] = React.useState(false);
  const [isBreakingDownRepo, setIsBreakingDownRepo] = React.useState(false);
  const [isGeneratingFromCapture, setIsGeneratingFromCapture] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = React.useState<string | null>(null);
  const [savedAt, setSavedAt] = React.useState<string | null>(null);

  React.useEffect(() => {
    const loaded = loadDraftSession();
    setSession(loaded);
    setAnalyticsPosts(loadAnalyticsPosts());
    setHistory(loadDraftHistory());
    setVoiceProfiles(loadVoiceProfiles());
    if (loaded.cleanedIdea || loaded.rawTranscript || loaded.drafts) {
      setSavedAt(loaded.updatedAt);
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    saveAnalyticsPosts(analyticsPosts);
  }, [hydrated, analyticsPosts]);

  const topHistoricalTopics = React.useMemo(
    () => extractTopPerformingTopics(analyticsPosts, 6),
    [analyticsPosts]
  );

  React.useEffect(() => {
    if (!hydrated) return;
    saveDraftSession(session);
    const updatedHistory = upsertDraftInHistory(session);
    setHistory(updatedHistory);
    setSavedAt(new Date().toISOString());
  }, [hydrated, session]);

  React.useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length === 0) return;

      event.preventDefault();
      void (async () => {
        const result = await processScreenshotFiles(
          imageFiles,
          session.mediaAttachments.length
        );
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.added.length > 0) {
          setSession((prev) => ({
            ...prev,
            mediaAttachments: [...prev.mediaAttachments, ...result.added],
            updatedAt: new Date().toISOString(),
          }));
          setPasteNotice(
            `Attached ${result.added.length} screenshot${result.added.length > 1 ? "s" : ""} from clipboard!`
          );
          window.setTimeout(() => setPasteNotice(null), 2400);
        }
      })();
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [session.mediaAttachments.length]);

  const handleTranscribe = React.useCallback(
    async (file: File) => {
      setError(null);
      setIsProcessing(true);
      try {
        const formData = new FormData();
        formData.append("file", file, file.name);
        formData.append("language_code", voiceLang);
        if (voiceEngine === "dictate") {
          formData.append("mode", mode);
        }
        if (session.vocabularyTerms.length > 0) {
          formData.append("vocabulary", JSON.stringify(session.vocabularyTerms));
        }

        const endpoint = voiceEngine === "saaras" ? "/api/saaras" : "/api/dictate";
        const response = await fetch(endpoint, {
          method: "POST",
          body: formData,
        });

        const payload = (await response.json().catch(() => null)) as
          | DictateResult
          | { error?: string }
          | null;

        if (!response.ok) {
          const message =
            payload && "error" in payload && typeof payload.error === "string"
              ? payload.error
              : `Request failed with status ${response.status}.`;
          throw new Error(message);
        }

        const result = payload as DictateResult;
        setSession((prev) => ({
          ...prev,
          cleanedIdea: result.text || result.transcript,
          rawTranscript: result.transcript,
          lastDictate: result,
          updatedAt: new Date().toISOString(),
        }));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not process audio with Sarvam Dictate."
        );
      } finally {
        setIsProcessing(false);
      }
    },
    [mode, voiceEngine, voiceLang, session.vocabularyTerms]
  );

  const handleTeachVocabulary = (misheard: string, correct: string) => {
    const entry = `${correct} = ${misheard}`;
    setSession((prev) => {
      const exists = prev.vocabularyTerms.some(
        (t) => t.toLowerCase() === entry.toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        vocabularyTerms: [...prev.vocabularyTerms, entry].slice(0, 50),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleReplacePosts = (next: AnalyticsPost[]) => setAnalyticsPosts(next);
  const handleMergePosts = (incoming: AnalyticsPost[]) => {
    setAnalyticsPosts((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      const unique = incoming.filter((p) => !seen.has(p.id));
      return [...unique, ...prev].slice(0, 300);
    });
  };
  const handleClearPosts = () => setAnalyticsPosts([]);

  const handleBreakdownRepo = async () => {
    if (!session.urlContext?.repoBreakdown) return;
    setError(null);
    setIsBreakingDownRepo(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "breakdown",
          urlContext: { ...session.urlContext, previewImageDataUrl: null },
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { breakdown?: string; error?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error || `Breakdown failed (${response.status}).`);
      }

      if (payload?.breakdown) {
        setSession((prev) => ({
          ...prev,
          cleanedIdea: payload.breakdown || prev.cleanedIdea,
          updatedAt: new Date().toISOString(),
        }));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not break down the linked GitHub repository."
      );
    } finally {
      setIsBreakingDownRepo(false);
    }
  };

  const captionChars = session.mediaAttachments.reduce(
    (sum, m) => sum + m.caption.trim().length,
    0
  );
  const isThinUrlOnly =
    Boolean(session.urlContext) &&
    !session.urlContext?.repoBreakdown &&
    Boolean(session.urlContext?.limitedContext) &&
    session.cleanedIdea.trim().length < 20 &&
    captionChars < 20;

  const canGenerate =
    session.cleanedIdea.trim().length > 0 || Boolean(session.urlContext);

  const handleGenerateAndOpenStudio = async () => {
    if (!canGenerate) {
      setActiveStage("studio");
      return;
    }

    if (isThinUrlOnly && session.urlContext) {
      setError(
        `Only the page title could be read from ${session.urlContext.url} (it looks like a JavaScript-rendered app with no public HTML description). Record a quick voice note, type 1–2 sentences about what your product does in Cleaned Idea, or paste its public GitHub repo URL instead.`
      );
      return;
    }

    setError(null);
    setIsGeneratingFromCapture(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "drafts",
          cleanedIdea: session.cleanedIdea,
          urlContext: session.urlContext
            ? { ...session.urlContext, previewImageDataUrl: null }
            : null,
          mediaAttachments: session.mediaAttachments.map((m) => ({
            id: m.id,
            name: m.name,
            caption: m.caption,
          })),
          styleSample: session.styleSample,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | PlatformDrafts
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : `Generation failed (${response.status}).`;
        throw new Error(message);
      }

      setSession((prev) => ({
        ...prev,
        drafts: payload as PlatformDrafts,
        updatedAt: new Date().toISOString(),
      }));
      setActiveStage("studio");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate platform drafts."
      );
    } finally {
      setIsGeneratingFromCapture(false);
    }
  };

  const handleIdeaChange = (value: string) => {
    setSession((prev) => ({
      ...prev,
      cleanedIdea: value,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleMediaChange = (mediaAttachments: MediaAttachment[]) => {
    setSession((prev) => ({
      ...prev,
      mediaAttachments,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUrlContextChange = (urlContext: UrlContext | null) => {
    setSession((prev) => ({
      ...prev,
      urlContext,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleVocabularyChange = (vocabularyTerms: string[]) => {
    setSession((prev) => ({
      ...prev,
      vocabularyTerms,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDraftsChange = (drafts: PlatformDrafts) => {
    setSession((prev) => ({
      ...prev,
      drafts,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleGradeChange = (platform: PlatformKey, grade: PrismGrade) => {
    setSession((prev) => ({
      ...prev,
      grades: { ...(prev.grades ?? {}), [platform]: grade },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleNewDraft = () => {
    const fresh = createEmptySession();
    setSession(fresh);
    setActiveStage("capture");
    setError(null);
  };

  const handleSelectHistoryDraft = (draft: DraftSession) => {
    setSession(draft);
    setError(null);
    setActiveStage(draft.drafts ? "studio" : "capture");
  };

  const handleDeleteHistoryDraft = (id: string) => {
    const next = deleteDraftFromHistory(id);
    setHistory(next);
    if (session.id === id) {
      setSession(createEmptySession());
    }
  };

  const handleSelectVoiceProfile = (profile: VoiceProfile | null) => {
    setSession((prev) => ({
      ...prev,
      activeVoiceProfileId: profile?.id ?? null,
      styleSample: profile?.sample ?? "",
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleStyleSampleChange = (styleSample: string) => {
    setSession((prev) => ({
      ...prev,
      activeVoiceProfileId: null,
      styleSample,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveVoiceProfile = (name: string, sample: string) => {
    const profile: VoiceProfile = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `profile-${Date.now()}`,
      name,
      sample,
      builtIn: false,
    };
    const next = [...voiceProfiles, profile];
    setVoiceProfiles(next);
    saveCustomVoiceProfiles(next);
    setSession((prev) => ({
      ...prev,
      activeVoiceProfileId: profile.id,
      styleSample: profile.sample,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDeleteVoiceProfile = (id: string) => {
    const next = voiceProfiles.filter((p) => p.id !== id);
    setVoiceProfiles(next);
    saveCustomVoiceProfiles(next);
    if (session.activeVoiceProfileId === id) {
      setSession((prev) => ({
        ...prev,
        activeVoiceProfileId: null,
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleClear = () => {
    setSession(resetDraftSession());
    setSavedAt(null);
    setError(null);
  };

  const banner = BANNER_CONFIG[activeStage];

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        activeStage={activeStage}
        onStageChange={setActiveStage}
        hasCapture={canGenerate}
        hasDrafts={Boolean(session.drafts)}
        mediaCount={session.mediaAttachments.length}
        analyticsCount={analyticsPosts.length}
        historyCount={history.length}
        onOpenHistory={() => setHistoryOpen(true)}
      />

      <DraftHistoryDrawer
        open={historyOpen}
        items={history}
        activeId={session.id}
        onClose={() => setHistoryOpen(false)}
        onNewDraft={handleNewDraft}
        onSelectDraft={handleSelectHistoryDraft}
        onDeleteDraft={handleDeleteHistoryDraft}
      />

      {/* Bold Color-Blocked Stage Banner + Wavy Transition */}
      <div
        className="relative transition-colors duration-200"
        style={{ backgroundColor: banner.bg }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
          <div className="relative space-y-1.5">
            <div className="flex items-center gap-2.5">
              <SparkleStar fill={banner.starColor} className="hidden h-7 w-7 sm:block" />
              <h1
                className="font-display text-4xl uppercase leading-[0.95] tracking-wide sm:text-5xl md:text-[56px]"
                style={{ color: banner.titleColor }}
              >
                {banner.headline}
              </h1>
            </div>
            <p
              className="max-w-xl text-xs font-semibold sm:pl-9 sm:text-sm"
              style={{ color: banner.subtitleColor }}
            >
              {banner.subtitle}
            </p>
          </div>

          <StarburstBadge
            label={banner.sticker}
            bg={banner.stickerBg}
            fg={banner.stickerFg}
            className="hidden -rotate-6 sm:inline-flex"
          />
        </div>
      </div>

      <WavyDivider topColor={banner.bg} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-10 pt-5 sm:px-6 sm:pt-6">
        {pasteNotice && (
          <div className="pop-card fixed bottom-14 right-5 z-50 rounded-full bg-[#c8f135] px-4 py-2 text-xs font-extrabold text-[#2b140b]">
            {pasteNotice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="pop-card flex items-start gap-2.5 rounded-2xl bg-[#ff3b7f] px-4 py-3 text-xs font-bold text-white"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* STAGE 1: FOCUSED CAPTURE DESK */}
        {activeStage === "capture" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Unified Tactile Source Deck */}
            <Card className="flex flex-col lg:col-span-5">
              <CardHeader className="p-3">
                <div className="grid grid-cols-3 gap-1.5 rounded-full border-2 border-[#2b140b] bg-[#fcefd2] p-1 dark:bg-[#23110b] dark:border-[#ffc83d]">
                  <button
                    type="button"
                    onClick={() => setSourceTab("voice")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer",
                      sourceTab === "voice"
                        ? "border-2 border-[#2b140b] bg-[#ff4d2e] text-white shadow-[2px_2px_0_#2b140b]"
                        : "border-2 border-transparent text-[#5b2414] dark:text-[#e2bfa6] hover:text-foreground"
                    )}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Voice</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceTab("repo")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer",
                      sourceTab === "repo"
                        ? "border-2 border-[#2b140b] bg-[#0b6b3a] text-[#fff7e8] shadow-[2px_2px_0_#2b140b]"
                        : "border-2 border-transparent text-[#5b2414] dark:text-[#e2bfa6] hover:text-foreground"
                    )}
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    <span>Repo</span>
                    {session.urlContext && (
                      <span className="h-2 w-2 rounded-full bg-[#c8f135]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceTab("screenshots")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer",
                      sourceTab === "screenshots"
                        ? "border-2 border-[#2b140b] bg-[#ff3b7f] text-white shadow-[2px_2px_0_#2b140b]"
                        : "border-2 border-transparent text-[#5b2414] dark:text-[#e2bfa6] hover:text-foreground"
                    )}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Pics</span>
                    {session.mediaAttachments.length > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc83d] px-1 font-mono text-[10px] font-bold text-[#2b140b]">
                        {session.mediaAttachments.length}
                      </span>
                    )}
                  </button>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-5">
                {sourceTab === "voice" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex rounded-full border-2 border-[var(--border-soft)] bg-muted p-0.5">
                        <button
                          type="button"
                          onClick={() => setCaptureTab("record")}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                            captureTab === "record"
                              ? "bg-[#2b140b] text-[#ffc83d] dark:bg-[#ffc83d] dark:text-[#2b140b]"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Mic className="h-3 w-3" />
                          Record
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaptureTab("upload")}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                            captureTab === "upload"
                              ? "bg-[#2b140b] text-[#ffc83d] dark:bg-[#ffc83d] dark:text-[#2b140b]"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Upload className="h-3 w-3" />
                          Upload
                        </button>
                      </div>

                      <div className="inline-flex gap-1">
                        {MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setMode(opt.value)}
                            disabled={isProcessing || voiceEngine === "saaras"}
                            className={cn(
                              "rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-40",
                              mode === opt.value
                                ? "bg-[#c8f135] text-[#2b140b] border border-[#2b140b]"
                                : "text-muted-foreground hover:text-foreground border border-transparent"
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[var(--border-soft)] bg-muted/30 px-2.5 py-1.5">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => setVoiceEngine("dictate")}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase cursor-pointer",
                            voiceEngine === "dictate"
                              ? "bg-[#ff4d2e] text-white"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          Dictate
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoiceEngine("saaras")}
                          title="Speak in an Indian language and translate straight to English"
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase cursor-pointer",
                            voiceEngine === "saaras"
                              ? "bg-[#0b6b3a] text-[#fff7e8]"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          Saaras → EN
                        </button>
                      </div>

                      <select
                        aria-label="Spoken language"
                        value={voiceLang}
                        onChange={(e) => setVoiceLang(e.target.value)}
                        className="rounded-full border border-[var(--border-soft)] bg-card px-2 py-0.5 text-[11px] font-bold text-foreground focus:outline-none cursor-pointer"
                      >
                        <option value="auto">Auto-detect</option>
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {captureTab === "record" ? (
                      <VoiceRecorder
                        mode={mode}
                        isProcessing={isProcessing}
                        onTranscribe={handleTranscribe}
                        onError={setError}
                      />
                    ) : (
                      <AudioUploader
                        isProcessing={isProcessing}
                        onTranscribe={handleTranscribe}
                        onError={setError}
                      />
                    )}
                  </div>
                )}

                {sourceTab === "repo" && (
                  <RepoUrlPanel
                    urlContext={session.urlContext}
                    vocabularyTerms={session.vocabularyTerms}
                    isBreakingDownRepo={isBreakingDownRepo}
                    onUrlContextChange={handleUrlContextChange}
                    onVocabularyChange={handleVocabularyChange}
                    onBreakdownRepo={handleBreakdownRepo}
                    onImportDocText={(text) => {
                      setError(null);
                      handleIdeaChange(text);
                    }}
                  />
                )}

                {sourceTab === "screenshots" && (
                  <ScreenshotsPanel
                    mediaAttachments={session.mediaAttachments}
                    onMediaChange={handleMediaChange}
                  />
                )}

                <VocabularyChips
                  vocabularyTerms={session.vocabularyTerms}
                  onVocabularyChange={handleVocabularyChange}
                />
              </CardContent>
            </Card>

            {/* Right: Idea Sheet + Bold Marigold CTA */}
            <div className="lg:col-span-7">
              <TranscriptEditor
                cleanedIdea={session.cleanedIdea}
                rawTranscript={session.rawTranscript}
                lastDictate={session.lastDictate}
                urlContext={session.urlContext}
                mediaAttachments={session.mediaAttachments}
                savedAt={savedAt}
                onChange={handleIdeaChange}
                onClear={handleClear}
                onJumpToSource={(tab) => setSourceTab(tab)}
                onTeachVocabulary={handleTeachVocabulary}
                footer={
                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    {session.drafts && (
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() => setActiveStage("studio")}
                      >
                        <span>Open drafts</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="lg"
                      onClick={() => void handleGenerateAndOpenStudio()}
                      disabled={!canGenerate || isGeneratingFromCapture}
                      className="flex-1 sm:flex-initial"
                    >
                      {isGeneratingFromCapture ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      <span>
                        {isGeneratingFromCapture
                          ? "Drafting posts..."
                          : session.drafts
                            ? "Regenerate & Open Studio"
                            : "Generate Drafts"}
                      </span>
                      {!isGeneratingFromCapture && <ArrowRight className="h-4 w-4" />}
                    </Button>
                  </div>
                }
              />
            </div>
          </div>
        )}

        {/* STAGE 2: DEDICATED PROMO STUDIO */}
        {activeStage === "studio" && (
          <PromoStudio
            cleanedIdea={session.cleanedIdea}
            urlContext={session.urlContext}
            mediaAttachments={session.mediaAttachments}
            styleSample={session.styleSample}
            activeVoiceProfileId={session.activeVoiceProfileId}
            voiceProfiles={voiceProfiles}
            drafts={session.drafts}
            grades={session.grades ?? {}}
            historicalTopTopics={topHistoricalTopics}
            authorLabel={authorLabel}
            onDraftsChange={handleDraftsChange}
            onGradeChange={handleGradeChange}
            onSelectVoiceProfile={handleSelectVoiceProfile}
            onStyleSampleChange={handleStyleSampleChange}
            onSaveVoiceProfile={handleSaveVoiceProfile}
            onDeleteVoiceProfile={handleDeleteVoiceProfile}
            onBack={() => setActiveStage("capture")}
            onNext={() => setActiveStage("cards")}
          />
        )}

        {/* STAGE 3: DEDICATED VISUAL CARD STUDIO */}
        {activeStage === "cards" && (
          <CardStudio
            cleanedIdea={session.cleanedIdea}
            drafts={session.drafts}
            mediaAttachments={session.mediaAttachments}
            urlContext={session.urlContext}
            authorLabel={authorLabel}
            onAuthorLabelChange={setAuthorLabel}
            onBack={() => setActiveStage("studio")}
            onNext={() => setActiveStage("timing")}
          />
        )}

        {/* STAGE 4: TIMING ENGINE */}
        {activeStage === "timing" && (
          <AnalyticsWorkspace
            posts={analyticsPosts}
            drafts={session.drafts}
            onReplacePosts={handleReplacePosts}
            onMergePosts={handleMergePosts}
            onClearPosts={handleClearPosts}
            onBack={() => setActiveStage("cards")}
          />
        )}
      </main>

      {/* Playful Brand Ticker Footer */}
      <footer className="overflow-hidden border-t-2 border-[#2b140b] bg-[#2b140b] py-2.5 text-[#ffc83d]">
        <div className="marquee-track items-center gap-8 font-display text-sm uppercase tracking-wider">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-8">
              <span>{item}</span>
              <span className="text-[#c8f135]">✦</span>
            </span>
          ))}
        </div>
      </footer>
    </div>
  );
}
