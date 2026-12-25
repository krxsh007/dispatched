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
import { CardStudio } from "@/components/cards/CardStudio";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  BUILT_IN_VOICE_PROFILES,
  createEmptySession,
  loadDraftSession,
  loadVoiceProfiles,
  resetDraftSession,
  saveCustomVoiceProfiles,
  saveDraftSession,
} from "@/lib/storage/drafts";
import { cn } from "@/lib/utils";
import type {
  DictateMode,
  DictateResult,
  DraftSession,
  MediaAttachment,
  PlatformDrafts,
  UrlContext,
  VoiceProfile,
} from "@/types/dispatched";

type SourceTab = "voice" | "repo" | "screenshots";

const MODE_OPTIONS: Array<{ value: DictateMode; label: string }> = [
  { value: "transcribe", label: "Clean" },
  { value: "codemix", label: "Code-mix" },
  { value: "translit", label: "Romanized" },
];

export function VoiceWorkspace() {
  const [activeStage, setActiveStage] = React.useState<StudioStage>("capture");
  const [sourceTab, setSourceTab] = React.useState<SourceTab>("voice");
  const [captureTab, setCaptureTab] = React.useState<"record" | "upload">("record");

  const [session, setSession] = React.useState<DraftSession>(() => createEmptySession());
  const [voiceProfiles, setVoiceProfiles] = React.useState<VoiceProfile[]>(
    BUILT_IN_VOICE_PROFILES
  );
  const [authorLabel, setAuthorLabel] = React.useState("Dispatched");
  const [hydrated, setHydrated] = React.useState(false);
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
    setVoiceProfiles(loadVoiceProfiles());
    if (loaded.cleanedIdea || loaded.rawTranscript || loaded.drafts) {
      setSavedAt(loaded.updatedAt);
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    saveDraftSession(session);
    setSavedAt(new Date().toISOString());
  }, [hydrated, session]);

  // Global Cmd/Ctrl+V screenshot paste across all stages/tabs.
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
            `Attached ${result.added.length} screenshot${result.added.length > 1 ? "s" : ""} from clipboard.`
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
        formData.append("language_code", "auto");
        formData.append("mode", mode);
        if (session.vocabularyTerms.length > 0) {
          formData.append("vocabulary", JSON.stringify(session.vocabularyTerms));
        }

        const response = await fetch("/api/dictate", {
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
    [mode, session.vocabularyTerms]
  );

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

  const canGenerate =
    session.cleanedIdea.trim().length > 0 || Boolean(session.urlContext);

  const handleGenerateAndOpenStudio = async () => {
    if (!canGenerate) {
      setActiveStage("studio");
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

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        activeStage={activeStage}
        onStageChange={setActiveStage}
        hasCapture={canGenerate}
        hasDrafts={Boolean(session.drafts)}
        mediaCount={session.mediaAttachments.length}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {pasteNotice && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-500/30 bg-emerald-500 text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
            {pasteNotice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* STAGE 1: FOCUSED CAPTURE DESK */}
        {activeStage === "capture" && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
                  Speak it rough.{" "}
                  <span className="italic text-[var(--primary)]">Publish it sharp.</span>
                </h1>
                <p className="text-sm text-muted-foreground">
                  Drop a 30s voice note, link a public GitHub repo, or paste screenshots—then
                  open the studio.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Unified Source Deck (ONE clean tabbed card) */}
              <Card className="flex flex-col lg:col-span-5">
                <CardHeader className="p-3">
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                    <button
                      type="button"
                      onClick={() => setSourceTab("voice")}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer",
                        sourceTab === "voice"
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Voice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSourceTab("repo")}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer",
                        sourceTab === "repo"
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      <span>Repo</span>
                      {session.urlContext && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--secondary-accent)]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSourceTab("screenshots")}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer",
                        sourceTab === "screenshots"
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Images</span>
                      {session.mediaAttachments.length > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--primary)] px-1 font-mono text-[10px] text-white">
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
                        <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                          <button
                            type="button"
                            onClick={() => setCaptureTab("record")}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                              captureTab === "record"
                                ? "bg-card text-foreground shadow-xs"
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
                              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                              captureTab === "upload"
                                ? "bg-card text-foreground shadow-xs"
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
                              disabled={isProcessing}
                              className={cn(
                                "rounded-md px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer",
                                mode === opt.value
                                  ? "bg-[var(--secondary-accent)]/15 text-[#2340d6] dark:text-[#8ea3ff]"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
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

              {/* Right: Idea Sheet + Primary Stage CTA */}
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
                  footer={
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                      {session.drafts && (
                        <Button
                          variant="outline"
                          size="lg"
                          onClick={() => setActiveStage("studio")}
                        >
                          <span>Open existing drafts</span>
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
                            ? "Drafting all 4 platforms..."
                            : session.drafts
                              ? "Regenerate & Open Studio"
                              : "Generate Drafts & Open Studio"}
                        </span>
                        {!isGeneratingFromCapture && <ArrowRight className="h-4 w-4" />}
                      </Button>
                    </div>
                  }
                />
              </div>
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
            authorLabel={authorLabel}
            onDraftsChange={handleDraftsChange}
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
          />
        )}
      </main>
    </div>
  );
}
