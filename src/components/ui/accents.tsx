import * as React from "react";
import { cn } from "@/lib/utils";

export function SparkleStar({
  className,
  fill = "#ffc83d",
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <path
        d="M32 2C34 20 44 30 62 32C44 34 34 44 32 62C30 44 20 34 2 32C20 30 30 20 32 2Z"
        fill={fill}
      />
    </svg>
  );
}

export function StarburstBadge({
  label,
  bg = "#c8f135",
  fg = "#2b140b",
  className,
}: {
  label: string;
  bg?: string;
  fg?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative inline-flex h-20 w-20 items-center justify-center select-none sm:h-24 sm:w-24",
        className
      )}
    >
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full drop-shadow-[2px_3px_0_rgba(43,20,11,0.45)]"
      >
        <path
          d="M60 4 L71 21 L91 12 L89 32 L110 34 L98 51 L116 64 L96 72 L105 92 L85 90 L82 111 L64 99 L51 116 L44 96 L24 104 L27 84 L6 80 L19 64 L4 50 L24 44 L17 24 L37 28 L42 8 L58 20 Z"
          fill={bg}
          stroke="#2b140b"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <span
        style={{ color: fg }}
        className="relative z-10 max-w-[66px] text-center font-display text-[11px] uppercase leading-[1.02] tracking-wide sm:max-w-[78px] sm:text-xs"
      >
        {label}
      </span>
    </div>
  );
}

export function WavyDivider({
  topColor,
  bottomColor = "var(--background)",
  className,
}: {
  topColor: string;
  bottomColor?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative w-full overflow-hidden leading-none", className)}
      style={{ backgroundColor: bottomColor }}
    >
      <svg
        viewBox="0 0 1440 56"
        preserveAspectRatio="none"
        className="block h-7 w-full sm:h-10"
      >
        <path
          d="M0,0 L1440,0 L1440,22 C1360,50 1280,4 1190,26 C1100,48 1020,6 930,28 C840,50 760,8 670,26 C580,46 500,6 410,28 C320,50 240,8 150,28 C90,42 40,24 0,18 Z"
          fill={topColor}
        />
      </svg>
    </div>
  );
}
