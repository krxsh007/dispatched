import { AudioLines } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground">
            <AudioLines className="h-3.5 w-3.5" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Dispatched
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Voice to distribution
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <nav
            aria-label="Workspace section"
            className="hidden items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground sm:flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Voice Dump</span>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
