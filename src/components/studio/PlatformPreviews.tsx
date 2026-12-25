"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowBigUp,
  ChevronLeft,
  ChevronRight,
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

interface PlatformPreviewProps {
  platform: PlatformKey;
  x: XDraft;
  reddit: RedditDraft;
  linkedin: LinkedInDraft;
  instagram: InstagramDraft;
  authorLabel: string;
  previewImageUrl?: string | null;
}

export function PlatformPreviews({
  platform,
  x,
  reddit,
  linkedin,
  instagram,
  authorLabel,
  previewImageUrl,
}: PlatformPreviewProps) {
  const [liExpanded, setLiExpanded] = React.useState(false);
  const [igSlideIdx, setIgSlideIdx] = React.useState(0);

  const displayName = authorLabel.trim() || "Builder";
  const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "builder"}`;

  if (platform === "x") {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            X Thread Preview
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {x.thread.length} tweets
          </span>
        </div>

        <div className="space-y-0">
          {x.thread.map((tweet, idx) => (
            <div key={idx} className="relative flex gap-3 pb-3">
              <div className="flex flex-col items-center">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-serif text-sm text-foreground">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                {idx < x.thread.length - 1 && (
                  <span className="mt-1 w-[2px] flex-1 bg-border" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5 pb-1">
                <div className="flex items-baseline gap-1.5 text-xs">
                  <span className="font-semibold text-foreground">{displayName}</span>
                  <span className="text-muted-foreground">{handle}</span>
                </div>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                  {tweet || "…"}
                </p>
                {idx === 0 && previewImageUrl && (
                  <div className="mt-2 overflow-hidden rounded-lg border border-border bg-muted/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewImageUrl}
                      alt="Card preview"
                      className="aspect-video w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (platform === "reddit") {
    const linkMatches = reddit.body.match(/https?:\/\/\S+/gi) ?? [];
    return (
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Reddit Post Preview
          </span>
          {linkMatches.length > 1 ? (
            <Badge variant="warning" className="text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" />
              {linkMatches.length} links — self-promo risk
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

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                r/{reddit.subreddit.replace(/^r\//i, "") || "SideProject"}
              </span>
              <span>·</span>
              <span>Posted by u/{handle.slice(1)}</span>
            </div>

            <h3 className="text-[15px] font-semibold leading-snug text-foreground">
              {reddit.title || "Untitled post"}
            </h3>

            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
              {reddit.body}
            </p>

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
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            LinkedIn Feed Preview
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            Fold at ~{LINKEDIN_FOLD_CHARS} chars
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-serif text-base text-foreground">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-foreground">{displayName}</p>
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
                    <span className="h-px flex-1 border-t border-dashed border-[var(--accent-red)]/60" />
                    <span className="font-mono text-[10px] text-[var(--accent-red)]">
                      ...see more fold
                    </span>
                    <span className="h-px flex-1 border-t border-dashed border-[var(--accent-red)]/60" />
                  </div>
                  <span className="whitespace-pre-wrap">{belowFold}</span>
                  <button
                    type="button"
                    onClick={() => setLiExpanded(false)}
                    className="ml-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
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
                className="font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                …see more
              </button>
            </p>
          )}
        </div>
      </div>
    );
  }

  const slides = instagram.slides.length > 0 ? instagram.slides : [];
  const safeIdx = Math.min(igSlideIdx, Math.max(0, slides.length - 1));
  const slide = slides[safeIdx];

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Instagram Carousel Preview
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">
          {safeIdx + 1} / {slides.length || 1}
        </span>
      </div>

      {slide && (
        <div
          className="pop-card relative flex aspect-[4/5] flex-col justify-between rounded-2xl p-6 text-[#ffc83d]"
          style={{ backgroundColor: "#5b2414" }}
        >
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[#ffe9c4]">
            <span>{displayName}</span>
            <span className="rounded-full bg-[#c8f135] px-2 py-0.5 text-[#2b140b]">
              {String(safeIdx + 1).padStart(2, "0")} /{" "}
              {String(slides.length).padStart(2, "0")}
            </span>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-3xl uppercase leading-[1.02] tracking-wide text-[#ffc83d] sm:text-4xl">
              {slide.headline}
            </h3>
            <p className="text-xs font-medium leading-relaxed text-[#fff7e8] sm:text-sm">
              {slide.body}
            </p>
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
          <span className="font-semibold text-foreground">{handle.slice(1)}</span>{" "}
          {instagram.caption}
        </p>
      )}
    </div>
  );
}
