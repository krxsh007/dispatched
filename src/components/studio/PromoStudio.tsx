"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Languages,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  UserCheck,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { QualityGrader } from "@/components/grader/QualityGrader";
import { CoworkDrawer } from "@/components/studio/CoworkDrawer";
import { PlatformPreviews } from "@/components/studio/PlatformPreviews";
import { StyleSampleInput } from "@/components/studio/StyleSampleInput";
import { TweetThreadEditor } from "@/components/studio/TweetThreadEditor";
import { convertAudioBlobToTrimmedWav } from "@/lib/audio/wav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { INDIAN_LANGUAGES, getLanguageLabel } from "@/lib/sarvam/languages";
import { cn } from "@/lib/utils";
import type {
  InstagramDraft,
  InstagramSlide,
  LinkedInDraft,
  MediaAttachment,
  PlatformDrafts,
  PlatformKey,
  PostIntent,
  PrismGrade,
  RedditDraft,
  TokenFactoryModel,
  TranslationResult,
  UrlContext,
  VoiceProfile,
  XDraft,
} from "@/types/dispatched";

const PLATFORM_TABS: Array<{
  key: PlatformKey;
  label: string;
  activeClass: string;
  dotColor: string;
}> = [
  {
    key: "x",
    label: "X",
    activeClass: "bg-card text-foreground shadow-[var(--shadow-sm)]",
    dotColor: "#2748ff",
  },
  {
    key: "reddit",
    label: "Reddit",
    activeClass: "bg-card text-foreground shadow-[var(--shadow-sm)]",
    dotColor: "#ff4d2e",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    activeClass: "bg-card text-foreground shadow-[var(--shadow-sm)]",
    dotColor: "#0a66c2",
  },
  {
    key: "instagram",
    label: "Instagram",
    activeClass: "bg-card text-foreground shadow-[var(--shadow-sm)]",
    dotColor: "#ff3b7f",
  },
];

interface PromoStudioProps {
  postIntent: PostIntent;
  latestAudioBlob: Blob | null;
  cleanedIdea: string;
  urlContext: UrlContext | null;
  mediaAttachments: MediaAttachment[];
  styleSample: string;
  activeVoiceProfileId: string | null;
  voiceProfiles: VoiceProfile[];
  drafts: PlatformDrafts | null;
  grades: Partial<Record<PlatformKey, PrismGrade>>;
  historicalTopTopics: string[];
  authorLabel: string;
  onDraftsChange: (next: PlatformDrafts) => void;
  onGradeChange: (platform: PlatformKey, grade: PrismGrade) => void;
  onSelectVoiceProfile: (profile: VoiceProfile | null) => void;
  onStyleSampleChange: (sample: string) => void;
  onSaveVoiceProfile: (name: string, sample: string) => void;
  onDeleteVoiceProfile: (id: string) => void;
  onApplyIdea?: (idea: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export function PromoStudio({
  postIntent,
  latestAudioBlob,
  cleanedIdea,
  urlContext,
  mediaAttachments,
  styleSample,
  activeVoiceProfileId,
  voiceProfiles,
  drafts,
  grades,
  historicalTopTopics,
  authorLabel,
  onDraftsChange,
  onGradeChange,
  onSelectVoiceProfile,
  onStyleSampleChange,
  onSaveVoiceProfile,
  onDeleteVoiceProfile,
  onApplyIdea,
  onBack,
  onNext,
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

  // Mayura / Sarvam Translate state
  const [targetLang, setTargetLang] = React.useState("hi-IN");
  const [isTranslating, setIsTranslating] = React.useState(false);
  const [translation, setTranslation] = React.useState<TranslationResult | null>(null);

  // Bulbul v3 TTS audio ear-test state
  const [isSynthesizing, setIsSynthesizing] = React.useState(false);
  const [audioDataUrl, setAudioDataUrl] = React.useState<string | null>(null);
  const [audioMeta, setAudioMeta] = React.useState<{ lang: string; speaker: string } | null>(null);

  // Content Studio (voice cloning) state
  const [isCloning, setIsCloning] = React.useState(false);

  // Token Factory (open-weight 2nd opinion) state
  const [tfModel, setTfModel] = React.useState<TokenFactoryModel>("gemma4");
  const [isGettingSecondOpinion, setIsGettingSecondOpinion] = React.useState(false);
  const [secondOpinion, setSecondOpinion] = React.useState<{
    text: string;
    model: string;
  } | null>(null);

  // Cowork Content Strategist drawer state
  const [coworkOpen, setCoworkOpen] = React.useState(false);

  React.useEffect(() => {
    setTranslation(null);
    setAudioDataUrl(null);
    setAudioMeta(null);
    setSecondOpinion(null);
  }, [activeTab]);

  const hasIdea = cleanedIdea.trim().length > 0;
  const hasUrl = Boolean(urlContext);
  const hasRepo = Boolean(urlContext?.repoBreakdown);
  const canGenerate = hasIdea || hasUrl;

  const sourceModeLabel =
    hasIdea && hasRepo
      ? "Voice + Repo"
      : hasRepo
        ? "Repo-Only"
        : hasIdea && hasUrl
          ? "Voice + URL"
          : hasIdea
            ? "Voice Note"
            : hasUrl
              ? "URL-Only"
              : "No source yet";

  const productImages = React.useMemo(() => {
    const items: Array<{ id: string; label: string; dataUrl: string }> = [];
    for (const m of mediaAttachments) {
      if (m.dataUrl) {
        items.push({ id: m.id, label: m.caption || m.name, dataUrl: m.dataUrl });
      }
    }
    if (urlContext?.previewImageDataUrl && !urlContext.repoBreakdown) {
      items.push({
        id: "og-image",
        label: "URL preview",
        dataUrl: urlContext.previewImageDataUrl,
      });
    }
    return items;
  }, [mediaAttachments, urlContext?.previewImageDataUrl, urlContext?.repoBreakdown]);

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
          postIntent,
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
      onDraftsChange({ ...drafts, x: { single: hook, thread: nextThread } });
      return;
    }
    if (activeTab === "reddit") {
      onDraftsChange({ ...drafts, reddit: { ...drafts.reddit, title: hook } });
      return;
    }
    if (activeTab === "linkedin") {
      const paragraphs = drafts.linkedin.post.split(/\n\n+/);
      if (paragraphs.length > 1) {
        paragraphs[0] = hook;
        onDraftsChange({ ...drafts, linkedin: { post: paragraphs.join("\n\n") } });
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
    if (activeTab === "x") return drafts.x.thread.join("\n\n---\n\n");
    if (activeTab === "reddit") return `${drafts.reddit.title}\n\n${drafts.reddit.body}`;
    if (activeTab === "linkedin") return drafts.linkedin.post;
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

  const handleCloneVoice = async () => {
    const text = (translation?.translatedText || getActiveCopyText()).trim().slice(0, 500);
    if (!text) return;
    setError(null);
    setIsCloning(true);
    try {
      const formData = new FormData();
      formData.append("text", text);
      formData.append("language_code", translation?.targetLanguageCode || "en-IN");

      if (latestAudioBlob) {
        try {
          const wavFile = await convertAudioBlobToTrimmedWav(latestAudioBlob, 11);
          formData.append("ref_audio", wavFile, wavFile.name);
        } catch {
          formData.append("use_sample", "true");
        }
      } else {
        formData.append("use_sample", "true");
      }

      const response = await fetch("/api/voice-clone", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as {
        audioBase64?: string;
        mimeType?: string;
        languageCode?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.audioBase64) {
        throw new Error(payload?.error || `Voice clone failed (${response.status}).`);
      }
      setAudioDataUrl(
        `data:${payload.mimeType || "audio/wav"};base64,${payload.audioBase64}`
      );
      setAudioMeta({
        lang: payload.languageCode || "en-IN",
        speaker: latestAudioBlob ? "My Voice (Content Studio)" : "Sample Clone (Content Studio)",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clone voice.");
    } finally {
      setIsCloning(false);
    }
  };

  const handleSecondOpinion = async () => {
    const current = getActiveCopyText().trim();
    if (!current) return;
    setError(null);
    setIsGettingSecondOpinion(true);
    try {
      const response = await fetch("/api/token-factory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "second-opinion",
          model: tfModel,
          platform: activeTab,
          currentDraft: current,
          cleanedIdea,
          postIntent,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        text?: string;
        model?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.text) {
        throw new Error(payload?.error || `Token Factory failed (${response.status}).`);
      }
      setSecondOpinion({ text: payload.text, model: payload.model || tfModel });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch second opinion.");
    } finally {
      setIsGettingSecondOpinion(false);
    }
  };

  const applySecondOpinion = () => {
    if (!drafts || !secondOpinion) return;
    const text = secondOpinion.text.trim();
    if (activeTab === "x") {
      onDraftsChange({ ...drafts, x: { ...drafts.x, single: text.slice(0, 280) } });
    } else if (activeTab === "reddit") {
      onDraftsChange({ ...drafts, reddit: { ...drafts.reddit, body: text } });
    } else if (activeTab === "linkedin") {
      onDraftsChange({ ...drafts, linkedin: { post: text } });
    } else {
      onDraftsChange({ ...drafts, instagram: { ...drafts.instagram, caption: text } });
    }
    setSecondOpinion(null);
  };

  const handleOpenComposer = async () => {
    if (!drafts) return;
    if (activeTab === "x") {
      const text = drafts.x.single || drafts.x.thread[0] || "";
      await copyText("composer", text);
      window.open(
        `https://x.com/intent/post?text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer"
      );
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

  const handleTranslate = async (langCode: string) => {
    const sourceText = getActiveCopyText();
    if (!sourceText.trim()) return;
    setError(null);
    setTargetLang(langCode);
    setIsTranslating(true);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText,
          targetLanguageCode: langCode,
          sourceLanguageCode: "en-IN",
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | TranslationResult
        | { error?: string }
        | null;
      if (!response.ok || !payload || !("translatedText" in payload)) {
        throw new Error(
          payload && "error" in payload && payload.error
            ? payload.error
            : `Translation failed (${response.status}).`
        );
      }
      setTranslation(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not translate draft.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleListen = async (textOverride?: string, langOverride?: string) => {
    const spoken = (textOverride ?? getActiveCopyText()).trim();
    if (!spoken) return;
    const langCode = langOverride ?? "en-IN";
    setError(null);
    setIsSynthesizing(true);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: spoken.slice(0, 2200),
          languageCode: langCode,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { audioBase64?: string; mimeType?: string; speaker?: string; error?: string }
        | null;
      if (!response.ok || !payload?.audioBase64) {
        throw new Error(payload?.error || `Audio synthesis failed (${response.status}).`);
      }
      setAudioDataUrl(`data:${payload.mimeType || "audio/wav"};base64,${payload.audioBase64}`);
      setAudioMeta({ lang: getLanguageLabel(langCode), speaker: payload.speaker || "shubh" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate audio preview.");
    } finally {
      setIsSynthesizing(false);
    }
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
    <div className="flex flex-col gap-5">
      {/* Stage Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Capture</span>
          </Button>
          <div>
            <h1 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl leading-none">
              Promo Studio
            </h1>
          </div>
          <Badge variant={canGenerate ? "cobalt" : "outline"}>{sourceModeLabel}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCoworkOpen(true)}
            title="Plan post angles or a series with Sarvam Cowork"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-primary" />
            <span>Strategist</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleGenerate()}
            disabled={!canGenerate || isGenerating}
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : drafts ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{isGenerating ? "Drafting..." : drafts ? "Regenerate" : "Generate"}</span>
          </Button>
          <Button size="sm" onClick={onNext}>
            <span>Design Visual Cards</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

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
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!drafts && !isGenerating && (
        <Card className="border-dashed bg-card/60">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="font-serif text-2xl text-foreground">
              No drafts generated yet
            </h2>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              Go back to Capture to add a voice note or GitHub repo, or click below if your
              source is already ready.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button variant="outline" onClick={onBack}>
                <ArrowLeft className="h-4 w-4" />
                Back to Capture
              </Button>
              <Button onClick={() => void handleGenerate()} disabled={!canGenerate}>
                <Sparkles className="h-4 w-4" />
                Generate all 4 platforms
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isGenerating && !drafts && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card lg:col-span-5" />
        </div>
      )}

      {drafts && (
        <div className="flex flex-col gap-5">
          {/* Platform Tabs + Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1">
              {PLATFORM_TABS.map(({ key, label, activeClass, dotColor }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? activeClass
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span>{label}</span>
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
                  <Wand2 className="h-3.5 w-3.5 text-info" />
                )}
                <span>3 alternate hooks</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleListen()}
                disabled={isSynthesizing || isCloning}
                title="Hear your draft read aloud with Bulbul v3"
              >
                {isSynthesizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-success" />
                )}
                <span>Listen</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleCloneVoice()}
                disabled={isCloning || isSynthesizing}
                title={
                  latestAudioBlob
                    ? "Hear draft in your cloned voice (Content Studio)"
                    : "Hear draft via Content Studio sample voice clone"
                }
              >
                {isCloning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                )}
                <span>My Voice</span>
              </Button>

              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 shadow-[var(--shadow-sm)]">
                <select
                  aria-label="Open-weight Token Factory model"
                  value={tfModel}
                  onChange={(e) => setTfModel(e.target.value as TokenFactoryModel)}
                  className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="gemma4" className="bg-card text-foreground">Gemma 4</option>
                  <option value="qwen38-27b" className="bg-card text-foreground">Qwen 38</option>
                  <option value="deepseekv4.1-flash-1017" className="bg-card text-foreground">DeepSeek v4.1</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleSecondOpinion()}
                  disabled={isGettingSecondOpinion}
                  className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer disabled:opacity-50"
                >
                  {isGettingSecondOpinion ? "..." : "Alt"}
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 shadow-[var(--shadow-sm)]">
                <Languages className="h-3.5 w-3.5 text-info" />
                <select
                  aria-label="Translate draft to Indian language"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer"
                >
                  {INDIAN_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-card text-foreground">
                      {lang.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleTranslate(targetLang)}
                  disabled={isTranslating}
                  className="rounded-md bg-primary px-2.5 py-0.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                >
                  {isTranslating ? "..." : "Go"}
                </button>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={() => void copyText("active", getActiveCopyText())}
              >
                {copiedKey === "active" ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === "active" ? "Copied" : "Copy"}</span>
              </Button>
              <Button size="sm" variant="ink" onClick={() => void handleOpenComposer()}>
                <ExternalLink className="h-3.5 w-3.5" />
                <span>
                  {copiedKey === "composer"
                    ? "Copied & opened"
                    : activeTab === "x"
                      ? "Post on X"
                      : activeTab === "reddit"
                        ? "Open Reddit"
                        : activeTab === "linkedin"
                          ? "Open LinkedIn"
                          : "Open Instagram"}
                </span>
              </Button>
            </div>
          </div>

          {/* Audio Ear-Test / Content Studio Voice Clone Player */}
          {audioDataUrl && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-muted px-4 py-3 shadow-[var(--shadow-sm)]">
              <Badge variant="emerald" className="font-mono text-[10px]">
                {audioMeta?.speaker || "Bulbul v3"} · {audioMeta?.lang}
              </Badge>
              <audio controls src={audioDataUrl} className="h-9 flex-1 min-w-[200px]" />
              <a
                href={audioDataUrl}
                download={`dispatched-${activeTab}.wav`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Download className="h-3 w-3" />
                <span>.wav</span>
              </a>
              <button
                type="button"
                onClick={() => setAudioDataUrl(null)}
                aria-label="Close audio player"
                className="rounded-full p-1 text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Token Factory Second Opinion Card */}
          {secondOpinion && (
            <div className="space-y-2.5 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-sm)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="cobalt" className="font-mono text-[10px]">
                    Token Factory · {secondOpinion.model}
                  </Badge>
                  <span className="text-xs font-semibold text-foreground">
                    Alternate take
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" onClick={applySecondOpinion}>
                    Use this
                  </Button>
                  <button
                    type="button"
                    onClick={() => setSecondOpinion(null)}
                    aria-label="Dismiss alternate take"
                    className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                {secondOpinion.text}
              </p>
            </div>
          )}

          {/* Mayura / Sarvam Translate Output Card */}
          {translation && (
            <div className="space-y-2.5 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-sm)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="cobalt" className="font-mono text-[10px]">
                    {translation.model}
                  </Badge>
                  <span className="text-xs font-semibold text-foreground">
                    {getLanguageLabel(translation.targetLanguageCode)} translation
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void handleListen(
                        translation.translatedText,
                        translation.targetLanguageCode
                      )
                    }
                    disabled={isSynthesizing}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Listen</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText("translated", translation.translatedText)}
                  >
                    {copiedKey === "translated" ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === "translated" ? "Copied" : "Copy"}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setTranslation(null)}
                    aria-label="Dismiss translation"
                    className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {translation.translatedText}
              </p>
            </div>
          )}

          {/* Alternate Hooks Strip */}
          {activeHooks.length > 0 && (
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-muted/60 p-4 shadow-[var(--shadow-sm)] md:grid-cols-3">
              {activeHooks.map((hook, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleApplyHook(hook)}
                  className="rounded-xl border border-border bg-card p-3.5 text-left text-xs font-medium leading-relaxed text-foreground shadow-[var(--shadow-sm)] transition-colors hover:border-border-strong cursor-pointer"
                >
                  <span className="mb-1.5 inline-block rounded-full bg-primary-soft px-2 py-0.5 font-mono text-[10px] font-medium text-primary-soft-foreground">
                    Hook 0{idx + 1} · Swap
                  </span>
                  <p>{hook}</p>
                </button>
              ))}
            </div>
          )}

          {/* Side-by-Side Editor + Authentic Live Preview */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardContent className="p-5">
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
                        <label className="text-xs font-semibold text-foreground">
                          Subreddit
                        </label>
                        <div className="flex items-center rounded-lg border border-border bg-muted/20 px-2.5">
                          <span className="font-mono text-xs text-muted-foreground">r/</span>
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
                        <label className="text-xs font-semibold text-foreground">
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
                          className="bg-muted/20"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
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
                        className="min-h-[290px] bg-muted/20"
                      />
                    </div>
                  </div>
                )}

                {activeTab === "linkedin" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-foreground">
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
                      className="min-h-[340px] bg-muted/20"
                    />
                  </div>
                )}

                {activeTab === "instagram" && (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      {drafts.instagram.slides.map((slide, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 rounded-xl border border-border bg-muted/20 p-3"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                            <span>Slide 0{idx + 1}</span>
                            <span>1080×1350</span>
                          </div>
                          <Input
                            value={slide.headline}
                            onChange={(e) =>
                              updateSlide(idx, { headline: e.target.value })
                            }
                            placeholder="Slide headline"
                            className="h-8 bg-card text-xs font-semibold"
                          />
                          <Textarea
                            value={slide.body}
                            onChange={(e) => updateSlide(idx, { body: e.target.value })}
                            placeholder="Slide copy"
                            className="min-h-[56px] bg-card text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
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
                        className="min-h-[84px] bg-muted/20 text-xs"
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-5 lg:col-span-5">
              <PlatformPreviews
                platform={activeTab}
                x={drafts.x}
                reddit={drafts.reddit}
                linkedin={drafts.linkedin}
                instagram={drafts.instagram}
                authorLabel={authorLabel}
                productImages={productImages}
              />

              <QualityGrader
                platform={activeTab}
                drafts={drafts}
                grade={grades[activeTab] ?? null}
                cleanedIdea={cleanedIdea}
                urlContext={urlContext}
                styleSample={styleSample}
                historicalTopTopics={historicalTopTopics}
                onGradeChange={onGradeChange}
                onApplyPlatformDraft={(
                  targetPlatform: PlatformKey,
                  nextDraft: XDraft | RedditDraft | LinkedInDraft | InstagramDraft
                ) => {
                  onDraftsChange({
                    ...drafts,
                    [targetPlatform]: nextDraft,
                  });
                }}
              />
            </div>
          </div>
        </div>
      )}
      <CoworkDrawer
        open={coworkOpen}
        postIntent={postIntent}
        cleanedIdea={cleanedIdea}
        urlContext={urlContext}
        onClose={() => setCoworkOpen(false)}
        onUseAsIdea={onApplyIdea}
      />
    </div>
  );
}
