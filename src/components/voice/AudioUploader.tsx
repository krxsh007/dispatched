"use client";

import * as React from "react";
import { FileAudio, Loader2, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACCEPT_ATTR = ".wav,.mp3,.webm,.m4a,.ogg,.opus,.aac,.flac,audio/*";
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const SAMPLE_AUDIO_PATH = "/samples/sample-voice-note.wav";

interface AudioUploaderProps {
  isProcessing: boolean;
  onTranscribe: (file: File) => Promise<void>;
  onError: (message: string | null) => void;
}

export function AudioUploader({
  isProcessing,
  onTranscribe,
  onError,
}: AudioUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isLoadingSample, setIsLoadingSample] = React.useState(false);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectFile = React.useCallback(
    (file: File) => {
      onError(null);
      if (file.size === 0) {
        onError("The selected file is empty.");
        return;
      }
      if (file.size > MAX_AUDIO_BYTES) {
        onError("Audio file exceeds the 15 MB limit.");
        return;
      }
      setSelectedFile(file);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
    },
    [onError]
  );

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) selectFile(file);
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) selectFile(file);
  };

  const handleLoadSample = async () => {
    onError(null);
    setIsLoadingSample(true);
    try {
      const response = await fetch(SAMPLE_AUDIO_PATH);
      if (!response.ok) {
        throw new Error("Sample audio file could not be loaded.");
      }
      const blob = await response.blob();
      const file = new File([blob], "sample-voice-note.wav", {
        type: blob.type || "audio/wav",
      });
      selectFile(file);
    } catch (error) {
      onError(
        error instanceof Error ? error.message : "Could not load sample audio clip."
      );
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    onError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handleInputChange}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors cursor-pointer",
          isDragging
            ? "border-primary bg-primary-soft/50"
            : "border-border bg-muted/30 hover:border-border-strong hover:bg-muted/50"
        )}
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
          <Upload className="h-4 w-4" />
        </div>
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-foreground">
            Drop an audio file or click to browse
          </p>
          <p className="text-[11px] text-muted-foreground">
            WAV, MP3, WebM, M4A, OGG, AAC, or FLAC · up to 15 MB
          </p>
        </div>
      </div>

      {selectedFile && previewUrl && (
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileAudio className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate font-mono text-[11px] text-foreground">
                {selectedFile.name}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-[11px] text-muted-foreground">
                {(selectedFile.size / 1024).toFixed(0)} KB
              </span>
              <button
                type="button"
                onClick={handleClear}
                aria-label="Remove audio file"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <audio controls src={previewUrl} className="h-9 w-full" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={handleLoadSample}
          disabled={isProcessing || isLoadingSample}
          className="flex-1"
        >
          {isLoadingSample ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileAudio className="h-4 w-4" />
          )}
          <span>Use sample voice note</span>
        </Button>

        {selectedFile && (
          <Button
            onClick={() => void onTranscribe(selectedFile)}
            disabled={isProcessing}
            className="flex-1"
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{isProcessing ? "Cleaning..." : "Clean with Dictate"}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
