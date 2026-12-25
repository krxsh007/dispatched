"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { DictateResult, MediaAttachment, UrlContext } from "@/types/dispatched";

interface TranscriptEditorProps {
  cleanedIdea: string;
  rawTranscript: string;
  lastDictate: DictateResult | null;
  urlContext: UrlContext | null;
  mediaAttachments: MediaAttachment[];
  savedAt: string | null;
  onChange: (value: string) => void;
  onClear: () => void;
  onJumpToSource: (tab: "repo" | "screenshots") => void;
  footer?: React.ReactNode;
}

export function TranscriptEditor({
  cleanedIdea,
  rawTranscript,
  lastDictate,
  urlContext,
  mediaAttachments,
  savedAt,
  onChange,
  onClear,
  onJumpToSource,
  footer,
}: TranscriptEditorProps) {
  const [copied, setCopied] = React.useState(false);
  const [showRaw, setShowRaw] = React.useState(false);

  const trimmed = cleanedIdea.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const charCount = cleanedIdea.length;

  const handleCopy = async () => {
    if (!cleanedIdea) return;
    try {
      await navigator.clipboard.writeText(cleanedIdea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable.
    }
  };

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">Idea Sheet</CardTitle>
          <CardDescription>
            Your cleaned spoken note or repo breakdown—source of truth for every post.
          </CardDescription>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={!cleanedIdea}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            disabled={!cleanedIdea && !rawTranscript && !urlContext && mediaAttachments.length === 0}
            aria-label="Clear workspace"
            title="Clear workspace"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        {/* Attached Source Strip */}
        {(lastDictate || urlContext || mediaAttachments.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {lastDictate && (
              <Badge variant={lastDictate.degraded ? "warning" : "success"}>
                {lastDictate.degraded ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                <span>
                  Dictate
                  {lastDictate.languageCode ? ` · ${lastDictate.languageCode}` : ""}
                </span>
              </Badge>
            )}
            {urlContext && (
              <button
                type="button"
                onClick={() => onJumpToSource("repo")}
                className="cursor-pointer"
              >
                <Badge variant="cobalt" className="hover:brightness-110">
                  {urlContext.repoBreakdown ? (
                    <GitBranch className="h-3 w-3" />
                  ) : (
                    <Globe className="h-3 w-3" />
                  )}
                  <span className="max-w-[180px] truncate">{urlContext.title}</span>
                </Badge>
              </button>
            )}
            {mediaAttachments.length > 0 && (
              <button
                type="button"
                onClick={() => onJumpToSource("screenshots")}
                className="cursor-pointer"
              >
                <Badge variant="brand" className="hover:brightness-110">
                  <ImageIcon className="h-3 w-3" />
                  <span>
                    {mediaAttachments.length}{" "}
                    {mediaAttachments.length === 1 ? "screenshot" : "screenshots"}
                  </span>
                </Badge>
              </button>
            )}
          </div>
        )}

        {lastDictate?.degraded && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Post-processing fell back to the raw transcript: {lastDictate.degraded}
            </span>
          </div>
        )}

        <Textarea
          value={cleanedIdea}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Record a voice note, analyze a public GitHub repo, or just type your rough idea here..."
          className="min-h-[250px] flex-1 rounded-xl bg-muted/20 text-[15px] leading-relaxed"
        />

        {rawTranscript && (
          <div className="rounded-lg border border-border bg-muted/25">
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>Compare raw transcript</span>
              {showRaw ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {showRaw && (
              <div className="border-t border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                {rawTranscript}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">
            {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount} chars
          </span>
          <span>{savedAt ? "Autosaved in browser" : "Guest mode · no login"}</span>
        </div>

        {footer}
      </CardContent>
    </Card>
  );
}
