"use client";

import * as React from "react";
import { Clock, GitBranch, Mic, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DraftSession } from "@/types/dispatched";

interface DraftHistoryDrawerProps {
  open: boolean;
  items: DraftSession[];
  activeId: string;
  onClose: () => void;
  onNewDraft: () => void;
  onSelectDraft: (draft: DraftSession) => void;
  onDeleteDraft: (id: string) => void;
}

function formatRelative(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

function getPreviewTitle(session: DraftSession): string {
  const text = session.cleanedIdea.trim();
  if (text) {
    return text.split(/\r?\n/)[0].slice(0, 72);
  }
  if (session.urlContext?.title) {
    return session.urlContext.title;
  }
  return "Untitled draft";
}

export function DraftHistoryDrawer({
  open,
  items,
  activeId,
  onClose,
  onNewDraft,
  onSelectDraft,
  onDeleteDraft,
}: DraftHistoryDrawerProps) {
  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 bg-[#2b140b]/50 backdrop-blur-[2px]"
      />

      <aside
        role="dialog"
        aria-label="Recent drafts"
        className="relative z-10 flex h-full w-full max-w-sm flex-col border-l-4 border-[#2b140b] bg-[#fff7e8] text-[#2b140b] dark:border-[#ffc83d] dark:bg-[#23110b] dark:text-[#fff7e8]"
      >
        <div className="flex items-center justify-between border-b-2 border-[var(--border-soft)] px-5 py-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl uppercase tracking-wide">
              Recent Drafts
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Last {items.length} saved locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drafts drawer"
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--border)] bg-card text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 border-b-2 border-[var(--border-soft)]">
          <Button
            className="w-full"
            onClick={() => {
              onNewDraft();
              onClose();
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Start new draft</span>
          </Button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {items.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No saved drafts yet. Record a voice note or analyze a repo to save one
              automatically.
            </p>
          ) : (
            items.map((item) => {
              const active = item.id === activeId;
              const gradedCount = Object.keys(item.grades || {}).length;
              return (
                <div
                  key={item.id}
                  className={cn(
                    "group flex flex-col gap-2 rounded-2xl border-2 p-3 transition-all",
                    active
                      ? "border-[#2b140b] bg-[#ffc83d]/35 shadow-[3px_3px_0_#2b140b] dark:border-[#ffc83d] dark:bg-[#3b1e14]"
                      : "border-[var(--border-soft)] bg-card hover:border-[var(--border)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDraft(item);
                      onClose();
                    }}
                    className="w-full text-left cursor-pointer"
                  >
                    <p className="line-clamp-2 text-xs font-bold leading-snug">
                      {getPreviewTitle(item)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {item.lastDictate && (
                        <Badge variant="brand" className="text-[9px] px-1.5 py-0">
                          <Mic className="h-2.5 w-2.5" />
                          Voice
                        </Badge>
                      )}
                      {item.urlContext?.repoBreakdown && (
                        <Badge variant="emerald" className="text-[9px] px-1.5 py-0">
                          <GitBranch className="h-2.5 w-2.5" />
                          Repo
                        </Badge>
                      )}
                      {gradedCount > 0 && (
                        <Badge variant="lime" className="text-[9px] px-1.5 py-0">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          {gradedCount} graded
                        </Badge>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-2.5 w-2.5" />
                      {formatRelative(item.updatedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(item.id)}
                      aria-label="Delete draft"
                      className="rounded-full p-1 hover:bg-[#ff3b7f] hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
