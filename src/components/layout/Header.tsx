"use client";

import { AudioLines, Image as ImageIcon, Mic, PenLine } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";

export type StudioStage = "capture" | "studio" | "cards";

interface HeaderProps {
  activeStage: StudioStage;
  onStageChange: (stage: StudioStage) => void;
  hasCapture: boolean;
  hasDrafts: boolean;
  mediaCount: number;
}

const STAGES: Array<{
  key: StudioStage;
  step: string;
  label: string;
  icon: typeof Mic;
}> = [
  { key: "capture", step: "1", label: "Capture", icon: Mic },
  { key: "studio", step: "2", label: "Promo Studio", icon: PenLine },
  { key: "cards", step: "3", label: "Visual Cards", icon: ImageIcon },
];

export function Header({
  activeStage,
  onStageChange,
  hasCapture,
  hasDrafts,
  mediaCount,
}: HeaderProps) {
  const doneMap: Record<StudioStage, boolean> = {
    capture: hasCapture,
    studio: hasDrafts,
    cards: mediaCount > 0 || hasDrafts,
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onStageChange("capture")}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-white shadow-sm shadow-[var(--primary)]/30">
            <AudioLines className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl tracking-tight text-foreground leading-none">
              Dispatched
            </span>
          </div>
        </button>

        {/* Interactive 3-Stage Stepper */}
        <nav
          aria-label="Studio stages"
          className="flex items-center gap-1 rounded-xl border border-border bg-card/80 p-1 shadow-xs"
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
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer sm:px-3.5",
                  active
                    ? "bg-[var(--primary)] text-white shadow-xs"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "hidden h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] sm:inline-flex",
                    active
                      ? "bg-white/25 text-white"
                      : done
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {step}
                </span>
                <Icon className="h-3.5 w-3.5 sm:hidden" />
                <span className="hidden sm:inline">{label}</span>
                {done && !active && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}
