"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderArchive,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import {
  CardCanvas,
  type CardFormat,
  type CardTemplate,
} from "@/components/cards/CardCanvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { exportNodeToPng, exportSlidesToZip } from "@/lib/export/cards";
import { cn } from "@/lib/utils";
import type {
  MediaAttachment,
  PlatformDrafts,
  UrlContext,
} from "@/types/dispatched";

const TEMPLATES: Array<{
  key: CardTemplate;
  label: string;
  swatch: string;
}> = [
  {
    key: "espresso",
    label: "Cocoa Gold",
    swatch: "linear-gradient(135deg, #5b2414 55%, #ffc83d 100%)",
  },
  {
    key: "forest",
    label: "Forest Zest",
    swatch: "linear-gradient(135deg, #0b6b3a 55%, #c8f135 100%)",
  },
  {
    key: "marigold",
    label: "Sunburst Pop",
    swatch: "linear-gradient(135deg, #ffc83d 60%, #ff3b7f 100%)",
  },
  {
    key: "cream",
    label: "Berry Print",
    swatch: "linear-gradient(135deg, #fff7e8 55%, #ff3b7f 100%)",
  },
];

interface CardStudioProps {
  cleanedIdea: string;
  drafts: PlatformDrafts | null;
  mediaAttachments: MediaAttachment[];
  urlContext: UrlContext | null;
  authorLabel: string;
  onAuthorLabelChange: (value: string) => void;
  onBack: () => void;
  onNext?: () => void;
}

function stripUrls(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s.,;:–—-]+$/g, "")
    .trim();
}

function clampSentence(text: string, maxLen: number): string {
  const clean = stripUrls(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.replace(/[,;:\s]+$/, "")}…`;
}

function getHostnameLabel(rawUrl?: string | null): string | undefined {
  if (!rawUrl) return undefined;
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

export function CardStudio({
  cleanedIdea,
  drafts,
  mediaAttachments,
  urlContext,
  authorLabel,
  onAuthorLabelChange,
  onBack,
  onNext,
}: CardStudioProps) {
  const [format, setFormat] = React.useState<CardFormat>("x-16-9");
  const [template, setTemplate] = React.useState<CardTemplate>("espresso");
  const [activeSlideIdx, setActiveSlideIdx] = React.useState(0);
  const [selectedHeroImageId, setSelectedHeroImageId] = React.useState<string>("auto");
  const [slideImageMap, setSlideImageMap] = React.useState<Record<number, string>>({});
  const [isExporting, setIsExporting] = React.useState(false);

  const wideExportRef = React.useRef<HTMLDivElement | null>(null);
  const carouselExportRefs = React.useRef<Array<HTMLDivElement | null>>([]);

  React.useEffect(() => {
    setSelectedHeroImageId("auto");
    setSlideImageMap({});
  }, [urlContext?.url]);

  const isGitHubAutoOg = Boolean(urlContext?.repoBreakdown);

  const availableImages = React.useMemo(() => {
    const items: Array<{ id: string; label: string; dataUrl: string; autoEligible: boolean }> =
      [];
    for (const m of mediaAttachments) {
      items.push({
        id: m.id,
        label: m.caption || m.name,
        dataUrl: m.dataUrl,
        autoEligible: true,
      });
    }
    if (urlContext?.previewImageDataUrl) {
      items.push({
        id: "og-image",
        label: "URL preview",
        dataUrl: urlContext.previewImageDataUrl,
        autoEligible: !isGitHubAutoOg,
      });
    }
    return items;
  }, [mediaAttachments, urlContext?.previewImageDataUrl, isGitHubAutoOg]);

  const autoImages = React.useMemo(
    () => availableImages.filter((img) => img.autoEligible),
    [availableImages]
  );

  const heroImageUrl = React.useMemo(() => {
    if (selectedHeroImageId === "none") return null;
    if (selectedHeroImageId === "auto") return autoImages[0]?.dataUrl ?? null;
    return (
      availableImages.find((img) => img.id === selectedHeroImageId)?.dataUrl ??
      autoImages[0]?.dataUrl ??
      null
    );
  }, [autoImages, availableImages, selectedHeroImageId]);

  const slides = React.useMemo(() => {
    if (drafts?.instagram.slides && drafts.instagram.slides.length > 0) {
      return drafts.instagram.slides;
    }
    const headline =
      cleanedIdea.trim().split(/[.!?\n]/)[0]?.slice(0, 68) ||
      urlContext?.title ||
      "Turn rough voice notes into crisp launch posts.";
    return [
      {
        headline,
        body: "Generate drafts in Promo Studio to populate all 5 carousel slides automatically.",
        footnote: "01",
      },
    ];
  }, [cleanedIdea, drafts?.instagram.slides, urlContext?.title]);

  const safeSlideIdx = Math.min(activeSlideIdx, Math.max(0, slides.length - 1));

  const xKicker =
    urlContext?.repoBreakdown?.fullName ||
    (urlContext?.title
      ? urlContext.title.split(/[—–|-]/)[0].trim().slice(0, 28)
      : "Dispatched");

  const xHeadline = clampSentence(
    drafts?.instagram.slides[0]?.headline ||
      drafts?.reddit.title ||
      drafts?.x.single.split(/[.!?\n]/)[0] ||
      cleanedIdea.trim().split(/[.!?\n]/)[0] ||
      urlContext?.title ||
      "Ship from a 20-second voice note.",
    95
  );

  const xBody = clampSentence(
    drafts?.x.thread[1] ||
      urlContext?.description ||
      "Clean voice notes, grounded drafts, and studio-grade launch cards.",
    165
  );

  const xFootnote = getHostnameLabel(
    urlContext?.repoBreakdown?.homepage || urlContext?.url
  );

  const getSlideImage = (idx: number): string | null => {
    const choice = slideImageMap[idx] ?? "auto";
    if (choice === "none") return null;
    if (choice === "auto") {
      return autoImages.length > 0
        ? autoImages[idx % autoImages.length].dataUrl
        : null;
    }
    return availableImages.find((img) => img.id === choice)?.dataUrl ?? null;
  };

  const handleExportSinglePng = async () => {
    setIsExporting(true);
    try {
      if (format === "x-16-9" && wideExportRef.current) {
        await exportNodeToPng(wideExportRef.current, 1200, 675, "dispatched-x-card.png");
      } else {
        const node = carouselExportRefs.current[safeSlideIdx];
        if (node) {
          await exportNodeToPng(
            node,
            1080,
            1350,
            `dispatched-slide-${String(safeSlideIdx + 1).padStart(2, "0")}.png`
          );
        }
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportZip = async () => {
    const nodes = carouselExportRefs.current.filter(
      (n): n is HTMLDivElement => n !== null
    );
    if (nodes.length === 0) return;
    setIsExporting(true);
    try {
      await exportSlidesToZip(nodes, 1080, 1350, "dispatched-carousel.zip");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Stage Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Studio</span>
          </Button>
          <h1 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl leading-none">
            Visual Cards
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={format === "carousel-4-5" && slides.length > 1 ? "outline" : "primary"}
            size="sm"
            onClick={() => void handleExportSinglePng()}
            disabled={isExporting}
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>
              {format === "x-16-9"
                ? "Download 16:9 PNG"
                : `Download slide ${safeSlideIdx + 1}`}
            </span>
          </Button>

          {format === "carousel-4-5" && slides.length > 1 && (
            <Button
              size="sm"
              onClick={() => void handleExportZip()}
              disabled={isExporting}
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderArchive className="h-3.5 w-3.5" />
              )}
              <span>Download {slides.length}-slide ZIP</span>
            </Button>
          )}

          {onNext && (
            <Button size="sm" variant="outline" onClick={onNext}>
              <span>Timing</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Inspector Rail + Spacious Dot-Grid Stage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardContent className="space-y-5 p-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">Format</label>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setFormat("x-16-9")}
                  className={cn(
                    "rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer",
                    format === "x-16-9"
                      ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  16:9 X Card
                </button>
                <button
                  type="button"
                  onClick={() => setFormat("carousel-4-5")}
                  className={cn(
                    "rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer",
                    format === "carousel-4-5"
                      ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  4:5 Carousel
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-foreground">Palette</label>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((t) => {
                  const active = template === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setTemplate(t.key)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-2 text-left text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
                          : "border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      <span
                        className="h-6 w-6 shrink-0 rounded-lg border border-black/10 shadow-[var(--shadow-sm)]"
                        style={{ background: t.swatch }}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Byline / Handle
              </label>
              <Input
                value={authorLabel}
                onChange={(e) => onAuthorLabelChange(e.target.value)}
                placeholder="@krxsh007 or Dispatched"
                className="bg-muted/20 text-xs"
              />
            </div>

            {/* Visual Picker */}
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  {format === "x-16-9"
                    ? "Hero visual"
                    : `Slide ${safeSlideIdx + 1} visual`}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {availableImages.length} ready
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (format === "x-16-9") {
                      setSelectedHeroImageId("auto");
                    } else {
                      setSlideImageMap((prev) => ({ ...prev, [safeSlideIdx]: "auto" }));
                    }
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
                    (format === "x-16-9"
                      ? selectedHeroImageId === "auto"
                      : (slideImageMap[safeSlideIdx] ?? "auto") === "auto")
                      ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (format === "x-16-9") {
                      setSelectedHeroImageId("none");
                    } else {
                      setSlideImageMap((prev) => ({ ...prev, [safeSlideIdx]: "none" }));
                    }
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
                    (format === "x-16-9"
                      ? selectedHeroImageId === "none"
                      : slideImageMap[safeSlideIdx] === "none")
                      ? "border-border-strong bg-muted text-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  Text only
                </button>
                {availableImages.map((img) => {
                  const active =
                    format === "x-16-9"
                      ? heroImageUrl === img.dataUrl && selectedHeroImageId !== "none"
                      : slideImageMap[safeSlideIdx] === img.id;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        if (format === "x-16-9") {
                          setSelectedHeroImageId(img.id);
                        } else {
                          setSlideImageMap((prev) => ({
                            ...prev,
                            [safeSlideIdx]: img.id,
                          }));
                        }
                      }}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border p-1 pr-2 text-[11px] font-medium transition-colors cursor-pointer",
                        active
                          ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
                          : "border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt={img.label}
                        className="h-5 w-7 rounded-sm object-cover"
                      />
                      <span className="max-w-[95px] truncate">{img.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {format === "carousel-4-5" && slides.length > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="font-mono text-xs text-muted-foreground">
                  Slide {safeSlideIdx + 1} / {slides.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                    disabled={safeSlideIdx === 0}
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() =>
                      setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1))
                    }
                    disabled={safeSlideIdx >= slides.length - 1}
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Preview Stage */}
        <div className="studio-canvas-bg flex min-h-[440px] items-center justify-center overflow-hidden rounded-2xl border border-border p-6 shadow-[var(--shadow-sm)] lg:col-span-8">
          {format === "x-16-9" ? (
            <div className="relative aspect-[16/9] w-full max-w-[660px] overflow-hidden rounded-xl shadow-[var(--shadow-md)]">
              <div
                style={{
                  width: "1200px",
                  height: "675px",
                  transform: "scale(var(--card-scale, 0.55))",
                  transformOrigin: "top left",
                }}
                className="[--card-scale:0.26] sm:[--card-scale:0.46] md:[--card-scale:0.52] lg:[--card-scale:0.50] xl:[--card-scale:0.55]"
              >
                <CardCanvas
                  format="x-16-9"
                  template={template}
                  kicker={xKicker}
                  headline={xHeadline}
                  body={xBody}
                  footnote={xFootnote}
                  authorLabel={authorLabel}
                  imageUrl={heroImageUrl}
                />
              </div>
            </div>
          ) : (
            <div className="relative h-[432px] w-[346px] overflow-hidden rounded-xl shadow-[var(--shadow-md)] sm:h-[513px] sm:w-[410px]">
              <div
                style={{
                  width: "1080px",
                  height: "1350px",
                  transformOrigin: "top left",
                }}
                className="scale-[0.32] sm:scale-[0.38]"
              >
                <CardCanvas
                  format="carousel-4-5"
                  template={template}
                  kicker="Dispatched"
                  headline={slides[safeSlideIdx]?.headline || ""}
                  body={slides[safeSlideIdx]?.body}
                  footnote={slides[safeSlideIdx]?.footnote}
                  authorLabel={authorLabel}
                  imageUrl={getSlideImage(safeSlideIdx)}
                  slideIndex={safeSlideIdx}
                  slideTotal={slides.length}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Offscreen native-pixel export targets */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: "0",
          pointerEvents: "none",
          opacity: 1,
        }}
      >
        <CardCanvas
          ref={wideExportRef}
          format="x-16-9"
          template={template}
          kicker={xKicker}
          headline={xHeadline}
          body={xBody}
          footnote={xFootnote}
          authorLabel={authorLabel}
          imageUrl={heroImageUrl}
        />
        {slides.map((slide, idx) => (
          <CardCanvas
            key={idx}
            ref={(el) => {
              carouselExportRefs.current[idx] = el;
            }}
            format="carousel-4-5"
            template={template}
            kicker="Dispatched"
            headline={slide.headline}
            body={slide.body}
            footnote={slide.footnote}
            authorLabel={authorLabel}
            imageUrl={getSlideImage(idx)}
            slideIndex={idx}
            slideTotal={slides.length}
          />
        ))}
      </div>
    </div>
  );
}
