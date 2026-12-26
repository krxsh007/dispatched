"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowBigUp,
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  Link2,
  MessageSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  InstagramDraft,
  LinkedInDraft,
  PlatformKey,
  RedditDraft,
  XDraft,
} from "@/types/dispatched";

const LINKEDIN_FOLD_CHARS = 210;

export interface PreviewImageItem {
  id: string;
  label: string;
  dataUrl: string;
}

interface PlatformPreviewProps {
  platform: PlatformKey;
  x: XDraft;
  reddit: RedditDraft;
  linkedin: LinkedInDraft;
  instagram: InstagramDraft;
  authorLabel: string;
  productImages: PreviewImageItem[];
}

function downloadDataUrl(dataUrl: string, label: string) {
  const safeName = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${safeName || "product-photo"}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function EmptyPhotoHint() {
  return (
    <div className="flex items-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-soft)] bg-muted/30 px-3 py-2.5 text-[11px] font-medium text-muted-foreground">
      <ImagePlus className="h-3.5 w-3.5 shrink-0 text-[var(--coral)]" />
      <span>
        Press <kbd className="rounded border border-border px-1 font-mono text-[10px]">Cmd/Ctrl+V</kbd>{" "}
        or add screenshots in <strong>Capture → Pics</strong> to embed actual product photos here.
      </span>
    </div>
  );
}

export function PlatformPreviews({
  platform,
  x,
  reddit,
  linkedin,
  instagram,
  authorLabel,
  productImages,
}: PlatformPreviewProps) {
  const [liExpanded, setLiExpanded] = React.useState(false);
  const [igSlideIdx, setIgSlideIdx] = React.useState(0);

  const displayName = authorLabel.trim() || "Builder";
  const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "builder"}`;

  if (platform === "x") {
    return (
      <div className="pop-card rounded-3xl bg-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[var(--border-soft)] pb-2.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            X Thread Preview
          </span>
          <span className="font-mono text-[10px] font-bold text-foreground">
            {x.thread.length} {x.thread.length === 1 ? "tweet" : "tweets"} ·{" "}
            {productImages.length} {productImages.length === 1 ? "photo" : "photos"}
          </span>
        </div>

        <div className="space-y-0">
          {x.thread.map((tweet, idx) => {
            const img = productImages[idx] ?? null;
            return (
              <div key={idx} className="relative flex gap-3 pb-4">
                <div className="flex flex-col items-center">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#2b140b] bg-[#ffc83d] font-display text-sm text-[#2b140b]">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  {idx < x.thread.length - 1 && (
                    <span className="mt-1.5 w-[2px] flex-1 bg-[var(--border-soft)]" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2 pb-1">
                  <div className="flex items-baseline gap-1.5 text-xs">
                    <span className="font-bold text-foreground">{displayName}</span>
                    <span className="text-muted-foreground">{handle}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                    {tweet || "…"}
                  </p>
                  {img && (
                    <div className="group relative overflow-hidden rounded-xl border-2 border-[var(--border)] bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt={img.label}
                        className="aspect-video w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => downloadDataUrl(img.dataUrl, img.label)}
                        title="Download this image"
                        className="absolute right-2 top-2 inline-flex h-7 items-center gap-1 rounded-full border-2 border-[#2b140b] bg-[#fff7e8] px-2.5 text-[10px] font-bold text-[#2b140b] opacity-90 transition-opacity hover:opacity-100 cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>Save</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {productImages.length === 0 && <EmptyPhotoHint />}
      </div>
    );
  }

  if (platform === "reddit") {
    const linkMatches = reddit.body.match(/https?:\/\/\S+/gi) ?? [];
    const heroImg = productImages[0] ?? null;
    const extraImgs = productImages.slice(1, 5);

    return (
      <div className="pop-card rounded-3xl bg-card p-5 space-y-3.5">
        <div className="flex items-center justify-between border-b-2 border-[var(--border-soft)] pb-2.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Reddit Post Preview
          </span>
          {linkMatches.length > 1 ? (
            <Badge variant="warning" className="text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" />
              {linkMatches.length} links — promo risk
            </Badge>
          ) : (
            <Badge variant="outline" className="font-mono text-[10px]">
              <Link2 className="h-2.5 w-2.5" />
              {linkMatches.length} {linkMatches.length === 1 ? "link" : "links"}
            </Badge>
          )}
        </div>

        <div className="flex gap-3">
          <div className="flex flex-col items-center gap-0.5 pt-0.5 text-muted-foreground">
            <ArrowBigUp className="h-5 w-5" />
            <span className="font-mono text-[11px]">•</span>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="font-bold text-foreground">
                r/{reddit.subreddit.replace(/^r\//i, "") || "SideProject"}
              </span>
              <span>·</span>
              <span>Posted by u/{handle.slice(1)}</span>
            </div>

            <h3 className="text-[15px] font-bold leading-snug text-foreground">
              {reddit.title || "Untitled post"}
            </h3>

            {heroImg && (
              <div className="space-y-2">
                <div className="group relative overflow-hidden rounded-xl border-2 border-[var(--border)] bg-muted/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroImg.dataUrl}
                    alt={heroImg.label}
                    className="aspect-video w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(heroImg.dataUrl, heroImg.label)}
                    className="absolute right-2 top-2 inline-flex h-7 items-center gap-1 rounded-full border-2 border-[#2b140b] bg-[#fff7e8] px-2.5 text-[10px] font-bold text-[#2b140b] cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    <span>Save</span>
                  </button>
                </div>

                {extraImgs.length > 0 && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {extraImgs.map((img) => (
                      <div
                        key={img.id}
                        className="relative overflow-hidden rounded-lg border-2 border-[var(--border)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.dataUrl}
                          alt={img.label}
                          className="aspect-video w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
              {reddit.body}
            </p>

            {productImages.length === 0 && <EmptyPhotoHint />}

            <div className="flex items-center gap-4 pt-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                Comments
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (platform === "linkedin") {
    const text = linkedin.post;
    const isLong = text.length > LINKEDIN_FOLD_CHARS;
    const aboveFold = text.slice(0, LINKEDIN_FOLD_CHARS);
    const belowFold = text.slice(LINKEDIN_FOLD_CHARS);

    return (
      <div className="pop-card rounded-3xl bg-card p-5 space-y-3.5">
        <div className="flex items-center justify-between border-b-2 border-[var(--border-soft)] pb-2.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            LinkedIn Feed Preview
          </span>
          <span className="font-mono text-[10px] font-bold text-foreground">
            Fold at ~{LINKEDIN_FOLD_CHARS} chars
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#2b140b] bg-[#0a66c2] font-display text-base text-white">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-foreground">{displayName}</p>
            <p className="text-[11px] text-muted-foreground">Builder · Now</p>
          </div>
        </div>

        <div className="text-[13px] leading-relaxed text-foreground">
          {!isLong || liExpanded ? (
            <>
              <span className="whitespace-pre-wrap">{aboveFold}</span>
              {isLong && (
                <>
                  <div className="my-2 flex items-center gap-2">
                    <span className="h-px flex-1 border-t-2 border-dashed border-[#ff3b7f]" />
                    <span className="font-mono text-[10px] font-bold text-[#ff3b7f]">
                      ...see more fold
                    </span>
                    <span className="h-px flex-1 border-t-2 border-dashed border-[#ff3b7f]" />
                  </div>
                  <span className="whitespace-pre-wrap">{belowFold}</span>
                  <button
                    type="button"
                    onClick={() => setLiExpanded(false)}
                    className="ml-1.5 text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Show less
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="whitespace-pre-wrap">
              {aboveFold.replace(/\s+\S*$/, "")}
              <button
                type="button"
                onClick={() => setLiExpanded(true)}
                className="font-bold text-[#0a66c2] hover:underline cursor-pointer"
              >
                …see more
              </button>
            </p>
          )}
        </div>

        {/* Authentic LinkedIn Media Grid */}
        {productImages.length === 1 && (
          <div className="overflow-hidden rounded-xl border-2 border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={productImages[0].dataUrl}
              alt={productImages[0].label}
              className="aspect-video w-full object-cover"
            />
          </div>
        )}
        {productImages.length === 2 && (
          <div className="grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl">
            {productImages.slice(0, 2).map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.id}
                src={img.dataUrl}
                alt={img.label}
                className="aspect-square w-full rounded-lg border-2 border-[var(--border)] object-cover"
              />
            ))}
          </div>
        )}
        {productImages.length >= 3 && (
          <div className="space-y-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={productImages[0].dataUrl}
              alt={productImages[0].label}
              className="aspect-video w-full rounded-xl border-2 border-[var(--border)] object-cover"
            />
            <div className="grid grid-cols-2 gap-1.5">
              {productImages.slice(1, 3).map((img) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={img.id}
                  src={img.dataUrl}
                  alt={img.label}
                  className="aspect-video w-full rounded-lg border-2 border-[var(--border)] object-cover"
                />
              ))}
            </div>
          </div>
        )}

        {productImages.length === 0 && <EmptyPhotoHint />}
      </div>
    );
  }

  const slides = instagram.slides.length > 0 ? instagram.slides : [];
  const safeIdx = Math.min(igSlideIdx, Math.max(0, slides.length - 1));
  const slide = slides[safeIdx];
  const slideImg =
    productImages.length > 0 ? productImages[safeIdx % productImages.length] : null;

  return (
    <div className="pop-card rounded-3xl bg-card p-5 space-y-3.5">
      <div className="flex items-center justify-between border-b-2 border-[var(--border-soft)] pb-2.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Instagram Carousel Preview
        </span>
        <span className="font-mono text-[10px] font-bold text-foreground">
          {safeIdx + 1} / {slides.length || 1}
        </span>
      </div>

      {slide && (
        <div
          className="pop-card relative flex aspect-[4/5] flex-col justify-between gap-3 rounded-2xl p-5 text-[#ffc83d]"
          style={{ backgroundColor: "#5b2414" }}
        >
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[#ffe9c4]">
            <span>{displayName}</span>
            <span className="rounded-full bg-[#c8f135] px-2 py-0.5 text-[#2b140b]">
              {String(safeIdx + 1).padStart(2, "0")} /{" "}
              {String(slides.length).padStart(2, "0")}
            </span>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display text-2xl uppercase leading-[1.02] tracking-wide text-[#ffc83d] sm:text-3xl">
              {slide.headline}
            </h3>
            <p className="text-xs font-medium leading-relaxed text-[#fff7e8]">
              {slide.body}
            </p>
            {slideImg && (
              <div className="overflow-hidden rounded-xl border-2 border-[#2b140b] bg-white p-1.5 shadow-[3px_3px_0_#2b140b]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slideImg.dataUrl}
                  alt={slideImg.label}
                  className="aspect-[16/10] w-full bg-white object-contain"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold text-[#c8f135]">
              {slide.footnote || "Swipe →"}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIgSlideIdx((i) => Math.max(0, i - 1))}
                disabled={safeIdx === 0}
                aria-label="Previous slide"
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#2b140b] bg-[#fff7e8] text-[#2b140b] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIgSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                disabled={safeIdx >= slides.length - 1}
                aria-label="Next slide"
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#2b140b] bg-[#ffc83d] text-[#2b140b] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {instagram.caption && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-bold text-foreground">{handle.slice(1)}</span>{" "}
          {instagram.caption}
        </p>
      )}
    </div>
  );
}
