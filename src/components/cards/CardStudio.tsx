"use client";

import * as React from "react";
import {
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
import { exportNodeToPng, exportSlidesToZip } from "@/lib/export/cards";
import { cn } from "@/lib/utils";
import type {
  MediaAttachment,
  PlatformDrafts,
  UrlContext,
} from "@/types/dispatched";

const TEMPLATES: Array<{ key: CardTemplate; label: string }> = [
  { key: "editorial", label: "Editorial" },
  { key: "obsidian", label: "Obsidian" },
  { key: "blueprint", label: "Blueprint" },
];

interface CardStudioProps {
  cleanedIdea: string;
  drafts: PlatformDrafts | null;
  mediaAttachments: MediaAttachment[];
  urlContext: UrlContext | null;
  authorLabel: string;
  onAuthorLabelChange: (value: string) => void;
}

export function CardStudio({
  cleanedIdea,
  drafts,
  mediaAttachments,
  urlContext,
  authorLabel,
  onAuthorLabelChange,
}: CardStudioProps) {
  const [format, setFormat] = React.useState<CardFormat>("x-16-9");
  const [template, setTemplate] = React.useState<CardTemplate>("editorial");
  const [activeSlideIdx, setActiveSlideIdx] = React.useState(0);
  const [selectedHeroImageId, setSelectedHeroImageId] = React.useState<string>("auto");
  const [slideImageMap, setSlideImageMap] = React.useState<Record<number, string>>({});
  const [isExporting, setIsExporting] = React.useState(false);

  const wideExportRef = React.useRef<HTMLDivElement | null>(null);
  const carouselExportRefs = React.useRef<Array<HTMLDivElement | null>>([]);

  const availableImages = React.useMemo(() => {
    const items: Array<{ id: string; label: string; dataUrl: string }> = [];
    for (const m of mediaAttachments) {
      items.push({ id: m.id, label: m.caption || m.name, dataUrl: m.dataUrl });
    }
    if (urlContext?.previewImageDataUrl) {
      items.push({
        id: "og-image",
        label: "Linked URL preview",
        dataUrl: urlContext.previewImageDataUrl,
      });
    }
    return items;
  }, [mediaAttachments, urlContext?.previewImageDataUrl]);

  const heroImageUrl = React.useMemo(() => {
    if (selectedHeroImageId === "none") return null;
    if (selectedHeroImageId === "auto") return availableImages[0]?.dataUrl ?? null;
    return (
      availableImages.find((img) => img.id === selectedHeroImageId)?.dataUrl ??
      availableImages[0]?.dataUrl ??
      null
    );
  }, [availableImages, selectedHeroImageId]);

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
        body: "Generate drafts in Promo Studio above to populate all 5 carousel slides automatically.",
        footnote: "01",
      },
    ];
  }, [cleanedIdea, drafts?.instagram.slides, urlContext?.title]);

  const safeSlideIdx = Math.min(activeSlideIdx, Math.max(0, slides.length - 1));

  const xHeadline =
    drafts?.x.single ||
    cleanedIdea.trim().split(/[.!?\n]/)[0]?.slice(0, 120) ||
    urlContext?.title ||
    "Ship from a 20-second voice note.";

  const xBody =
    drafts?.x.thread[1] ||
    urlContext?.description ||
    "Clean voice notes, grounded drafts, and studio-grade launch cards.";

  const getSlideImage = (idx: number): string | null => {
    const choice = slideImageMap[idx];
    if (!choice || choice === "none") return null;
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
    <section id="cards" className="scroll-mt-20">
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                03
              </span>
              <CardTitle className="font-serif text-xl font-normal tracking-tight">
                Visual Card &amp; Carousel Studio
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                Browser PNG / ZIP
              </Badge>
            </div>
            <CardDescription>
              Export exact 1200×675 X launch cards and 1080×1350 Instagram/LinkedIn
              carousel PNGs with your screenshots or fetched OG preview.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => void handleExportSinglePng()}
              disabled={isExporting}
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>
                {format === "x-16-9"
                  ? "Download 16:9 PNG"
                  : `Download slide ${safeSlideIdx + 1}`}
              </span>
            </Button>

            {format === "carousel-4-5" && slides.length > 1 && (
              <Button onClick={() => void handleExportZip()} disabled={isExporting}>
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FolderArchive className="h-4 w-4" />
                )}
                <span>Download {slides.length}-slide ZIP</span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 lg:col-span-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Format</label>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setFormat("x-16-9")}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    format === "x-16-9"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "border border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  X Card (16:9)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat("carousel-4-5")}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    format === "carousel-4-5"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "border border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  Carousel (4:5)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Template</label>
              <div className="grid grid-cols-3 gap-1.5">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTemplate(t.key)}
                    className={cn(
                      "rounded-md border px-2 py-2 text-xs font-medium transition-colors cursor-pointer",
                      template === t.key
                        ? "border-foreground/40 bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Byline / Handle
              </label>
              <Input
                value={authorLabel}
                onChange={(e) => onAuthorLabelChange(e.target.value)}
                placeholder="@krxsh007 or Dispatched"
                className="h-9 bg-card text-xs"
              />
            </div>

            {/* Visual Picker */}
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  {format === "x-16-9"
                    ? "Hero visual"
                    : `Slide ${safeSlideIdx + 1} visual`}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {availableImages.length} available
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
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
                    "rounded-md border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                    (format === "x-16-9"
                      ? selectedHeroImageId === "none"
                      : !slideImageMap[safeSlideIdx] ||
                        slideImageMap[safeSlideIdx] === "none")
                      ? "border-foreground/40 bg-muted font-medium text-foreground"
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
                        "flex items-center gap-1.5 rounded-md border p-1 pr-2 text-[11px] transition-colors cursor-pointer",
                        active
                          ? "border-foreground/40 bg-muted font-medium text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt={img.label}
                        className="h-5 w-7 rounded-sm object-cover"
                      />
                      <span className="max-w-[110px] truncate">{img.label}</span>
                    </button>
                  );
                })}
              </div>

              {availableImages.length === 0 && (
                <p className="text-[11px] text-muted-foreground">
                  Upload or paste a screenshot (or link a public URL) in step 01 to
                  embed visuals here.
                </p>
              )}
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
          </div>

          {/* Scaled Live Preview */}
          <div className="flex items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30 p-4 lg:col-span-8">
            {format === "x-16-9" ? (
              <div className="w-full max-w-[640px] aspect-[16/9] relative overflow-hidden rounded-lg shadow-sm">
                <div
                  style={{
                    width: "1200px",
                    height: "675px",
                    transform: "scale(var(--card-scale, 0.5333))",
                    transformOrigin: "top left",
                  }}
                  className="[--card-scale:0.26] sm:[--card-scale:0.44] md:[--card-scale:0.5] lg:[--card-scale:0.48] xl:[--card-scale:0.5333]"
                >
                  <CardCanvas
                    format="x-16-9"
                    template={template}
                    kicker={urlContext?.repoBreakdown?.fullName || "Dispatched"}
                    headline={xHeadline}
                    body={xBody}
                    authorLabel={authorLabel}
                    imageUrl={heroImageUrl}
                  />
                </div>
              </div>
            ) : (
              <div className="w-[324px] h-[405px] relative overflow-hidden rounded-lg shadow-sm sm:w-[378px] sm:h-[472px]">
                <div
                  style={{
                    width: "1080px",
                    height: "1350px",
                    transformOrigin: "top left",
                  }}
                  className="scale-[0.3] sm:scale-[0.35]"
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
        </CardContent>
      </Card>

      {/* Offscreen native-pixel export targets (always exact 1200x675 / 1080x1350) */}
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
          kicker={urlContext?.repoBreakdown?.fullName || "Dispatched"}
          headline={xHeadline}
          body={xBody}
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
    </section>
  );
}
