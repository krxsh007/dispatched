"use client";

import * as React from "react";
import { Loader2, Mic, RotateCcw, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DictateMode } from "@/types/dispatched";

const MAX_RECORD_SECONDS = 30;
const BAR_COUNT = 28;

interface VoiceRecorderProps {
  mode: DictateMode;
  isProcessing: boolean;
  onTranscribe: (file: File) => Promise<void>;
  onError: (message: string | null) => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function extensionForMime(mimeType: string): string {
  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.min(totalSeconds, MAX_RECORD_SECONDS));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VoiceRecorder({
  mode,
  isProcessing,
  onTranscribe,
  onError,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [recordedFile, setRecordedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [levels, setLevels] = React.useState<number[]>(() => Array(BAR_COUNT).fill(0.08));

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const timerRef = React.useRef<number | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const startedAtRef = React.useRef<number>(0);

  const cleanupMedia = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      cleanupMedia();
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [cleanupMedia, previewUrl]);

  const stopRecording = React.useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
    cleanupMedia();
    setLevels(Array(BAR_COUNT).fill(0.08));
  }, [cleanupMedia]);

  const startRecording = React.useCallback(async () => {
    onError(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      onError(
        "Microphone recording is not available in this browser. Switch to the Upload tab to add an audio file."
      );
      return;
    }

    if (typeof MediaRecorder === "undefined") {
      onError(
        "MediaRecorder is not supported in this browser. Use the Upload tab instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size === 0) {
          onError("No audio was captured. Please try recording again.");
          return;
        }
        const ext = extensionForMime(finalMime);
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, {
          type: finalMime,
        });
        setRecordedFile(file);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      };

      // Live level visualizer
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (AudioContextCtor) {
        const audioCtx = new AudioContextCtor();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(data);
          const next = Array.from({ length: BAR_COUNT }, (_, idx) => {
            const sample = data[idx % data.length] ?? 0;
            return Math.max(0.08, Math.min(1, sample / 180));
          });
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setRecordedFile(null);
      setElapsed(0);
      startedAtRef.current = Date.now();
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        const seconds = (Date.now() - startedAtRef.current) / 1000;
        setElapsed(seconds);
        if (seconds >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 100);
    } catch (error) {
      cleanupMedia();
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        onError(
          "Microphone access was denied. Allow mic permission in your browser or use the Upload tab."
        );
      } else {
        onError(
          error instanceof Error
            ? `Could not start recording: ${error.message}`
            : "Could not access microphone."
        );
      }
    }
  }, [cleanupMedia, onError, previewUrl, stopRecording]);

  const handleReset = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setRecordedFile(null);
    setElapsed(0);
    onError(null);
  };

  const progressPct = Math.min(100, (elapsed / MAX_RECORD_SECONDS) * 100);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                isRecording
                  ? "bg-[var(--primary)] animate-pulse"
                  : recordedFile
                    ? "bg-emerald-500"
                    : "bg-muted-foreground/40"
              )}
            />
            <span>{isRecording ? "Recording..." : recordedFile ? "Clip ready" : "Ready"}</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {formatTime(elapsed)} / 00:{MAX_RECORD_SECONDS}
          </span>
        </div>

        <div
          aria-hidden="true"
          className="flex h-14 items-center justify-between gap-1 px-1"
        >
          {levels.map((level, idx) => (
            <span
              key={idx}
              className={cn(
                "w-full rounded-full transition-[height,background-color] duration-75",
                isRecording
                  ? "bg-gradient-to-t from-[var(--primary)] to-amber-400"
                  : recordedFile
                    ? "bg-[var(--secondary-accent)]/45"
                    : "bg-border"
              )}
              style={{
                height: `${Math.round(level * 100)}%`,
                minHeight: "4px",
              }}
            />
          ))}
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border/70">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-100",
              isRecording
                ? "bg-gradient-to-r from-[var(--primary)] to-amber-400"
                : "bg-[var(--secondary-accent)]"
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {previewUrl && !isRecording && (
        <div className="rounded-lg border border-border bg-muted/20 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate font-mono text-[11px]">
              {recordedFile?.name ?? "recording"}
            </span>
            {recordedFile && (
              <span className="shrink-0 font-mono text-[11px]">
                {(recordedFile.size / 1024).toFixed(0)} KB
              </span>
            )}
          </div>
          <audio controls src={previewUrl} className="h-9 w-full" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!isRecording ? (
          <Button
            onClick={startRecording}
            disabled={isProcessing}
            variant={recordedFile ? "outline" : "primary"}
            className="flex-1"
          >
            <Mic className="h-4 w-4" />
            <span>{recordedFile ? "Record again" : "Start recording"}</span>
          </Button>
        ) : (
          <Button onClick={stopRecording} variant="danger" className="flex-1">
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop recording</span>
          </Button>
        )}

        {recordedFile && !isRecording && (
          <>
            <Button
              onClick={() => void onTranscribe(recordedFile)}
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
            <Button
              onClick={handleReset}
              disabled={isProcessing}
              variant="ghost"
              size="icon"
              aria-label="Discard recording"
              title="Discard recording"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Up to 30 seconds per clip via Sarvam Dictate ({mode}). Stumbles, filler words, and
        natural English or code-mixing are handled automatically.
      </p>
    </div>
  );
}
