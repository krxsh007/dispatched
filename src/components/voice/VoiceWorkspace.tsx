"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  GitBranch,
  ImagePlus,
  Loader2,
  MessageCircle,
  Mic,
  Sparkles,
  Upload,
} from "lucide-react";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import { CardStudio } from "@/components/cards/CardStudio";
import { DraftHistoryDrawer } from "@/components/layout/DraftHistoryDrawer";
import { Header, type StudioStage } from "@/components/layout/Header";
import { ShortcutsModal } from "@/components/layout/ShortcutsModal";
import { PromoStudio } from "@/components/studio/PromoStudio";
import { AudioUploader } from "@/components/voice/AudioUploader";
import {
  RepoUrlPanel,
  ScreenshotsPanel,
  VocabularyChips,
  processScreenshotFiles,
} from "@/components/voice/MediaContextInput";
import { TranscriptEditor } from "@/components/voice/TranscriptEditor";
import { VoiceAgentPanel } from "@/components/voice/VoiceAgentPanel";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { extractTopPerformingTopics } from "@/lib/analytics/heatmap";
import { SUPPORTED_LANGUAGES } from "@/lib/sarvam/languages";
import {
  createWorkspaceBackupJson,
  downloadWorkspaceBackup,
  parseWorkspaceBackupJson,
} from "@/lib/storage/backup";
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
  saveDraftHistory,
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
  PostIntent,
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

const POST_INTENT_OPTIONS: Array<{ value: PostIntent; label: string }> = [
  { value: "build", label: "Build / Ship" },
  { value: "til", label: "TIL / Learning" },
  { value: "pr", label: "Merged PR" },
  { value: "take", label: "Tech Take" },
];

const BANNER_CONFIG: Record<
  StudioStage,
  {
    eyebrow: string;
    lead: string;
    accent: string;
    subtitle: string;
  }
> = {
  capture: {
    eyebrow: "Step 01 · Capture",
    lead: "Speak it rough.",
    accent: "Ship it sharp.",
    subtitle:
      "Voice notes, GitHub repos or PRs, learning notes & screenshots—for anything you build or learn in tech.",
  },
  studio: {
    eyebrow: "Step 02 · Studio",
    lead: "Your posts,",
    accent: "ready to ship.",
    subtitle: "Grounded drafts for X, Reddit, LinkedIn & Instagram with live feed previews.",
  },
  cards: {
    eyebrow: "Step 03 · Cards",
    lead: "Visuals that",
    accent: "stop the scroll.",
    subtitle: "16:9 X launch cards & 5-slide 1080×1350 carousels with your screenshots.",
  },
  timing: {
    eyebrow: "Step 04 · Timing",
    lead: "Post when people",
    accent: "are listening.",
    subtitle: "Reddit JSON, CSV exports, Document AI screenshot parsing & .ics peak reminders.",
  },
};

export function VoiceWorkspace() {
  const [activeStage, setActiveStage] = React.useState<StudioStage>("capture");
  const [sourceTab, setSourceTab] = React.useState<SourceTab>("voice");
  const [captureTab, setCaptureTab] = React.useState<"record" | "upload">("record");

  const [session, setSession] = React.useState<DraftSession>(() => createEmptySession());
  const [analyticsPosts, setAnalyticsPosts] = React.useState<AnalyticsPost[]>([]);
  const [history, setHistory] = React.useState<DraftSession[]>([]);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [voiceAgentOpen, setVoiceAgentOpen] = React.useState(false);
  const [latestAudioBlob, setLatestAudioBlob] = React.useState<Blob | null>(null);
  const [loadingStarter, setLoadingStarter] = React.useState<string | null>(null);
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
      setLatestAudioBlob(file);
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
    if (!session.urlContext?.repoBreakdown && !session.urlContext?.activityBreakdown) return;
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
    !session.urlContext?.activityBreakdown &&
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
          postIntent: session.postIntent ?? "build",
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

  const handleTrySampleVoice = async () => {
    setError(null);
    setLoadingStarter("voice");
    try {
      const res = await fetch("/samples/sample-voice-note.wav");
      if (!res.ok) throw new Error("Could not load bundled sample voice note.");
      const blob = await res.blob();
      const file = new File([blob], "sample-voice-note.wav", { type: "audio/wav" });
      await handleTranscribe(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample audio.");
    } finally {
      setLoadingStarter(null);
    }
  };

  const handleTryTilExample = () => {
    setError(null);
    setSession((prev) => ({
      ...prev,
      postIntent: "til",
      cleanedIdea:
        "TIL on Sarvam 105B: setting reasoning_effort to null does not turn off reasoning tokens, so long structured JSON calls can silently return empty content. Switching reasoning_effort to \"none\" cut latency roughly in half and produced clean JSON every time.",
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleTryCommitExample = async () => {
    setError(null);
    setLoadingStarter("commit");
    setSourceTab("repo");
    try {
      const res = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: "https://github.com/krxsh007/dispatched/commit/dfb2f50",
        }),
      });
      const payload = (await res.json().catch(() => null)) as
        | UrlContext
        | { error?: string }
        | null;
      if (!res.ok || !payload || !("url" in payload)) {
        throw new Error(
          payload && "error" in payload && payload.error
            ? payload.error
            : "Could not load sample GitHub commit."
        );
      }
      setSession((prev) => ({
        ...prev,
        postIntent: "pr",
        urlContext: payload,
        cleanedIdea:
          prev.cleanedIdea ||
          `${payload.title}. Expanded Dispatched to handle Build, TIL, PR, and Tech Take posts while wiring all 11 Sarvam APIs behind dedicated server routes.`,
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample commit.");
    } finally {
      setLoadingStarter(null);
    }
  };

  const handleExportBackup = () => {
    const json = createWorkspaceBackupJson({
      session,
      history,
      customVoiceProfiles: voiceProfiles,
      analyticsPosts,
    });
    downloadWorkspaceBackup(json);
  };

  const handleImportBackup = (rawJson: string): { ok: boolean; message: string } => {
    const result = parseWorkspaceBackupJson(rawJson);
    if (!result.ok) {
      return { ok: false, message: result.error };
    }
    const { data } = result;
    const restoredProfiles = [...BUILT_IN_VOICE_PROFILES, ...data.customVoiceProfiles];
    const savedHistory = saveDraftHistory(data.history);
    saveDraftSession(data.session);
    saveCustomVoiceProfiles(restoredProfiles);
    saveAnalyticsPosts(data.analyticsPosts);
    setSession(data.session);
    setHistory(savedHistory);
    setVoiceProfiles(restoredProfiles);
    setAnalyticsPosts(data.analyticsPosts);
    setSavedAt(data.session.updatedAt);
    setError(null);
    return {
      ok: true,
      message: `Restored ${savedHistory.length} drafts & ${data.analyticsPosts.length} analytics posts.`,
    };
  };

  React.useEffect(() => {
    const stageMap: Record<string, StudioStage> = {
      "1": "capture",
      "2": "studio",
      "3": "cards",
      "4": "timing",
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShortcutsOpen(false);
        setHistoryOpen(false);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        if (activeStage === "capture" && canGenerate && !isGeneratingFromCapture) {
          event.preventDefault();
          void handleGenerateAndOpenStudio();
        }
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      const nextStage = stageMap[event.key];
      if (nextStage) {
        event.preventDefault();
        setActiveStage(nextStage);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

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
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <DraftHistoryDrawer
        open={historyOpen}
        items={history}
        activeId={session.id}
        onClose={() => setHistoryOpen(false)}
        onNewDraft={handleNewDraft}
        onSelectDraft={handleSelectHistoryDraft}
        onDeleteDraft={handleDeleteHistoryDraft}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <VoiceAgentPanel
        open={voiceAgentOpen}
        postIntent={session.postIntent ?? "build"}
        languageCode={voiceLang}
        onClose={() => setVoiceAgentOpen(false)}
        onApplyIdea={(idea) => {
          setError(null);
          handleIdeaChange(idea);
        }}
      />

      {/* Calm Editorial Stage Header */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-2 pt-8 sm:px-6 sm:pt-10">
        <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span>{banner.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-serif text-4xl leading-[1.08] tracking-tight text-foreground sm:text-5xl">
          {banner.lead} <em className="italic text-primary">{banner.accent}</em>
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">{banner.subtitle}</p>
        {activeStage === "capture" && (
          <div className="mt-4 inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-muted/60 p-1">
            {POST_INTENT_OPTIONS.map((opt) => {
              const active = (session.postIntent ?? "build") === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setSession((prev) => ({
                      ...prev,
                      postIntent: opt.value,
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-12 pt-5 sm:px-6 sm:pt-6">
        {pasteNotice && (
          <div className="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground shadow-[var(--shadow-md)]">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            <span>{pasteNotice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* STAGE 1: FOCUSED CAPTURE DESK */}
        {activeStage === "capture" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Unified Source Deck */}
            <Card className="flex flex-col lg:col-span-5">
              <CardHeader className="p-3">
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/60 p-1">
                  <button
                    type="button"
                    onClick={() => setSourceTab("voice")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all cursor-pointer",
                      sourceTab === "voice"
                        ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Mic
                      className={cn(
                        "h-3.5 w-3.5",
                        sourceTab === "voice" ? "text-primary" : ""
                      )}
                    />
                    <span>Voice</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceTab("repo")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all cursor-pointer",
                      sourceTab === "repo"
                        ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <GitBranch
                      className={cn(
                        "h-3.5 w-3.5",
                        sourceTab === "repo" ? "text-primary" : ""
                      )}
                    />
                    <span>Repo</span>
                    {session.urlContext && (
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceTab("screenshots")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all cursor-pointer",
                      sourceTab === "screenshots"
                        ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <ImagePlus
                      className={cn(
                        "h-3.5 w-3.5",
                        sourceTab === "screenshots" ? "text-primary" : ""
                      )}
                    />
                    <span>Pics</span>
                    {session.mediaAttachments.length > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-muted px-1 font-mono text-[10px] font-medium text-muted-foreground">
                        {session.mediaAttachments.length}
                      </span>
                    )}
                  </button>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-5">
                {sourceTab === "voice" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex shrink-0 rounded-lg border border-border bg-muted/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => setCaptureTab("record")}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                            captureTab === "record"
                              ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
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
                            "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                            captureTab === "upload"
                              ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Upload className="h-3 w-3" />
                          Upload
                        </button>
                      </div>

                      <div className="inline-flex flex-wrap gap-1">
                        {MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setMode(opt.value)}
                            disabled={isProcessing || voiceEngine === "saaras"}
                            className={cn(
                              "whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40",
                              mode === opt.value
                                ? "bg-primary-soft text-primary-soft-foreground"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-2.5 py-1.5">
                      <div className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => setVoiceEngine("dictate")}
                          className={cn(
                            "rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                            voiceEngine === "dictate"
                              ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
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
                            "inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                            voiceEngine === "saaras"
                              ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <span>Saaras</span>
                          <ArrowRight className="h-3 w-3" />
                          <span>EN</span>
                        </button>
                      </div>

                      <select
                        aria-label="Spoken language"
                        value={voiceLang}
                        onChange={(e) => setVoiceLang(e.target.value)}
                        className="rounded-lg border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/30 cursor-pointer"
                      >
                        <option value="auto">Auto-detect</option>
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setVoiceAgentOpen(true)}
                        title="Talk through your idea with a Sarvam Voice Agent interviewer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
                      >
                        <MessageCircle className="h-3 w-3 text-primary" />
                        <span>Talk it out</span>
                      </button>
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
                emptyStarters={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleTrySampleVoice()}
                      disabled={isProcessing || loadingStarter !== null}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 cursor-pointer"
                    >
                      {loadingStarter === "voice" ? "Loading voice..." : "Try sample voice"}
                    </button>
                    <button
                      type="button"
                      onClick={handleTryTilExample}
                      disabled={isProcessing || loadingStarter !== null}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 cursor-pointer"
                    >
                      Try TIL note
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTryCommitExample()}
                      disabled={isProcessing || loadingStarter !== null}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 cursor-pointer"
                    >
                      {loadingStarter === "commit" ? "Fetching commit..." : "Try GitHub commit"}
                    </button>
                  </div>
                }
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
            postIntent={session.postIntent ?? "build"}
            latestAudioBlob={latestAudioBlob}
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
            onApplyIdea={(idea) => {
              handleIdeaChange(idea);
              setActiveStage("capture");
            }}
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

      {/* Subtle Footer */}
      <footer className="border-t border-border py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-6">
          <span className="font-serif text-sm text-foreground">Dispatched</span>
          <span>Audio-first publishing studio · Guest mode, saved locally</span>
        </div>
      </footer>
    </div>
  );
}
