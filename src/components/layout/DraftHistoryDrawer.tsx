"use client";

import * as React from "react";
import { Clock, Download, GitBranch, Mic, Plus, ShieldCheck, Trash2, Upload, X } from "lucide-react";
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
  onExportBackup?: () => void;
  onImportBackup?: (rawJson: string) => { ok: boolean; message: string };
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
  onExportBackup,
  onImportBackup,
}: DraftHistoryDrawerProps) {
  const backupInputRef = React.useRef<HTMLInputElement | null>(null);
  const [backupStatus, setBackupStatus] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setBackupStatus(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const handleImportFile = async (file: File) => {
    if (!onImportBackup) return;
    try {
      const raw = await file.text();
      const result = onImportBackup(raw);
      setBackupStatus(result);
    } catch {
      setBackupStatus({ ok: false, message: `Could not read "${file.name}".` });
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
        aria-label="Recent drafts"
        className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-border bg-card text-foreground shadow-[var(--shadow-md)]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="space-y-0.5">
            <h2 className="font-serif text-xl tracking-tight">
              Recent Drafts
            </h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              Last {items.length} saved locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drafts drawer"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-border p-4">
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
                    "group flex flex-col gap-2 rounded-2xl border p-3 transition-colors",
                    active
                      ? "border-primary/40 bg-primary-soft shadow-[var(--shadow-sm)]"
                      : "border-border bg-card hover:border-border-strong hover:bg-muted/40"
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
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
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
                      className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {(onExportBackup || onImportBackup) && (
          <div className="space-y-2 border-t border-border bg-muted/30 p-4">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Workspace Backup (.json)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {onExportBackup && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onExportBackup();
                    setBackupStatus({ ok: true, message: "Backup exported." });
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                </Button>
              )}
              {onImportBackup && (
                <>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImportFile(file);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => backupInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import</span>
                  </Button>
                </>
              )}
            </div>
            {backupStatus && (
              <p
                className={cn(
                  "text-[11px] font-medium",
                  backupStatus.ok ? "text-success" : "text-danger"
                )}
              >
                {backupStatus.message}
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
