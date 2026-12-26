"use client";

import { AudioLines, Clock, FolderClock, Image as ImageIcon, Mic, PenLine } from "lucide-react";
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
}

const STAGE_BG: Record<StudioStage, string> = {
  capture: "#5b2414",
  studio: "#0b6b3a",
  cards: "#ffc83d",
  timing: "#2748ff",
};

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
}: HeaderProps) {
  const isLightHeader = activeStage === "cards";
  const doneMap: Record<StudioStage, boolean> = {
    capture: hasCapture,
    studio: hasDrafts,
    cards: mediaCount > 0 || hasDrafts,
    timing: analyticsCount > 0,
  };

  return (
    <header
      className="sticky top-0 z-30 transition-colors duration-200"
      style={{ backgroundColor: STAGE_BG[activeStage] }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onStageChange("capture")}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#2b140b] bg-[#c8f135] text-[#2b140b] shadow-[2px_2px_0_#2b140b]">
            <AudioLines className="h-4 w-4" />
          </div>
          <span
            className={cn(
              "hidden font-display text-2xl uppercase tracking-wide leading-none md:inline",
              isLightHeader ? "text-[#2b140b]" : "text-[#ffc83d]"
            )}
          >
            Dispatched
          </span>
        </button>

        {/* 4-Stage Chunky Poster Pill Stepper */}
        <nav
          aria-label="Studio stages"
          className="flex items-center gap-1 rounded-full border-2 border-[#2b140b] bg-[#fff7e8] p-1 shadow-[3px_3px_0_#2b140b]"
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
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide transition-all cursor-pointer sm:px-3.5",
                  active
                    ? key === "capture"
                      ? "bg-[#ffc83d] text-[#2b140b]"
                      : key === "studio"
                        ? "bg-[#0b6b3a] text-[#fff7e8]"
                        : key === "cards"
                          ? "bg-[#ff3b7f] text-white"
                          : "bg-[#2748ff] text-white"
                    : "text-[#5b2414] hover:bg-[#fcefd2]"
                )}
              >
                <span className="hidden font-mono text-[10px] opacity-80 lg:inline">
                  0{step}
                </span>
                <Icon className="h-3.5 w-3.5 sm:hidden" />
                <span className="hidden sm:inline">{label}</span>
                {done && !active && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-[#0b6b3a]"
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
            className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-[#2b140b] bg-[#fff7e8] px-3 text-xs font-bold text-[#2b140b] shadow-[2px_2px_0_#2b140b] transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <FolderClock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Drafts</span>
            {historyCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc83d] px-1 font-mono text-[10px] font-bold text-[#2b140b]">
                {historyCount}
              </span>
            )}
          </button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
