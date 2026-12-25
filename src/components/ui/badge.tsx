import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "brand"
  | "cobalt"
  | "success"
  | "warning"
  | "outline";

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-muted text-foreground border-transparent",
  brand:
    "bg-[var(--primary)]/12 text-[#c83712] dark:text-[#ff8a65] border-[var(--primary)]/25",
  cobalt:
    "bg-[var(--secondary-accent)]/12 text-[#2340d6] dark:text-[#8ea3ff] border-[var(--secondary-accent)]/25",
  success:
    "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  warning:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  outline: "bg-card/60 text-muted-foreground border-border",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
