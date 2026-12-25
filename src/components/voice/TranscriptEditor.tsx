"use client";

import * as React from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Copy, Trash2 } from "lucide-react";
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
import type { DictateResult } from "@/types/dispatched";

interface TranscriptEditorProps {
  cleanedIdea: string;
  rawTranscript: string;
  lastDictate: DictateResult | null;
  savedAt: string | null;
  onChange: (value: string) => void;
  onClear: () => void;
}

export function TranscriptEditor({
  cleanedIdea,
  rawTranscript,
  lastDictate,
  savedAt,
  onChange,
  onClear,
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
      // Clipboard API unavailable in restricted contexts.
    }
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle>Cleaned idea</CardTitle>
          <CardDescription>
            Editable text autosaved in your browser&apos;s local storage.
          </CardDescription>
        </div>
        <div className="flex items-center gap-1.5">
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
            disabled={!cleanedIdea && !rawTranscript}
            aria-label="Clear transcript"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        {lastDictate && (
          <div className="flex flex-wrap items-center gap-1.5">
            {lastDictate.languageCode && (
              <Badge variant="outline" className="font-mono">
                {lastDictate.languageCode}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {lastDictate.model}
            </Badge>
            {lastDictate.degraded ? (
              <Badge variant="warning">
                <AlertTriangle className="h-3 w-3" />
                Raw fallback
              </Badge>
            ) : (
              <Badge variant="success">Cleaned</Badge>
            )}
          </div>
        )}

        {lastDictate?.degraded && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Post-processing fell back to the raw transcript: {lastDictate.degraded}
            </span>
          </div>
        )}

        <Textarea
          value={cleanedIdea}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Record or upload a voice note on the left, or start typing your rough idea here..."
          className="min-h-[240px] flex-1 bg-muted/15"
        />

        {rawTranscript && (
          <div className="rounded-lg border border-border bg-muted/20">
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>Raw transcript</span>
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

        <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">
            {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount} chars
          </span>
          <span>
            {savedAt ? "Saved locally" : "Guest mode · no login required"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
