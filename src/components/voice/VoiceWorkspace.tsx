"use client";

import * as React from "react";
import { AlertCircle, Mic, Upload } from "lucide-react";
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
  createEmptySession,
  loadDraftSession,
  resetDraftSession,
  saveDraftSession,
} from "@/lib/storage/drafts";
import { cn } from "@/lib/utils";
import type {
  DictateMode,
  DictateResult,
  DraftSession,
  MediaAttachment,
  UrlContext,
} from "@/types/dispatched";

const MODE_OPTIONS: Array<{ value: DictateMode; label: string; hint: string }> = [
  { value: "transcribe", label: "Clean", hint: "Polished prose" },
  { value: "codemix", label: "Code-mix", hint: "Natural mixed script" },
  { value: "translit", label: "Romanized", hint: "Latin letters" },
];

export function VoiceWorkspace() {
  const [session, setSession] = React.useState<DraftSession>(() => createEmptySession());
  const [hydrated, setHydrated] = React.useState(false);
  const [captureTab, setCaptureTab] = React.useState<"record" | "upload">("record");
  const [mode, setMode] = React.useState<DictateMode>("transcribe");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedAt, setSavedAt] = React.useState<string | null>(null);

  React.useEffect(() => {
    const loaded = loadDraftSession();
    setSession(loaded);
    if (loaded.cleanedIdea || loaded.rawTranscript) {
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

  const handleIdeaChange = (value: string) => {
    setSession((prev) => ({
      ...prev,
      cleanedIdea: value,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleClear = () => {
    setSession(resetDraftSession());
    setSavedAt(null);
    setError(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Turn a messy voice note into a clean idea
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Record up to 30 seconds or upload an audio clip. Sarvam Dictate removes filler
          words and pauses while keeping your natural phrasing intact.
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
                    ? "bg-card text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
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
                    ? "bg-card text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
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
        onMediaChange={handleMediaChange}
        onUrlContextChange={handleUrlContextChange}
        onVocabularyChange={handleVocabularyChange}
      />
    </div>
  );
}
