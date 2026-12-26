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
  default: "bg-muted text-muted-foreground border-transparent",
  marigold: "bg-warning-soft text-warning border-transparent",
  lime: "bg-success-soft text-success border-transparent",
  emerald: "bg-success-soft text-success border-transparent",
  berry: "bg-primary-soft text-primary-soft-foreground border-transparent",
  brand: "bg-primary-soft text-primary-soft-foreground border-transparent",
  cobalt: "bg-info-soft text-info border-transparent",
  success: "bg-success-soft text-success border-transparent",
  warning: "bg-warning-soft text-warning border-transparent",
  outline: "bg-transparent text-muted-foreground border-border",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
