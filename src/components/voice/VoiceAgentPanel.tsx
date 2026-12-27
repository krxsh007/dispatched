"use client";

import * as React from "react";
import { Loader2, Mic, Send, Sparkles, Square, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PostIntent, VoiceAgentTurn } from "@/types/dispatched";

interface VoiceAgentPanelProps {
  open: boolean;
  postIntent: PostIntent;
  languageCode: string;
  onClose: () => void;
  onApplyIdea: (idea: string) => void;
}

const OPENING_QUESTIONS: Record<PostIntent, string> = {
  build: "What did you build, and what specific frustration does it solve?",
  til: "What concept or quirk clicked for you today, and what surprised you most?",
  pr: "What broke or felt messy before this PR, and what was the exact fix?",
  take: "What engineering take is on your mind, and what real example backs it up?",
};

export function VoiceAgentPanel({
  open,
  postIntent,
  languageCode,
  onClose,
  onApplyIdea,
}: VoiceAgentPanelProps) {
  const [turns, setTurns] = React.useState<VoiceAgentTurn[]>([]);
  const [textInput, setTextInput] = React.useState("");
  const [isRecording, setIsRecording] = React.useState(false);
  const [isThinking, setIsThinking] = React.useState(false);
  const [isCompiling, setIsCompiling] = React.useState(false);
  const [speakReplies, setSpeakReplies] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setTurns([
      {
        role: "assistant",
        text: OPENING_QUESTIONS[postIntent],
        createdAt: new Date().toISOString(),
      },
    ]);
    setError(null);
    setTextInput("");
  }, [open, postIntent]);

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const sendUserText = async (userText: string) => {
    const clean = userText.trim();
    if (!clean) return;
    setError(null);

    const userTurn: VoiceAgentTurn = {
      role: "user",
      text: clean,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...turns, userTurn];
    setTurns(nextHistory);
    setTextInput("");
    setIsThinking(true);

    try {
      const response = await fetch("/api/voice-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "turn",
          postIntent,
          history: turns,
          userMessage: clean,
          languageCode: languageCode === "auto" ? "en-IN" : languageCode,
          speakReply: speakReplies,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        reply?: string;
        audioBase64?: string | null;
        mimeType?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.reply) {
        throw new Error(payload?.error || `Voice Agent failed (${response.status}).`);
      }

      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          text: payload.reply!,
          createdAt: new Date().toISOString(),
        },
      ]);

      if (payload.audioBase64 && audioRef.current) {
        audioRef.current.src = `data:${payload.mimeType || "audio/wav"};base64,${payload.audioBase64}`;
        void audioRef.current.play().catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Voice Agent.");
    } finally {
      setIsThinking(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone recording is not available in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 200) return;
        setIsThinking(true);
        try {
          const formData = new FormData();
          formData.append("file", new File([blob], "turn.webm", { type: blob.type }));
          formData.append("language_code", languageCode);
          const endpoint = languageCode !== "auto" && languageCode !== "en-IN" ? "/api/saaras" : "/api/dictate";
          const res = await fetch(endpoint, { method: "POST", body: formData });
          const data = (await res.json().catch(() => null)) as {
            text?: string;
            transcript?: string;
            error?: string;
          } | null;
          if (!res.ok) {
            throw new Error(data?.error || "Could not transcribe voice reply.");
          }
          const spoken = (data?.text || data?.transcript || "").trim();
          if (spoken) {
            setIsThinking(false);
            await sendUserText(spoken);
          } else {
            setIsThinking(false);
          }
        } catch (err) {
          setIsThinking(false);
          setError(err instanceof Error ? err.message : "Could not transcribe clip.");
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError("Could not access microphone. Check browser permissions or type below.");
    }
  };

  const handleCompile = async () => {
    const userCount = turns.filter((t) => t.role === "user").length;
    if (userCount === 0) return;
    setError(null);
    setIsCompiling(true);
    try {
      const response = await fetch("/api/voice-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "compile",
          postIntent,
          history: turns,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        idea?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.idea) {
        throw new Error(payload?.error || "Could not compile interview.");
      }
      onApplyIdea(payload.idea);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not compile interview.");
    } finally {
      setIsCompiling(false);
    }
  };

  if (!open) return null;

  const userTurns = turns.filter((t) => t.role === "user").length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Talk it out voice agent"
        className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card text-foreground shadow-[var(--shadow-md)]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="space-y-0.5">
            <h2 className="font-serif text-xl tracking-tight">Talk It Out</h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              Sarvam Voice Agent · 105b-conversations + Bulbul
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              title={speakReplies ? "Mute spoken replies" : "Speak replies aloud"}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                speakReplies
                  ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
                  : "border-border bg-card text-muted-foreground"
              )}
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close voice agent"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <audio ref={audioRef} className="hidden" />

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {turns.map((turn, idx) => (
            <div
              key={idx}
              className={cn(
                "flex",
                turn.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  turn.role === "user"
                    ? "bg-foreground text-background"
                    : "border border-border bg-muted/50 text-foreground"
                )}
              >
                {turn.text}
              </div>
            </div>
          ))}
          {isThinking && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-border bg-muted/50 px-3.5 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Listening & thinking...</span>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-5 mb-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[11px] text-danger">
            {error}
          </div>
        )}

        <div className="space-y-3 border-t border-border bg-muted/20 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendUserText(textInput);
            }}
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              size="icon"
              variant={isRecording ? "danger" : "outline"}
              onClick={isRecording ? stopRecording : () => void startRecording()}
              disabled={isThinking || isCompiling}
              aria-label={isRecording ? "Stop recording answer" : "Record spoken answer"}
            >
              {isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </Button>
            <Input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={isRecording ? "Recording... tap stop when done" : "Type or tap mic to answer..."}
              disabled={isThinking || isRecording || isCompiling}
              className="flex-1 text-xs"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!textInput.trim() || isThinking || isRecording || isCompiling}
              aria-label="Send answer"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">
              {userTurns} answer{userTurns === 1 ? "" : "s"} captured
            </span>
            <Button
              size="sm"
              onClick={() => void handleCompile()}
              disabled={userTurns === 0 || isThinking || isCompiling}
            >
              {isCompiling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{isCompiling ? "Compiling..." : "Send to Idea Sheet"}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
