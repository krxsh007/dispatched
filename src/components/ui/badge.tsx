import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "marigold"
  | "lime"
  | "emerald"
  | "berry"
  | "brand"
  | "cobalt"
  | "success"
  | "warning"
  | "outline";

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-muted text-foreground border-[var(--border-soft)]",
  marigold: "bg-[#ffc83d] text-[#2b140b] border-[#2b140b]",
  lime: "bg-[#c8f135] text-[#2b140b] border-[#2b140b]",
  emerald: "bg-[#0b6b3a] text-[#fff7e8] border-[#2b140b]",
  berry: "bg-[#ff3b7f] text-white border-[#2b140b]",
  brand: "bg-[#ff4d2e] text-white border-[#2b140b]",
  cobalt: "bg-[#2748ff] text-white border-[#2b140b]",
  success: "bg-[#c8f135] text-[#2b140b] border-[#2b140b]",
  warning: "bg-[#ffc83d] text-[#2b140b] border-[#2b140b]",
  outline: "bg-card text-foreground border-[var(--border-soft)]",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold leading-tight whitespace-nowrap",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
