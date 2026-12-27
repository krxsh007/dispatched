"use client";

import * as React from "react";
import { Check, Copy, Loader2, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PostIntent, UrlContext } from "@/types/dispatched";

interface StrategistMessage {
  role: "user" | "assistant";
  text: string;
}

interface CoworkDrawerProps {
  open: boolean;
  postIntent: PostIntent;
  cleanedIdea: string;
  urlContext: UrlContext | null;
  onClose: () => void;
  onUseAsIdea?: (text: string) => void;
}

const STARTER_PROMPTS = [
  "Plan a crisp 3-day post series from this.",
  "Give me 4 distinct dev-friendly post angles.",
  "Suggest 3 sharp follow-up posts I could write next.",
];

export function CoworkDrawer({
  open,
  postIntent,
  cleanedIdea,
  urlContext,
  onClose,
  onUseAsIdea,
}: CoworkDrawerProps) {
  const [messages, setMessages] = React.useState<StrategistMessage[]>([]);
  const [conversationId, setConversationId] = React.useState<string | null>(null);
  const [input, setInput] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const sendMessage = async (prompt: string) => {
    const clean = prompt.trim();
    if (!clean || isLoading) return;
    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: clean }]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/cowork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          conversationId,
          postIntent,
          cleanedIdea,
          urlContext: urlContext
            ? {
                url: urlContext.url,
                title: urlContext.title,
                description: urlContext.description,
                headings: urlContext.headings,
                previewImageDataUrl: null,
              }
            : null,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        reply?: string;
        conversationId?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.reply) {
        throw new Error(payload?.error || `Cowork request failed (${response.status}).`);
      }

      if (payload.conversationId) {
        setConversationId(payload.conversationId);
      }
      setMessages((prev) => [...prev, { role: "assistant", text: payload.reply! }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Cowork strategist.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
      />

      <aside
        role="dialog"
        aria-label="Cowork content strategist"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card text-foreground shadow-[var(--shadow-md)]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="space-y-0.5">
            <h2 className="font-serif text-xl tracking-tight">Content Strategist</h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              Sarvam Cowork · Stateful Managed Agent
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMessages([]);
                  setConversationId(null);
                  setError(null);
                }}
              >
                Reset
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close strategist drawer"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="space-y-3 py-6">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ask your stateful Cowork agent to turn this note, PR, or repo into a
                multi-post series, test angles, or brainstorm follow-ups.
              </p>
              <div className="flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex flex-col gap-1",
                  msg.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                    msg.role === "user"
                      ? "bg-foreground text-background"
                      : "border border-border bg-muted/40 text-foreground"
                  )}
                >
                  {msg.text}
                </div>
                {msg.role === "assistant" && (
                  <div className="flex items-center gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(msg.text);
                        setCopiedIdx(idx);
                        window.setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <Check className="h-3 w-3 text-success" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedIdx === idx ? "Copied" : "Copy"}</span>
                    </button>
                    {onUseAsIdea && (
                      <button
                        type="button"
                        onClick={() => {
                          onUseAsIdea(msg.text);
                          onClose();
                        }}
                        className="text-[10px] font-medium text-primary hover:underline cursor-pointer"
                      >
                        Use as Idea
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {isLoading && (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-border bg-muted/40 px-3.5 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Strategist is thinking...</span>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[11px] text-danger">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-border bg-muted/20 p-4"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for angles, series, or critiques..."
            disabled={isLoading}
            className="flex-1 text-xs"
          />
          <Button type="submit" size="icon" disabled={!input.trim() || isLoading} aria-label="Send message">
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>
      </aside>
    </div>
  );
}
