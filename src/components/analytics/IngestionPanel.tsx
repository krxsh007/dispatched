"use client";

import * as React from "react";
import {
  AlertCircle,
  Database,
  Download,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Trash2,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { parseAnalyticsCsv } from "@/lib/analytics/csv";
import { generateSampleAnalytics } from "@/lib/analytics/sampleData";
import { cn } from "@/lib/utils";
import type { AnalyticsPost, PlatformKey } from "@/types/dispatched";

type IngestionTab = "reddit" | "csv" | "docai";

interface IngestionPanelProps {
  posts: AnalyticsPost[];
  activePlatform: PlatformKey;
  onReplacePosts: (next: AnalyticsPost[]) => void;
  onMergePosts: (incoming: AnalyticsPost[]) => void;
  onClearPosts: () => void;
}

export function IngestionPanel({
  posts,
  activePlatform,
  onReplacePosts,
  onMergePosts,
  onClearPosts,
}: IngestionPanelProps) {
  const [tab, setTab] = React.useState<IngestionTab>("reddit");
  const [redditUser, setRedditUser] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const csvInputRef = React.useRef<HTMLInputElement | null>(null);
  const docInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleLoadSample = () => {
    setError(null);
    const sample = generateSampleAnalytics();
    onReplacePosts(sample);
    setNotice(`Loaded ${sample.length} posts across X, Reddit, LinkedIn & Instagram (60-day sample).`);
  };

  const handleFetchReddit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redditUser.trim()) return;
    setError(null);
    setNotice(null);
    setIsLoading(true);
    try {
      const response = await fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "reddit", username: redditUser.trim() }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { username?: string; posts?: AnalyticsPost[]; error?: string }
        | null;
      if (!response.ok || !payload?.posts) {
        throw new Error(payload?.error || `Reddit lookup failed (${response.status}).`);
      }
      onMergePosts(payload.posts);
      setNotice(`Imported ${payload.posts.length} public Reddit posts from u/${payload.username}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch Reddit history.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCsvFile = async (file: File) => {
    setError(null);
    setNotice(null);
    setIsLoading(true);
    try {
      const text = await file.text();
      const { platform, posts: parsed } = await parseAnalyticsCsv(text, activePlatform);
      if (parsed.length === 0) {
        throw new Error("No post rows found in this CSV. Check column headers.");
      }
      onMergePosts(parsed);
      setNotice(`Parsed ${parsed.length} ${platform.toUpperCase()} rows from ${file.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse CSV file.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDocFile = async (file: File) => {
    setError(null);
    setNotice(null);
    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file, file.name);
      formData.append("platform", activePlatform);

      const response = await fetch("/api/analytics", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as
        | { posts?: AnalyticsPost[]; error?: string }
        | null;
      if (!response.ok || !payload?.posts) {
        throw new Error(payload?.error || `Document AI parsing failed (${response.status}).`);
      }
      if (payload.posts.length === 0) {
        setNotice("Document AI finished, but no metric rows were detected in this file.");
      } else {
        onMergePosts(payload.posts);
        setNotice(`Extracted ${payload.posts.length} metrics via Sarvam Document AI.`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not parse file with Document AI."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CardTitle>Import Analytics</CardTitle>
            <Badge variant="cobalt" className="font-mono text-[10px]">
              Zero paywall
            </Badge>
          </div>
          <p className="text-xs font-medium text-muted-foreground">
            Load our 60-day sample instantly, or bring real data via Reddit JSON, CSV, or
            Sarvam Document AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={handleLoadSample} disabled={isLoading}>
            <Database className="h-3.5 w-3.5" />
            <span>Load Sample Dataset</span>
          </Button>
          {posts.length > 0 && (
            <Button size="sm" variant="outline" onClick={onClearPosts} disabled={isLoading}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear ({posts.length})</span>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted p-1">
          {(
            [
              { key: "reddit", label: "Reddit", icon: User },
              { key: "csv", label: "CSV Export", icon: FileSpreadsheet },
              { key: "docai", label: "Screenshot / PDF", icon: FileUp },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              onClick={() => {
                setTab(key);
                setError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer",
                tab === key
                  ? "bg-primary-soft text-primary-soft-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {tab === "reddit" && (
          <form onSubmit={handleFetchReddit} className="flex items-center gap-2">
            <Input
              value={redditUser}
              onChange={(e) => setRedditUser(e.target.value)}
              placeholder="Public Reddit username (e.g. spez)"
              disabled={isLoading}
              className="flex-1 text-xs"
            />
            <Button type="submit" variant="coral" disabled={isLoading || !redditUser.trim()}>
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span>Fetch</span>
            </Button>
          </form>
        )}

        {tab === "csv" && (
          <div className="space-y-2.5">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCsvFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-muted/40 px-4 py-5 text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4 text-success" />
              )}
              <span>Upload native X or LinkedIn analytics CSV (parsed locally)</span>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isLoading}
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setIsLoading(true);
                  void fetch("/samples/sample-x-analytics.csv")
                    .then(async (res) => {
                      if (!res.ok) throw new Error("Could not load sample CSV.");
                      const text = await res.text();
                      const { platform, posts: parsed } = await parseAnalyticsCsv(text, "x");
                      if (parsed.length === 0) {
                        throw new Error("Sample CSV contained no valid rows.");
                      }
                      onMergePosts(parsed);
                      setNotice(
                        `Loaded ${parsed.length} ${platform.toUpperCase()} rows from sample-x-analytics.csv.`
                      );
                    })
                    .catch((err) => {
                      setError(
                        err instanceof Error ? err.message : "Could not load sample CSV."
                      );
                    })
                    .finally(() => setIsLoading(false));
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
                <span>Try sample X CSV</span>
              </Button>

              <a
                href="/samples/sample-x-analytics.csv"
                download
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download sample CSV</span>
              </a>
            </div>
          </div>
        )}

        {tab === "docai" && (
          <div>
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleDocFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-muted/40 px-4 py-5 text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileUp className="h-4 w-4 text-info" />
              )}
              <span>
                {isLoading
                  ? "Extracting metrics via Sarvam Document AI..."
                  : "Upload Instagram / any analytics screenshot or PDF"}
              </span>
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-success/25 bg-success-soft px-3 py-2 text-xs font-medium text-success">
            {notice}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
