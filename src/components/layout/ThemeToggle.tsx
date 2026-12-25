"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="h-9 w-[72px] rounded-full border-2 border-[#2b140b]/30 bg-white/15"
      />
    );
  }

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center gap-0.5 rounded-full border-2 border-[#2b140b] bg-[#fff7e8] p-0.5 shadow-[2px_2px_0_#2b140b]"
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-label="Light theme"
        aria-pressed={theme === "light"}
        title="Bright Poster Mode"
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer",
          theme === "light"
            ? "bg-[#ffc83d] text-[#2b140b]"
            : "text-[#6b4534] hover:text-[#2b140b]"
        )}
      >
        <Sun className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-label="Dark theme"
        aria-pressed={theme === "dark"}
        title="Espresso Dark Mode"
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer",
          theme === "dark"
            ? "bg-[#2b140b] text-[#ffc83d]"
            : "text-[#6b4534] hover:text-[#2b140b]"
        )}
      >
        <Moon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
