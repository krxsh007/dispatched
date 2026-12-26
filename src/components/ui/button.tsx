import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "coral"
  | "emerald"
  | "ink"
  | "secondary"
  | "ghost"
  | "outline"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[var(--shadow-sm)] hover:bg-primary/90 font-semibold",
  coral:
    "bg-primary text-primary-foreground shadow-[var(--shadow-sm)] hover:bg-primary/90 font-semibold",
  emerald:
    "bg-success text-white shadow-[var(--shadow-sm)] hover:bg-success/90 font-semibold",
  ink:
    "bg-foreground text-background shadow-[var(--shadow-sm)] hover:bg-foreground/90 font-semibold",
  secondary:
    "bg-muted text-foreground font-semibold hover:bg-muted/70",
  outline:
    "border border-border bg-card text-foreground font-semibold shadow-[var(--shadow-sm)] hover:bg-muted hover:border-border-strong",
  ghost:
    "bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted font-medium",
  danger:
    "bg-danger text-white shadow-[var(--shadow-sm)] hover:bg-danger/90 font-semibold",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-9 px-3.5 text-sm rounded-lg gap-2",
  lg: "h-11 px-5 text-sm rounded-xl gap-2",
  icon: "h-9 w-9 rounded-lg p-0",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex shrink-0 items-center justify-center cursor-pointer select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
