"use client";

import { AudioLines, Clock, FolderClock, Image as ImageIcon, Keyboard, Mic, PenLine } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";

export type StudioStage = "capture" | "studio" | "cards" | "timing";

interface HeaderProps {
  activeStage: StudioStage;
  onStageChange: (stage: StudioStage) => void;
  hasCapture: boolean;
  hasDrafts: boolean;
  mediaCount: number;
  analyticsCount: number;
  historyCount: number;
  onOpenHistory: () => void;
  onOpenShortcuts?: () => void;
}

const STAGES: Array<{
  key: StudioStage;
  step: string;
  label: string;
  icon: typeof Mic;
}> = [
  { key: "capture", step: "1", label: "Capture", icon: Mic },
  { key: "studio", step: "2", label: "Studio", icon: PenLine },
  { key: "cards", step: "3", label: "Cards", icon: ImageIcon },
  { key: "timing", step: "4", label: "Timing", icon: Clock },
];

export function Header({
  activeStage,
  onStageChange,
  hasCapture,
  hasDrafts,
  mediaCount,
  analyticsCount,
  historyCount,
  onOpenHistory,
  onOpenShortcuts,
}: HeaderProps) {
  const doneMap: Record<StudioStage, boolean> = {
    capture: hasCapture,
    studio: hasDrafts,
    cards: mediaCount > 0 || hasDrafts,
    timing: analyticsCount > 0,
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onStageChange("capture")}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
            <AudioLines className="h-4 w-4" />
          </div>
          <span className="hidden font-serif text-xl tracking-tight text-foreground sm:inline">
            Dispatched
          </span>
        </button>

        {/* 4-Stage Segmented Stepper */}
        <nav
          aria-label="Studio stages"
          className="flex items-center gap-0.5 rounded-full border border-border bg-muted/60 p-1"
        >
          {STAGES.map(({ key, step, label, icon: Icon }) => {
            const active = activeStage === key;
            const done = doneMap[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onStageChange(key)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer sm:px-3.5",
                  active
                    ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "hidden font-mono text-[10px] lg:inline",
                    active ? "text-primary font-medium" : "text-muted-foreground/70"
                  )}
                >
                  0{step}
                </span>
                <Icon className="h-3.5 w-3.5 sm:hidden" />
                <span className="hidden sm:inline">{label}</span>
                {done && !active && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-success"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="Open recent drafts"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-[var(--shadow-sm)] transition-colors hover:bg-muted hover:border-border-strong cursor-pointer"
          >
            <FolderClock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">Drafts</span>
            {historyCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-muted px-1 font-mono text-[10px] font-medium text-muted-foreground">
                {historyCount}
              </span>
            )}
          </button>
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-[var(--shadow-sm)] transition-colors hover:bg-muted hover:text-foreground hover:border-border-strong cursor-pointer sm:inline-flex"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
