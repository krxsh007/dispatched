"use client";

import * as React from "react";
import { Plus, Scissors, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const X_LIMIT = 280;

interface TweetThreadEditorProps {
  single: string;
  thread: string[];
  onSingleChange: (value: string) => void;
  onThreadChange: (next: string[]) => void;
}

function splitTweetAtBoundary(text: string): [string, string] {
  const clean = text.trim();
  const ideal = Math.min(260, Math.floor(clean.length / 2));

  // Try sentence break near the midpoint first.
  const sentenceMatch = /[.!?]\s+/g;
  let bestSplit = -1;
  let match: RegExpExecArray | null;
  while ((match = sentenceMatch.exec(clean)) !== null) {
    const endIdx = match.index + 1;
    if (endIdx <= X_LIMIT && endIdx >= 40) {
      if (bestSplit === -1 || Math.abs(endIdx - ideal) < Math.abs(bestSplit - ideal)) {
        bestSplit = endIdx;
      }
    }
  }

  if (bestSplit === -1) {
    const slice = clean.slice(0, X_LIMIT);
    bestSplit = slice.lastIndexOf(" ");
    if (bestSplit < 40) bestSplit = Math.min(clean.length, X_LIMIT);
  }

  const first = clean.slice(0, bestSplit).trim();
  const second = clean.slice(bestSplit).trim();
  return [first, second];
}

function CharRing({ count }: { count: number }) {
  const ratio = Math.min(1, count / X_LIMIT);
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const over = count > X_LIMIT;
  const near = !over && count >= 250;

  return (
    <div className="inline-flex items-center gap-1.5">
      <svg className="h-5 w-5 -rotate-90" viewBox="0 0 20 20" aria-hidden="true">
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-border"
        />
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          className={cn(
            over
              ? "text-[var(--accent-red)]"
              : near
                ? "text-amber-500"
                : "text-foreground"
          )}
        />
      </svg>
      <span
        className={cn(
          "font-mono text-[11px] tabular-nums",
          over
            ? "font-medium text-[var(--accent-red)]"
            : near
              ? "text-amber-600 dark:text-amber-400"
              : "text-muted-foreground"
        )}
      >
        {count}/{X_LIMIT}
      </span>
    </div>
  );
}

export function TweetThreadEditor({
  single,
  thread,
  onSingleChange,
  onThreadChange,
}: TweetThreadEditorProps) {
  const handleTweetChange = (idx: number, value: string) => {
    const next = [...thread];
    next[idx] = value;
    onThreadChange(next);
  };

  const handleSplitTweet = (idx: number) => {
    const [first, second] = splitTweetAtBoundary(thread[idx] ?? "");
    const next = [...thread];
    if (second) {
      next.splice(idx, 1, first, second);
    } else {
      next[idx] = first;
    }
    onThreadChange(next);
  };

  const handleAddTweet = () => {
    onThreadChange([...thread, ""]);
  };

  const handleRemoveTweet = (idx: number) => {
    if (thread.length <= 1) return;
    onThreadChange(thread.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      {/* Single post */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">Single post</span>
          <CharRing count={single.length} />
        </div>
        <Textarea
          value={single}
          onChange={(e) => onSingleChange(e.target.value)}
          className={cn(
            "min-h-[96px] bg-card text-sm",
            single.length > X_LIMIT && "border-[var(--accent-red)]"
          )}
        />
      </div>

      {/* Connected Thread */}
      <div className="space-y-3 border-t border-border pt-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">
            Thread ({thread.length} {thread.length === 1 ? "tweet" : "tweets"})
          </span>
          <Button size="sm" variant="outline" onClick={handleAddTweet}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add tweet</span>
          </Button>
        </div>

        <div className="space-y-3">
          {thread.map((tweet, idx) => {
            const over = tweet.length > X_LIMIT;
            return (
              <div key={idx} className="relative flex gap-3">
                <div className="flex flex-col items-center pt-1.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-[10px] font-medium text-foreground">
                    {idx + 1}
                  </span>
                  {idx < thread.length - 1 && (
                    <span className="mt-1.5 w-px flex-1 bg-border" />
                  )}
                </div>

                <div className="flex-1 space-y-1.5 pb-1">
                  <Textarea
                    value={tweet}
                    onChange={(e) => handleTweetChange(idx, e.target.value)}
                    className={cn(
                      "min-h-[82px] bg-card text-sm",
                      over && "border-[var(--accent-red)]"
                    )}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CharRing count={tweet.length} />
                    <div className="flex items-center gap-1.5">
                      {over && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSplitTweet(idx)}
                          className="h-7 border-[var(--accent-red)]/50 text-[11px] text-[var(--accent-red)]"
                        >
                          <Scissors className="h-3 w-3" />
                          <span>Split tweet</span>
                        </Button>
                      )}
                      {thread.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTweet(idx)}
                          aria-label={`Remove tweet ${idx + 1}`}
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
