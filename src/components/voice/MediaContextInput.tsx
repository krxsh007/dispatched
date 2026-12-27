"use client";

import * as React from "react";
import {
  AlertCircle,
  FileText,
  GitBranch,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Tag,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { MediaAttachment, UrlContext } from "@/types/dispatched";

export const MAX_SCREENSHOTS = 6;
const MAX_DIMENSION = 1400;
const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export async function resizeImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not decode image file."));
      element.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas image resizing is unavailable in this browser.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL("image/webp", 0.84);
    if (webp.startsWith("data:image/webp")) {
      return webp;
    }
    return canvas.toDataURL("image/jpeg", 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processScreenshotFiles(
  files: File[],
  existingCount: number
): Promise<{ added: MediaAttachment[]; error: string | null }> {
  const imageFiles = files.filter((f) => ALLOWED_IMAGE_TYPES.has(f.type.toLowerCase()));
  if (imageFiles.length === 0) {
    return { added: [], error: "Only PNG, JPG, and WebP images are supported." };
  }

  const remaining = MAX_SCREENSHOTS - existingCount;
  if (remaining <= 0) {
    return {
      added: [],
      error: `You can attach up to ${MAX_SCREENSHOTS} screenshots.`,
    };
  }

  const added: MediaAttachment[] = [];
  let error: string | null = null;
  for (const file of imageFiles.slice(0, remaining)) {
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      error = `"${file.name}" is larger than 10 MB.`;
      continue;
    }
    const dataUrl = await resizeImageToDataUrl(file);
    added.push({
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name || `screenshot-${existingCount + added.length + 1}.png`,
      dataUrl,
      caption: "",
    });
  }

  return { added, error };
}

function cleanImportedDocText(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 3200);
}

/* ---------- Repo / Website URL Panel ---------- */
export function RepoUrlPanel({
  urlContext,
  vocabularyTerms,
  isBreakingDownRepo,
  onUrlContextChange,
  onVocabularyChange,
  onBreakdownRepo,
  onImportDocText,
}: {
  urlContext: UrlContext | null;
  vocabularyTerms: string[];
  isBreakingDownRepo: boolean;
  onUrlContextChange: (next: UrlContext | null) => void;
  onVocabularyChange: (next: string[]) => void;
  onBreakdownRepo: () => Promise<void>;
  onImportDocText?: (text: string, fileName: string) => void;
}) {
  const [urlInput, setUrlInput] = React.useState(urlContext?.url ?? "");
  const [isFetchingUrl, setIsFetchingUrl] = React.useState(false);
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const [docNotice, setDocNotice] = React.useState<string | null>(null);
  const docInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleDocUpload = async (file: File) => {
    setUrlError(null);
    setDocNotice(null);
    if (file.size > 512 * 1024) {
      setUrlError(`"${file.name}" is larger than 512 KB.`);
      return;
    }
    try {
      const raw = await file.text();
      const cleaned = cleanImportedDocText(raw);
      if (!cleaned) {
        setUrlError(`"${file.name}" didn't contain readable text.`);
        return;
      }
      onImportDocText?.(cleaned, file.name);
      setDocNotice(`Loaded ${file.name} into Cleaned Idea`);
    } catch {
      setUrlError(`Could not read "${file.name}".`);
    }
  };

  React.useEffect(() => {
    if (urlContext?.url && !urlInput) {
      setUrlInput(urlContext.url);
    }
  }, [urlContext?.url, urlInput]);

  const handleFetchUrl = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const target = urlInput.trim();
    if (!target) {
      setUrlError("Paste a public website, app, or GitHub URL.");
      return;
    }

    setUrlError(null);
    setIsFetchingUrl(true);
    try {
      const response = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });

      const payload = (await response.json().catch(() => null)) as
        | UrlContext
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : `Could not fetch URL (${response.status}).`;
        throw new Error(message);
      }

      const data = payload as UrlContext;
      onUrlContextChange(data);
      setUrlInput(data.url);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : "Could not fetch URL.");
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleAddRepoTerms = () => {
    const repo = urlContext?.repoBreakdown;
    if (!repo) return;
    const candidates = [
      repo.repo,
      ...repo.languages.slice(0, 3).map((l) => l.name),
      ...repo.dependencies.slice(0, 5),
    ];
    const existing = new Set(vocabularyTerms.map((t) => t.toLowerCase()));
    const next = [...vocabularyTerms];
    for (const raw of candidates) {
      const term = raw.trim().slice(0, 80);
      if (!term) continue;
      const key = term.toLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      next.push(term);
      if (next.length >= 50) break;
    }
    onVocabularyChange(next);
  };

  const repo = urlContext?.repoBreakdown ?? null;
  const activity = urlContext?.activityBreakdown ?? null;

  return (
    <div className="flex flex-col gap-3.5">
      <form onSubmit={handleFetchUrl} className="flex items-center gap-2">
        <Input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="GitHub repo / PR / commit / issue, or article URL"
          disabled={isFetchingUrl}
          className="flex-1 bg-muted/25 text-xs"
        />
        <Button
          type="submit"
          variant="ink"
          size="md"
          disabled={isFetchingUrl || !urlInput.trim()}
        >
          {isFetchingUrl ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Globe className="h-3.5 w-3.5" />
          )}
          <span>{isFetchingUrl ? "Fetching" : "Analyze"}</span>
        </Button>
      </form>

      {urlError && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[11px] text-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{urlError}</span>
        </div>
      )}

      {urlContext ? (
        <div className="overflow-hidden rounded-xl border border-border bg-muted/20">
          {urlContext.previewImageDataUrl && (
            <div className="relative aspect-[1200/630] border-b border-border bg-muted/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={urlContext.previewImageDataUrl}
                alt={urlContext.title}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="space-y-3 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {repo && (
                    <Badge variant="cobalt" className="font-mono text-[10px]">
                      <GitBranch className="h-2.5 w-2.5" />
                      Codebase
                    </Badge>
                  )}
                  {activity && (
                    <Badge variant="emerald" className="font-mono text-[10px] uppercase">
                      <GitBranch className="h-2.5 w-2.5" />
                      {activity.kind}
                      {activity.number ? ` #${activity.number}` : ""}
                      {activity.sha ? ` ${activity.sha}` : ""}
                    </Badge>
                  )}
                  <p className="truncate text-xs font-semibold text-foreground">
                    {urlContext.title}
                  </p>
                </div>
                {urlContext.description ? (
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {urlContext.description}
                  </p>
                ) : !repo && !activity && !urlContext.limitedContext && urlContext.bodyExcerpt ? (
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {urlContext.bodyExcerpt}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  onUrlContextChange(null);
                  setUrlInput("");
                  setUrlError(null);
                }}
                aria-label="Clear linked URL"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {urlContext.limitedContext && (
              <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] leading-relaxed text-foreground">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                <div>
                  <p className="font-semibold text-warning">
                    Client-rendered site — only the title was readable
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {urlContext.contextNotice ||
                      "Paste its public GitHub repo URL, record a quick voice note, or add 1–2 sentences in Cleaned Idea so drafts stay accurate."}
                  </p>
                </div>
              </div>
            )}

            {activity && (
              <div className="space-y-2.5 border-t border-border pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activity.state && (
                    <Badge variant={activity.state === "merged" ? "emerald" : "outline"} className="font-mono text-[10px]">
                      {activity.state}
                    </Badge>
                  )}
                  {(typeof activity.additions === "number" || typeof activity.deletions === "number") && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      +{activity.additions ?? 0} / -{activity.deletions ?? 0}
                    </Badge>
                  )}
                  {activity.changedFiles.length > 0 && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {activity.changedFilesCount ?? activity.changedFiles.length} files
                    </Badge>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={() => void onBreakdownRepo()}
                  disabled={isBreakingDownRepo}
                >
                  {isBreakingDownRepo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isBreakingDownRepo ? "Analyzing..." : `Break down ${activity.kind.toUpperCase()} into Idea`}
                  </span>
                </Button>
              </div>
            )}

            {repo && (
              <div className="space-y-2.5 border-t border-border pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {repo.stars > 0 && (
                    <Badge variant="warning" className="font-mono text-[10px]">
                      <Star className="h-2.5 w-2.5" />
                      {repo.stars}
                    </Badge>
                  )}
                  {repo.languages.slice(0, 3).map((lang) => (
                    <Badge key={lang.name} variant="cobalt" className="font-mono text-[10px]">
                      {lang.name} {lang.percent}%
                    </Badge>
                  ))}
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {repo.fileTree.length} files
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {repo.recentCommits.length} commits
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => void onBreakdownRepo()}
                    disabled={isBreakingDownRepo}
                  >
                    {isBreakingDownRepo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isBreakingDownRepo ? "Analyzing..." : "Break down into Idea"}
                    </span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleAddRepoTerms}>
                    <Tag className="h-3 w-3" />
                    <span>Add stack terms</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-muted/15 px-4 py-6 text-center">
          <p className="text-xs font-medium text-foreground">
            Link a public GitHub repo or website
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            For GitHub repos, Dispatched pulls real languages, dependencies, file tree,
            recent commits, and a CORS-safe preview image—no clone required.
          </p>
        </div>
      )}

      {onImportDocText && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-foreground">
              Private repo?
            </p>
            <p className="text-[10px] text-muted-foreground">
              {docNotice || "Drop in your README.md or a .txt summary — zero auth needed."}
            </p>
          </div>
          <input
            ref={docInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleDocUpload(file);
              e.target.value = "";
            }}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => docInputRef.current?.click()}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Upload README</span>
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------- Screenshots Panel ---------- */
export function ScreenshotsPanel({
  mediaAttachments,
  onMediaChange,
}: {
  mediaAttachments: MediaAttachment[];
  onMediaChange: (next: MediaAttachment[]) => void;
}) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [captioningId, setCaptioningId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleAutoCaption = async (item: MediaAttachment) => {
    setError(null);
    setCaptioningId(item.id);
    try {
      const response = await fetch("/api/token-factory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "caption",
          imageDataUrl: item.dataUrl,
          contextHint: item.name,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        caption?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.caption) {
        throw new Error(payload?.error || `Auto-caption failed (${response.status}).`);
      }
      onMediaChange(
        mediaAttachments.map((m) =>
          m.id === item.id ? { ...m, caption: payload.caption! } : m
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not caption screenshot.");
    } finally {
      setCaptioningId(null);
    }
  };

  const handleFiles = async (files: File[]) => {
    setError(null);
    setIsProcessing(true);
    try {
      const result = await processScreenshotFiles(files, mediaAttachments.length);
      if (result.error) setError(result.error);
      if (result.added.length > 0) {
        onMediaChange([...mediaAttachments, ...result.added]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process screenshot.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) void handleFiles(files);
          e.target.value = "";
        }}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
          if (files.length > 0) void handleFiles(files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors cursor-pointer",
          isDragging
            ? "border-primary bg-primary-soft/60"
            : "border-border bg-muted/30 hover:border-border-strong hover:bg-muted/50"
        )}
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlus className="h-4 w-4" />
          )}
        </div>
        <p className="text-xs font-semibold text-foreground">
          Drop screenshots, browse, or press Cmd/Ctrl+V anywhere
        </p>
        <p className="text-[11px] text-muted-foreground">
          {mediaAttachments.length}/{MAX_SCREENSHOTS} attached · PNG, JPG, WebP
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[11px] text-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {mediaAttachments.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          {mediaAttachments.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-xl border border-border bg-muted/20"
            >
              <div className="relative aspect-video bg-muted/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.dataUrl}
                  alt={item.caption || item.name}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    onMediaChange(mediaAttachments.filter((m) => m.id !== item.id))
                  }
                  aria-label={`Remove ${item.name}`}
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card/90 text-foreground shadow-[var(--shadow-sm)] hover:bg-card cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1 p-1.5">
                <Input
                  value={item.caption}
                  onChange={(e) =>
                    onMediaChange(
                      mediaAttachments.map((m) =>
                        m.id === item.id ? { ...m, caption: e.target.value } : m
                      )
                    )
                  }
                  placeholder="Optional caption"
                  className="h-7 flex-1 bg-card px-2 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => void handleAutoCaption(item)}
                  disabled={captioningId === item.id}
                  title="Auto-caption screenshot via Token Factory (Gemma 4)"
                  aria-label="Auto-caption screenshot"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary transition-colors hover:bg-muted disabled:opacity-50 cursor-pointer"
                >
                  {captioningId === item.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Compact Vocabulary Chips ---------- */
export function VocabularyChips({
  vocabularyTerms,
  onVocabularyChange,
}: {
  vocabularyTerms: string[];
  onVocabularyChange: (next: string[]) => void;
}) {
  const [vocabInput, setVocabInput] = React.useState("");

  const commit = (raw: string) => {
    const pieces = raw
      .split(",")
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean);
    if (pieces.length === 0) return;

    const existing = new Set(vocabularyTerms.map((t) => t.toLowerCase()));
    const next = [...vocabularyTerms];
    for (const term of pieces) {
      const key = term.toLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      next.push(term);
      if (next.length >= 50) break;
    }
    onVocabularyChange(next);
    setVocabInput("");
  };

  return (
    <div className="space-y-2 border-t border-border pt-3.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <Tag className="h-3 w-3 text-muted-foreground" />
          Dictate vocabulary hints
        </span>
        <span className="text-muted-foreground">Optional</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          value={vocabInput}
          onChange={(e) => setVocabInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit(vocabInput);
            }
          }}
          placeholder="Dispatched, Sarvam, Next.js"
          className="h-8 flex-1 bg-muted/20 text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => commit(vocabInput)}
          disabled={!vocabInput.trim()}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
      {vocabularyTerms.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {vocabularyTerms.map((term) => (
            <span
              key={term}
              className="inline-flex items-center gap-1 rounded-full border border-info/25 bg-info-soft px-2.5 py-0.5 text-[11px] font-medium text-info"
            >
              {term}
              <button
                type="button"
                onClick={() =>
                  onVocabularyChange(vocabularyTerms.filter((t) => t !== term))
                }
                aria-label={`Remove ${term}`}
                className="hover:opacity-70 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
