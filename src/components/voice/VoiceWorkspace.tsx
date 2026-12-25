"use client";

import * as React from "react";
import { AlertCircle, Mic, Upload } from "lucide-react";
import { CardStudio } from "@/components/cards/CardStudio";
import { PromoStudio } from "@/components/studio/PromoStudio";
import { AudioUploader } from "@/components/voice/AudioUploader";
import { MediaContextInput } from "@/components/voice/MediaContextInput";
import { TranscriptEditor } from "@/components/voice/TranscriptEditor";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

const MODE_OPTIONS: Array<{ value: DictateMode; label: string; hint: string }> = [
  { value: "transcribe", label: "Clean", hint: "Polished prose" },
  { value: "codemix", label: "Code-mix", hint: "Natural mixed script" },
  { value: "translit", label: "Romanized", hint: "Latin letters" },
];

export function VoiceWorkspace() {
  const [session, setSession] = React.useState<DraftSession>(() => createEmptySession());
  const [voiceProfiles, setVoiceProfiles] = React.useState<VoiceProfile[]>(
    BUILT_IN_VOICE_PROFILES
  );
  const [authorLabel, setAuthorLabel] = React.useState("Dispatched");
  const [hydrated, setHydrated] = React.useState(false);
  const [captureTab, setCaptureTab] = React.useState<"record" | "upload">("record");
  const [mode, setMode] = React.useState<DictateMode>("transcribe");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [isBreakingDownRepo, setIsBreakingDownRepo] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Editorial Hero */}
      <section id="capture" className="scroll-mt-20 space-y-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-red)]" />
            <span>01 · Capture &amp; Source Context</span>
          </div>
          <h1 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
            Speak it rough. Publish it sharp.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Record a 30-second voice note or link a public GitHub repository. Every
            draft, thread, and launch card stays grounded in your actual words and code.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader className="gap-3">
              <div className="space-y-1">
                <CardTitle>Voice capture</CardTitle>
                <CardDescription>
                  Record directly in your browser or upload an existing audio clip.
                </CardDescription>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setCaptureTab("record");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    captureTab === "record"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "border border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Record</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCaptureTab("upload");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    captureTab === "upload"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "border border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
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

              <div className="border-t border-border pt-4">
                <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                  Output mode
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {MODE_OPTIONS.map((option) => {
                    const active = mode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setMode(option.value)}
                        disabled={isProcessing}
                        title={option.hint}
                        className={cn(
                          "rounded-md border px-2 py-1.5 text-center text-xs font-medium transition-colors cursor-pointer disabled:opacity-50",
                          active
                            ? "border-foreground/30 bg-muted text-foreground"
                            : "border-border bg-transparent text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-7">
            <TranscriptEditor
              cleanedIdea={session.cleanedIdea}
              rawTranscript={session.rawTranscript}
              lastDictate={session.lastDictate}
              savedAt={savedAt}
              onChange={handleIdeaChange}
              onClear={handleClear}
            />
          </div>
        </div>

        <MediaContextInput
          mediaAttachments={session.mediaAttachments}
          urlContext={session.urlContext}
          vocabularyTerms={session.vocabularyTerms}
          isBreakingDownRepo={isBreakingDownRepo}
          onMediaChange={handleMediaChange}
          onUrlContextChange={handleUrlContextChange}
          onVocabularyChange={handleVocabularyChange}
          onBreakdownRepo={handleBreakdownRepo}
        />
      </section>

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
      />

      <CardStudio
        cleanedIdea={session.cleanedIdea}
        drafts={session.drafts}
        mediaAttachments={session.mediaAttachments}
        urlContext={session.urlContext}
        authorLabel={authorLabel}
        onAuthorLabelChange={setAuthorLabel}
      />
    </div>
  );
}
