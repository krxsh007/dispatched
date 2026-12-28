"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { ScoreBar } from "@/components/grader/ScoreBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { diffWords } from "@/lib/diff/words";
import { cn } from "@/lib/utils";
import type {
  InstagramDraft,
  LinkedInDraft,
  PlatformDrafts,
  PlatformKey,
  PrismGrade,
  RedditDraft,
  UrlContext,
  XDraft,
} from "@/types/dispatched";

interface QualityGraderProps {
  platform: PlatformKey;
  drafts: PlatformDrafts;
  grade: PrismGrade | null;
  cleanedIdea: string;
  urlContext: UrlContext | null;
  styleSample: string;
  historicalTopTopics?: string[];
  onGradeChange: (platform: PlatformKey, grade: PrismGrade) => void;
  onApplyPlatformDraft: (
    platform: PlatformKey,
    draft: XDraft | RedditDraft | LinkedInDraft | InstagramDraft
  ) => void;
}

function serializePlatformDraft(platform: PlatformKey, drafts: PlatformDrafts): {
  text: string;
  lines: string[];
} {
  if (platform === "x") {
    return {
      text: drafts.x.thread.join("\n\n"),
      lines: drafts.x.thread.slice(0, 5),
    };
  }
  if (platform === "reddit") {
    const paragraphs = drafts.reddit.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      text: `${drafts.reddit.title}\n\n${drafts.reddit.body}`,
      lines: [drafts.reddit.title, ...paragraphs].slice(0, 5),
    };
  }
  if (platform === "linkedin") {
    const paragraphs = drafts.linkedin.post
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      text: drafts.linkedin.post,
      lines: paragraphs.slice(0, 5),
    };
  }
  return {
    text: [
      ...drafts.instagram.slides.map((s, i) => `Slide ${i + 1}: ${s.headline} — ${s.body}`),
      `Caption: ${drafts.instagram.caption}`,
    ].join("\n"),
    lines: drafts.instagram.slides.map((s) => `${s.headline}: ${s.body}`).slice(0, 5),
  };
}

function getCurrentPlatformDraft(
  platform: PlatformKey,
  drafts: PlatformDrafts
): XDraft | RedditDraft | LinkedInDraft | InstagramDraft {
  if (platform === "x") return drafts.x;
  if (platform === "reddit") return drafts.reddit;
  if (platform === "linkedin") return drafts.linkedin;
  return drafts.instagram;
}

export function QualityGrader({
  platform,
  drafts,
  grade,
  cleanedIdea,
  urlContext,
  styleSample,
  historicalTopTopics,
  onGradeChange,
  onApplyPlatformDraft,
}: QualityGraderProps) {
  const [isGrading, setIsGrading] = React.useState(false);
  const [isTightening, setIsTightening] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [previousGrade, setPreviousGrade] = React.useState<PrismGrade | null>(null);
  const [semanticMatch, setSemanticMatch] = React.useState<{
    alignmentPercent: number;
    topTopic: string;
    model: string;
  } | null>(null);
  const [undoSnapshot, setUndoSnapshot] = React.useState<{
    platform: PlatformKey;
    draft: XDraft | RedditDraft | LinkedInDraft | InstagramDraft;
    beforeText: string;
    afterText: string;
  } | null>(null);

  // Reset transient diff when user switches platform tab.
  React.useEffect(() => {
    setPreviousGrade(null);
    setSemanticMatch(null);
    setUndoSnapshot(null);
    setError(null);
  }, [platform]);

  const callGrade = async (targetDrafts: PlatformDrafts): Promise<PrismGrade> => {
    const { text, lines } = serializePlatformDraft(platform, targetDrafts);
    const response = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform,
        draftText: text,
        lines,
        cleanedIdea,
        urlContext: urlContext
          ? { ...urlContext, previewImageDataUrl: null }
          : null,
        historicalTopTopics:
          historicalTopTopics && historicalTopTopics.length > 0
            ? historicalTopTopics
            : undefined,
      }),
    });

    const payload = (await response.json().catch(() => null)) as
      | PrismGrade
      | { error?: string }
      | null;

    if (!response.ok) {
      throw new Error(
        payload && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : `Grade failed (${response.status}).`
      );
    }

    return payload as PrismGrade;
  };

  const handleGrade = async () => {
    setError(null);
    setIsGrading(true);
    try {
      const { text } = serializePlatformDraft(platform, drafts);
      const shouldEmbed = Boolean(historicalTopTopics && historicalTopTopics.length > 0);
      const [nextGrade, simPayload] = await Promise.all([
        callGrade(drafts),
        shouldEmbed
          ? fetch("/api/token-factory", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "similarity",
                draftText: text,
                referenceTexts: historicalTopTopics!.slice(0, 6),
              }),
            })
              .then((res) => (res.ok ? res.json() : null))
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      onGradeChange(platform, nextGrade);
      if (
        simPayload &&
        typeof simPayload.alignmentPercent === "number" &&
        Array.isArray(simPayload.matches) &&
        simPayload.matches[0]?.text
      ) {
        setSemanticMatch({
          alignmentPercent: simPayload.alignmentPercent,
          topTopic: String(simPayload.matches[0].text),
          model: String(simPayload.model || "embeddinggemma-2"),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade draft.");
    } finally {
      setIsGrading(false);
    }
  };

  const handleTighten = async () => {
    setError(null);
    setIsTightening(true);
    try {
      const currentObj = getCurrentPlatformDraft(platform, drafts);
      const beforeText = serializePlatformDraft(platform, drafts).text;

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tighten",
          platform,
          currentDraft: currentObj,
          flags: grade?.flags.map((f) => f.message) ?? [],
          flaggedLines: grade?.lineIssues.map((l) => l.text) ?? [],
          cleanedIdea,
          urlContext: urlContext
            ? { ...urlContext, previewImageDataUrl: null }
            : null,
          styleSample,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            draft?: XDraft | RedditDraft | LinkedInDraft | InstagramDraft;
            error?: string;
          }
        | null;

      if (!response.ok || !payload?.draft) {
        throw new Error(payload?.error || `Tighten failed (${response.status}).`);
      }

      const nextDraft = payload.draft;
      const updatedAllDrafts: PlatformDrafts = {
        ...drafts,
        [platform]: nextDraft,
      };
      const afterText = serializePlatformDraft(platform, updatedAllDrafts).text;

      setPreviousGrade(grade);
      setUndoSnapshot({
        platform,
        draft: currentObj,
        beforeText,
        afterText,
      });
      onApplyPlatformDraft(platform, nextDraft);

      // Auto re-grade to show real before → after score deltas.
      const regraded = await callGrade(updatedAllDrafts);
      onGradeChange(platform, regraded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not tighten draft.");
    } finally {
      setIsTightening(false);
    }
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    onApplyPlatformDraft(undoSnapshot.platform, undoSnapshot.draft);
    if (previousGrade) {
      onGradeChange(undoSnapshot.platform, previousGrade);
    }
    setUndoSnapshot(null);
    setPreviousGrade(null);
  };

  const diffTokens = React.useMemo(() => {
    if (!undoSnapshot) return [];
    return diffWords(undoSnapshot.beforeText, undoSnapshot.afterText);
  }, [undoSnapshot]);

  const issueCount = (grade?.flags.length ?? 0) + (grade?.lineIssues.length ?? 0);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <CardTitle>Pre-Post Check</CardTitle>
          <Badge variant="lime" className="font-mono text-[10px]">
            Sarvam Prism
          </Badge>
        </div>

        <Button
          size="sm"
          variant={grade ? "outline" : "emerald"}
          onClick={() => void handleGrade()}
          disabled={isGrading || isTightening}
        >
          {isGrading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : grade ? (
            <RefreshCw className="h-3.5 w-3.5" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          <span>{isGrading ? "Checking..." : grade ? "Re-check" : "Check draft"}</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!grade && !isGrading && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Run Sarvam Prism to score hook strength, generic buzzword risk, promo tone,
            topic focus, and whether every claim is grounded in your voice note or repo.
            {historicalTopTopics && historicalTopTopics.length > 0 && (
              <span className="mt-1 block font-medium text-success">
                Topic Alignment uses {historicalTopTopics.length} top topics from Timing.
              </span>
            )}
          </p>
        )}

        {isGrading && !grade && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-7 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        )}

        {grade && (
          <>
            <div className="space-y-3">
              <ScoreBar
                label="Hook Strength"
                value={grade.hookStrength}
                previousValue={previousGrade?.hookStrength}
                direction="higher"
              />
              <ScoreBar
                label="Grounded in Source"
                value={grade.groundedInSource}
                previousValue={previousGrade?.groundedInSource}
                direction="higher"
              />
              <ScoreBar
                label="Topic Alignment"
                value={grade.topicAlignment}
                previousValue={previousGrade?.topicAlignment}
                direction="higher"
              />
              <ScoreBar
                label="Generic / Cliché Risk"
                value={grade.genericRisk}
                previousValue={previousGrade?.genericRisk}
                direction="lower"
              />
              <ScoreBar
                label={platform === "reddit" ? "Reddit Promo Risk" : "Promo Tone Risk"}
                value={grade.selfPromoRisk}
                previousValue={previousGrade?.selfPromoRisk}
                direction="lower"
              />
            </div>

            {semanticMatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-medium text-foreground">Semantic match</span>
                  <Badge variant="cobalt" className="font-mono text-[10px]">
                    {semanticMatch.model}
                  </Badge>
                  <span className="truncate text-[11px] text-muted-foreground">
                    Closest: &ldquo;{semanticMatch.topTopic}&rdquo;
                  </span>
                </div>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {semanticMatch.alignmentPercent}%
                </span>
              </div>
            )}

            {issueCount === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Clean draft — grounded, specific, and ready to post.</span>
              </div>
            ) : (
              <div className="space-y-3 border-t border-border-soft pt-3.5">
                {grade.flags.length > 0 && (
                  <ul className="space-y-1.5">
                    {grade.flags.map((flag) => (
                      <li
                        key={flag.id}
                        className="flex items-start gap-2 rounded-xl border border-border bg-muted/60 px-3 py-2 text-xs font-medium text-foreground"
                      >
                        <span
                          className={cn(
                            "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                            flag.severity === "risk" ? "bg-danger" : "bg-warning"
                          )}
                        />
                        <span>{flag.message}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {grade.lineIssues.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-danger">
                      Red-pen highlights
                    </p>
                    {grade.lineIssues.slice(0, 3).map((issue) => (
                      <div
                        key={issue.index}
                        className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-foreground"
                      >
                        <span className="mb-1 inline-block rounded-full bg-danger/15 px-2 py-0.5 font-mono text-[10px] font-medium text-danger">
                          Flagged · {Math.round(issue.risk * 100)}%
                        </span>
                        <p className="line-clamp-3 font-medium underline decoration-danger decoration-wavy underline-offset-4">
                          {issue.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  className="w-full"
                  variant="coral"
                  onClick={() => void handleTighten()}
                  disabled={isTightening || isGrading}
                >
                  {isTightening ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {isTightening
                      ? "Tightening & re-checking..."
                      : "Tighten Flagged Issues"}
                  </span>
                </Button>
              </div>
            )}

            {/* Word-Level Diff + Undo */}
            {undoSnapshot && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/60 p-3 text-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">
                    What changed
                  </span>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="outline" onClick={handleUndo} className="h-7 px-2.5 text-[11px]">
                      <Undo2 className="h-3 w-3" />
                      Undo
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setUndoSnapshot(null);
                        setPreviousGrade(null);
                      }}
                      aria-label="Dismiss diff"
                      className="rounded-full p-1 hover:bg-muted cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-[11px] leading-relaxed">
                  {diffTokens.map((token, idx) => {
                    if (token.type === "removed") {
                      return (
                        <del
                          key={idx}
                          className="rounded bg-danger-soft px-0.5 text-danger"
                        >
                          {token.text}
                        </del>
                      );
                    }
                    if (token.type === "added") {
                      return (
                        <ins
                          key={idx}
                          className="rounded bg-success-soft px-0.5 font-medium text-success no-underline"
                        >
                          {token.text}
                        </ins>
                      );
                    }
                    return <span key={idx}>{token.text}</span>;
                  })}
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
