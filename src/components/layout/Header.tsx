import { AudioLines } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const NAV_LINKS = [
  { href: "#capture", label: "01 Capture" },
  { href: "#studio", label: "02 Promo Studio" },
  { href: "#cards", label: "03 Cards" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#capture" className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground">
            <AudioLines className="h-3.5 w-3.5" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl tracking-tight text-foreground leading-none">
              Dispatched
            </span>
            <span className="hidden text-[11px] font-mono uppercase tracking-wider text-muted-foreground sm:inline">
              Publishing Desk
            </span>
          </div>
        </a>

        <div className="flex items-center gap-3">
          <nav
            aria-label="Workspace sections"
            className="hidden items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-md px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
