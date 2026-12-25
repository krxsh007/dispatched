"use client";

import * as React from "react";
import {
  AlertCircle,
  GitBranch,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Tag,
  X,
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
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { MediaAttachment, UrlContext } from "@/types/dispatched";

const MAX_ATTACHMENTS = 4;
const MAX_DIMENSION = 1400;
const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

interface MediaContextInputProps {
  mediaAttachments: MediaAttachment[];
  urlContext: UrlContext | null;
  vocabularyTerms: string[];
  isBreakingDownRepo: boolean;
  onMediaChange: (next: MediaAttachment[]) => void;
  onUrlContextChange: (next: UrlContext | null) => void;
  onVocabularyChange: (next: string[]) => void;
  onBreakdownRepo: () => Promise<void>;
}

async function resizeImageToDataUrl(file: File): Promise<string> {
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

export function MediaContextInput({
  mediaAttachments,
  urlContext,
  vocabularyTerms,
  isBreakingDownRepo,
  onMediaChange,
  onUrlContextChange,
  onVocabularyChange,
  onBreakdownRepo,
}: MediaContextInputProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [mediaError, setMediaError] = React.useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = React.useState(false);

  const [urlInput, setUrlInput] = React.useState(urlContext?.url ?? "");
  const [isFetchingUrl, setIsFetchingUrl] = React.useState(false);
  const [urlError, setUrlError] = React.useState<string | null>(null);

  const [vocabInput, setVocabInput] = React.useState("");

  React.useEffect(() => {
    if (urlContext?.url && !urlInput) {
      setUrlInput(urlContext.url);
    }
  }, [urlContext?.url, urlInput]);

  const addImageFiles = React.useCallback(
    async (files: File[]) => {
      setMediaError(null);
      const imageFiles = files.filter((f) => ALLOWED_IMAGE_TYPES.has(f.type.toLowerCase()));

      if (imageFiles.length === 0) {
        setMediaError("Only PNG, JPG, and WebP images are supported.");
        return;
      }

      const remaining = MAX_ATTACHMENTS - mediaAttachments.length;
      if (remaining <= 0) {
        setMediaError(`You can attach up to ${MAX_ATTACHMENTS} screenshots.`);
        return;
      }

      const batch = imageFiles.slice(0, remaining);
      setIsProcessingImage(true);
      try {
        const added: MediaAttachment[] = [];
        for (const file of batch) {
          if (file.size > MAX_RAW_IMAGE_BYTES) {
            setMediaError(`"${file.name}" is larger than 10 MB.`);
            continue;
          }
          const dataUrl = await resizeImageToDataUrl(file);
          added.push({
            id:
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name || `screenshot-${mediaAttachments.length + added.length + 1}.png`,
            dataUrl,
            caption: "",
          });
        }
        if (added.length > 0) {
          onMediaChange([...mediaAttachments, ...added]);
        }
      } catch (err) {
        setMediaError(
          err instanceof Error ? err.message : "Could not process screenshot."
        );
      } finally {
        setIsProcessingImage(false);
      }
    },
    [mediaAttachments, onMediaChange]
  );

  React.useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        event.preventDefault();
        void addImageFiles(imageFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [addImageFiles]);

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    if (files.length > 0) {
      void addImageFiles(files);
    }
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
    if (files.length > 0) {
      void addImageFiles(files);
    }
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onMediaChange(
      mediaAttachments.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  const handleRemoveImage = (id: string) => {
    onMediaChange(mediaAttachments.filter((item) => item.id !== id));
    setMediaError(null);
  };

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

  const mergeTermsIntoVocabulary = (terms: string[]) => {
    const existing = new Set(vocabularyTerms.map((t) => t.toLowerCase()));
    const next = [...vocabularyTerms];
    for (const raw of terms) {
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

  const commitVocabularyInput = (raw: string) => {
    const pieces = raw
      .split(",")
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean);
    if (pieces.length === 0) return;
    mergeTermsIntoVocabulary(pieces);
    setVocabInput("");
  };

  const handleAddRepoTerms = () => {
    const repo = urlContext?.repoBreakdown;
    if (!repo) return;
    const candidates = [
      repo.repo,
      ...repo.languages.slice(0, 3).map((l) => l.name),
      ...repo.dependencies.slice(0, 5),
    ];
    mergeTermsIntoVocabulary(candidates);
  };

  const handleRemoveVocab = (term: string) => {
    onVocabularyChange(vocabularyTerms.filter((t) => t !== term));
  };

  const repo = urlContext?.repoBreakdown ?? null;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="space-y-1">
          <CardTitle>Product &amp; visual context</CardTitle>
          <CardDescription>
            Attach screenshots, link a public website or GitHub repo for codebase analysis,
            or pin exact terms for Dictate.
          </CardDescription>
        </div>
        <Badge variant="outline">Optional · saved locally</Badge>
      </CardHeader>

      <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Screenshots */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
              Screenshots
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {mediaAttachments.length}/{MAX_ATTACHMENTS} · Cmd/Ctrl+V works
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors cursor-pointer",
              isDragging
                ? "border-foreground bg-muted/60"
                : "border-border bg-muted/20 hover:bg-muted/40",
              mediaAttachments.length >= MAX_ATTACHMENTS && "opacity-60"
            )}
          >
            {isProcessingImage ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              <ImagePlus className="h-4 w-4 text-muted-foreground" />
            )}
            <p className="text-xs font-medium text-foreground">
              Drop screenshots, click to browse, or paste from clipboard
            </p>
            <p className="text-[11px] text-muted-foreground">
              PNG, JPG, or WebP · usable across cards &amp; carousels
            </p>
          </div>

          {mediaError && (
            <div className="flex items-start gap-2 rounded-md border border-red-500/25 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{mediaError}</span>
            </div>
          )}

          {mediaAttachments.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {mediaAttachments.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-lg border border-border bg-muted/15"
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
                      onClick={() => handleRemoveImage(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md border border-border/80 bg-background/90 text-foreground hover:bg-background cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-2">
                    <Input
                      value={item.caption}
                      onChange={(e) => handleCaptionChange(item.id, e.target.value)}
                      placeholder="Short caption (optional)"
                      className="h-7 px-2 text-[11px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Website/App URL or GitHub Repo + Dictate Vocabulary */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
              Website, live app, or public GitHub repo
            </span>

            <form onSubmit={handleFetchUrl} className="flex items-center gap-2">
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://github.com/krxsh007/dispatched"
                disabled={isFetchingUrl}
                className="flex-1 text-xs"
              />
              <Button
                type="submit"
                variant="outline"
                size="md"
                disabled={isFetchingUrl || !urlInput.trim()}
              >
                {isFetchingUrl ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                <span>{isFetchingUrl ? "Fetching" : "Fetch"}</span>
              </Button>
            </form>

            {urlError && (
              <div className="flex items-start gap-2 rounded-md border border-red-500/25 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{urlError}</span>
              </div>
            )}

            {urlContext && (
              <div className="overflow-hidden rounded-lg border border-border bg-muted/20">
                {urlContext.previewImageDataUrl ? (
                  <div className="relative aspect-[1200/630] border-b border-border bg-muted/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={urlContext.previewImageDataUrl}
                      alt={urlContext.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="border-b border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                    No preview image found — paste or upload a screenshot on the left.
                  </div>
                )}

                <div className="space-y-2.5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {repo && (
                          <Badge variant="success" className="font-mono text-[10px]">
                            <GitBranch className="h-2.5 w-2.5" />
                            Repo analyzed
                          </Badge>
                        )}
                        <p className="truncate text-xs font-medium text-foreground">
                          {urlContext.title}
                        </p>
                      </div>
                      <p className="truncate font-mono text-[10px] text-muted-foreground">
                        {urlContext.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUrlContextChange(null);
                        setUrlInput("");
                        setUrlError(null);
                      }}
                      aria-label="Clear linked URL"
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {urlContext.description && (
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      {urlContext.description}
                    </p>
                  )}

                  {repo && (
                    <div className="space-y-2.5 border-t border-border/80 pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {repo.stars > 0 && (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            <Star className="h-2.5 w-2.5" />
                            {repo.stars}
                          </Badge>
                        )}
                        {repo.languages.slice(0, 3).map((lang) => (
                          <Badge
                            key={lang.name}
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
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

                      {repo.dependencies.length > 0 && (
                        <p className="line-clamp-1 font-mono text-[10px] text-muted-foreground">
                          Stack: {repo.dependencies.slice(0, 8).join(" · ")}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-0.5">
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
                            {isBreakingDownRepo
                              ? "Analyzing..."
                              : "Break down into Idea"}
                          </span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleAddRepoTerms}
                        >
                          <Tag className="h-3 w-3" />
                          <span>Add stack to vocabulary</span>
                        </Button>
                      </div>
                    </div>
                  )}

                  {!repo && urlContext.headings.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {urlContext.headings.slice(0, 4).map((heading) => (
                        <Badge
                          key={heading}
                          variant="outline"
                          className="max-w-[200px] truncate text-[10px]"
                        >
                          {heading}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dictate Custom Vocabulary */}
          <div className="flex flex-col gap-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                Custom vocabulary
              </span>
              <span className="text-[11px] text-muted-foreground">
                Dictate spelling hints
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={vocabInput}
                onChange={(e) => setVocabInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    commitVocabularyInput(vocabInput);
                  }
                }}
                placeholder="Dispatched, Sarvam, Next.js"
                className="flex-1 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => commitVocabularyInput(vocabInput)}
                disabled={!vocabInput.trim()}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </Button>
            </div>

            {vocabularyTerms.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {vocabularyTerms.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                  >
                    <span>{term}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveVocab(term)}
                      aria-label={`Remove ${term}`}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Press Enter or comma to pin brand names, people, or technical terms so
                Sarvam Dictate spells them accurately.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
