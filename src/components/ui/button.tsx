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
    "pop-btn bg-[#ffc83d] text-[#2b140b] font-bold hover:brightness-105",
  coral:
    "pop-btn bg-[#ff4d2e] text-white font-bold hover:brightness-105",
  emerald:
    "pop-btn bg-[#0b6b3a] text-[#fff7e8] font-bold hover:brightness-110",
  ink:
    "pop-btn bg-[#2b140b] text-[#fff7e8] dark:bg-[#fff7e8] dark:text-[#2b140b] font-bold",
  secondary:
    "border-2 border-[var(--border-soft)] bg-muted text-foreground font-semibold hover:border-[var(--border)]",
  outline:
    "pop-btn bg-card text-foreground font-bold hover:bg-muted",
  ghost:
    "bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted/70 font-semibold border-2 border-transparent",
  danger:
    "pop-btn bg-[#ff3b7f] text-white font-bold hover:brightness-105",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-xs rounded-full gap-1.5",
  md: "h-10 px-4 text-xs sm:text-sm rounded-full gap-2",
  lg: "h-12 px-6 text-sm rounded-full gap-2 font-extrabold tracking-wide uppercase",
  icon: "h-9 w-9 rounded-full p-0",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex shrink-0 items-center justify-center cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45",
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
