"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PlatformPreviews } from "@/components/studio/PlatformPreviews";
import { StyleSampleInput } from "@/components/studio/StyleSampleInput";
import { TweetThreadEditor } from "@/components/studio/TweetThreadEditor";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  InstagramSlide,
  MediaAttachment,
  PlatformDrafts,
  PlatformKey,
  UrlContext,
  VoiceProfile,
} from "@/types/dispatched";

const PLATFORM_TABS: Array<{ key: PlatformKey; label: string }> = [
  { key: "x", label: "X" },
  { key: "reddit", label: "Reddit" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "instagram", label: "Instagram" },
];

interface PromoStudioProps {
  cleanedIdea: string;
  urlContext: UrlContext | null;
  mediaAttachments: MediaAttachment[];
  styleSample: string;
  activeVoiceProfileId: string | null;
  voiceProfiles: VoiceProfile[];
  drafts: PlatformDrafts | null;
  authorLabel: string;
  onDraftsChange: (next: PlatformDrafts) => void;
  onSelectVoiceProfile: (profile: VoiceProfile | null) => void;
  onStyleSampleChange: (sample: string) => void;
  onSaveVoiceProfile: (name: string, sample: string) => void;
  onDeleteVoiceProfile: (id: string) => void;
  onActivePlatformChange?: (platform: PlatformKey) => void;
}

export function PromoStudio({
  cleanedIdea,
  urlContext,
  mediaAttachments,
  styleSample,
  activeVoiceProfileId,
  voiceProfiles,
  drafts,
  authorLabel,
  onDraftsChange,
  onSelectVoiceProfile,
  onStyleSampleChange,
  onSaveVoiceProfile,
  onDeleteVoiceProfile,
  onActivePlatformChange,
}: PromoStudioProps) {
  const [activeTab, setActiveTab] = React.useState<PlatformKey>("x");
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [isGeneratingHooks, setIsGeneratingHooks] = React.useState(false);
  const [hookOptions, setHookOptions] = React.useState<Record<PlatformKey, string[]>>({
    x: [],
    reddit: [],
    linkedin: [],
    instagram: [],
  });
  const [error, setError] = React.useState<string | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const hasIdea = cleanedIdea.trim().length > 0;
  const hasUrl = Boolean(urlContext);
  const hasRepo = Boolean(urlContext?.repoBreakdown);
  const canGenerate = hasIdea || hasUrl;

  const sourceModeLabel =
    hasIdea && hasRepo
      ? "Voice + Repo Hybrid"
      : hasRepo
        ? "Repo-Only Launch"
        : hasIdea && hasUrl
          ? "Voice + URL Context"
          : hasIdea
            ? "Voice Note"
            : "Add voice note or URL";

  const previewImageUrl =
    mediaAttachments[0]?.dataUrl ?? urlContext?.previewImageDataUrl ?? null;

  const handleTabChange = (key: PlatformKey) => {
    setActiveTab(key);
    onActivePlatformChange?.(key);
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "drafts",
          cleanedIdea,
          urlContext: urlContext
            ? { ...urlContext, previewImageDataUrl: null }
            : null,
          mediaAttachments: mediaAttachments.map((m) => ({
            id: m.id,
            name: m.name,
            caption: m.caption,
          })),
          styleSample,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | PlatformDrafts
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : `Generation failed (${response.status}).`;
        throw new Error(message);
      }

      onDraftsChange(payload as PlatformDrafts);
      setHookOptions({ x: [], reddit: [], linkedin: [], instagram: [] });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate platform drafts."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const getCurrentOpening = (): string => {
    if (!drafts) return "";
    if (activeTab === "x") return drafts.x.thread[0] || drafts.x.single;
    if (activeTab === "reddit") return drafts.reddit.title;
    if (activeTab === "linkedin") return drafts.linkedin.post.slice(0, 220);
    return drafts.instagram.slides[0]?.headline || "";
  };

  const handleGenerateHooks = async () => {
    if (!drafts) return;
    const currentOpening = getCurrentOpening();
    if (!currentOpening.trim()) return;

    setError(null);
    setIsGeneratingHooks(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "hooks",
          platform: activeTab,
          currentOpening,
          cleanedIdea,
          urlContext: urlContext
            ? { ...urlContext, previewImageDataUrl: null }
            : null,
          styleSample,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { hooks?: string[]; error?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error || `Hook generation failed (${response.status}).`);
      }

      setHookOptions((prev) => ({
        ...prev,
        [activeTab]: payload?.hooks ?? [],
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate alternate hooks."
      );
    } finally {
      setIsGeneratingHooks(false);
    }
  };

  const handleApplyHook = (hook: string) => {
    if (!drafts) return;
    if (activeTab === "x") {
      const nextThread = [...drafts.x.thread];
      if (nextThread.length > 0) nextThread[0] = hook;
      onDraftsChange({
        ...drafts,
        x: { single: hook, thread: nextThread },
      });
      return;
    }
    if (activeTab === "reddit") {
      onDraftsChange({
        ...drafts,
        reddit: { ...drafts.reddit, title: hook },
      });
      return;
    }
    if (activeTab === "linkedin") {
      const paragraphs = drafts.linkedin.post.split(/\n\n+/);
      if (paragraphs.length > 1) {
        paragraphs[0] = hook;
        onDraftsChange({
          ...drafts,
          linkedin: { post: paragraphs.join("\n\n") },
        });
      } else {
        onDraftsChange({
          ...drafts,
          linkedin: { post: `${hook}\n\n${drafts.linkedin.post}` },
        });
      }
      return;
    }
    const nextSlides = [...drafts.instagram.slides];
    if (nextSlides[0]) {
      nextSlides[0] = { ...nextSlides[0], headline: hook };
      onDraftsChange({
        ...drafts,
        instagram: { ...drafts.instagram, slides: nextSlides },
      });
    }
  };

  const getActiveCopyText = (): string => {
    if (!drafts) return "";
    if (activeTab === "x") {
      return drafts.x.thread.join("\n\n---\n\n");
    }
    if (activeTab === "reddit") {
      return `${drafts.reddit.title}\n\n${drafts.reddit.body}`;
    }
    if (activeTab === "linkedin") {
      return drafts.linkedin.post;
    }
    const slideText = drafts.instagram.slides
      .map((s, i) => `Slide ${i + 1}: ${s.headline}\n${s.body}`)
      .join("\n\n");
    return `${slideText}\n\nCaption:\n${drafts.instagram.caption}`;
  };

  const copyText = async (key: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable.
    }
  };

  const handleOpenComposer = async () => {
    if (!drafts) return;
    if (activeTab === "x") {
      const text = drafts.x.single || drafts.x.thread[0] || "";
      await copyText("composer", text);
      const url = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    if (activeTab === "reddit") {
      const sub = encodeURIComponent(
        drafts.reddit.subreddit.replace(/^r\//i, "").trim() || "SideProject"
      );
      const title = encodeURIComponent(drafts.reddit.title);
      await copyText("composer", drafts.reddit.body);
      window.open(
        `https://www.reddit.com/r/${sub}/submit?title=${title}`,
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }
    if (activeTab === "linkedin") {
      await copyText("composer", drafts.linkedin.post);
      window.open("https://www.linkedin.com/feed/", "_blank", "noopener,noreferrer");
      return;
    }
    await copyText("composer", drafts.instagram.caption);
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
  };

  const updateSlide = (idx: number, patch: Partial<InstagramSlide>) => {
    if (!drafts) return;
    const nextSlides = drafts.instagram.slides.map((s, i) =>
      i === idx ? { ...s, ...patch } : s
    );
    onDraftsChange({
      ...drafts,
      instagram: { ...drafts.instagram, slides: nextSlides },
    });
  };

  const activeHooks = hookOptions[activeTab] ?? [];

  return (
    <section id="studio" className="scroll-mt-20">
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                02
              </span>
              <CardTitle className="font-serif text-xl font-normal tracking-tight">
                Promo Studio
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                Sarvam 105B
              </Badge>
            </div>
            <CardDescription>
              Zero invented claims. Generates grounded drafts for X, Reddit, LinkedIn, and
              Instagram straight from your voice note or linked repo.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={canGenerate ? "success" : "outline"} className="text-[11px]">
              {sourceModeLabel}
            </Badge>
            <Button onClick={handleGenerate} disabled={!canGenerate || isGenerating}>
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : drafts ? (
                <RefreshCw className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {isGenerating
                  ? "Drafting..."
                  : drafts
                    ? "Regenerate drafts"
                    : "Generate drafts"}
              </span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <StyleSampleInput
            profiles={voiceProfiles}
            activeProfileId={activeVoiceProfileId}
            styleSample={styleSample}
            onSelectProfile={onSelectVoiceProfile}
            onStyleChange={onStyleSampleChange}
            onSaveProfile={onSaveVoiceProfile}
            onDeleteProfile={onDeleteVoiceProfile}
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!drafts && !isGenerating && (
            <div className="rounded-xl border border-dashed border-border bg-muted/15 px-6 py-10 text-center">
              <p className="font-serif text-lg text-foreground">
                Ready when you are.
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                Record or upload a voice note above, or paste a public GitHub repository
                URL, then click <strong className="text-foreground">Generate drafts</strong>{" "}
                to produce platform-native copy and live previews.
              </p>
            </div>
          )}

          {isGenerating && !drafts && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/40 lg:col-span-7" />
              <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/40 lg:col-span-5" />
            </div>
          )}

          {drafts && (
            <div className="space-y-5">
              {/* Platform Tabs & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
                  {PLATFORM_TABS.map(({ key, label }) => {
                    const active = activeTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleTabChange(key)}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "border border-border/80 bg-card text-foreground shadow-xs"
                            : "border border-transparent text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleGenerateHooks}
                    disabled={isGeneratingHooks}
                  >
                    {isGeneratingHooks ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span>3 alternate hooks</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText("active", getActiveCopyText())}
                  >
                    {copiedKey === "active" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === "active" ? "Copied" : "Copy draft"}</span>
                  </Button>
                  <Button size="sm" onClick={() => void handleOpenComposer()}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>
                      {copiedKey === "composer"
                        ? "Copied & opened"
                        : activeTab === "x"
                          ? "Open X composer"
                          : activeTab === "reddit"
                            ? "Copy & open Reddit"
                            : activeTab === "linkedin"
                              ? "Copy & open LinkedIn"
                              : "Copy caption & open IG"}
                    </span>
                  </Button>
                </div>
              </div>

              {/* Alternate Hooks Picker */}
              {activeHooks.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/25 p-3.5 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Click to swap the opening line
                  </p>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {activeHooks.map((hook, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleApplyHook(hook)}
                        className="rounded-lg border border-border bg-card p-3 text-left text-xs leading-relaxed text-foreground transition-colors hover:border-foreground/40 cursor-pointer"
                      >
                        <span className="mb-1 block font-mono text-[10px] text-muted-foreground">
                          Option 0{idx + 1}
                        </span>
                        {hook}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Split Editor + Authentic Live Preview */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  {activeTab === "x" && (
                    <TweetThreadEditor
                      single={drafts.x.single}
                      thread={drafts.x.thread}
                      onSingleChange={(single) =>
                        onDraftsChange({ ...drafts, x: { ...drafts.x, single } })
                      }
                      onThreadChange={(thread) =>
                        onDraftsChange({ ...drafts, x: { ...drafts.x, thread } })
                      }
                    />
                  )}

                  {activeTab === "reddit" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-foreground">
                            Subreddit
                          </label>
                          <div className="flex items-center rounded-lg border border-border bg-card px-2.5">
                            <span className="font-mono text-xs text-muted-foreground">
                              r/
                            </span>
                            <input
                              type="text"
                              value={drafts.reddit.subreddit}
                              onChange={(e) =>
                                onDraftsChange({
                                  ...drafts,
                                  reddit: {
                                    ...drafts.reddit,
                                    subreddit: e.target.value.replace(/^r\//i, ""),
                                  },
                                })
                              }
                              className="h-9 w-full bg-transparent px-1 text-sm text-foreground focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                          <label className="text-xs font-medium text-foreground">
                            Post title
                          </label>
                          <Input
                            value={drafts.reddit.title}
                            onChange={(e) =>
                              onDraftsChange({
                                ...drafts,
                                reddit: { ...drafts.reddit, title: e.target.value },
                              })
                            }
                            className="bg-card"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-foreground">
                          Breakdown body
                        </label>
                        <Textarea
                          value={drafts.reddit.body}
                          onChange={(e) =>
                            onDraftsChange({
                              ...drafts,
                              reddit: { ...drafts.reddit, body: e.target.value },
                            })
                          }
                          className="min-h-[260px] bg-card"
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === "linkedin" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-foreground">
                          LinkedIn post
                        </label>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {drafts.linkedin.post.length} chars · hook lands before ~210
                        </span>
                      </div>
                      <Textarea
                        value={drafts.linkedin.post}
                        onChange={(e) =>
                          onDraftsChange({
                            ...drafts,
                            linkedin: { post: e.target.value },
                          })
                        }
                        className="min-h-[300px] bg-card"
                      />
                    </div>
                  )}

                  {activeTab === "instagram" && (
                    <div className="space-y-4">
                      <div className="space-y-3">
                        {drafts.instagram.slides.map((slide, idx) => (
                          <div
                            key={idx}
                            className="space-y-2 rounded-lg border border-border bg-muted/15 p-3"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              <span>Slide 0{idx + 1}</span>
                              <span>1080×1350</span>
                            </div>
                            <Input
                              value={slide.headline}
                              onChange={(e) =>
                                updateSlide(idx, { headline: e.target.value })
                              }
                              placeholder="Slide headline"
                              className="h-8 bg-card text-xs font-medium"
                            />
                            <Textarea
                              value={slide.body}
                              onChange={(e) => updateSlide(idx, { body: e.target.value })}
                              placeholder="Slide copy"
                              className="min-h-[58px] bg-card text-xs"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-foreground">
                          Caption
                        </label>
                        <Textarea
                          value={drafts.instagram.caption}
                          onChange={(e) =>
                            onDraftsChange({
                              ...drafts,
                              instagram: {
                                ...drafts.instagram,
                                caption: e.target.value,
                              },
                            })
                          }
                          className="min-h-[84px] bg-card text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5">
                  <PlatformPreviews
                    platform={activeTab}
                    x={drafts.x}
                    reddit={drafts.reddit}
                    linkedin={drafts.linkedin}
                    instagram={drafts.instagram}
                    authorLabel={authorLabel}
                    previewImageUrl={previewImageUrl}
                  />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
