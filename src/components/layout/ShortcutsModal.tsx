"use client";

import * as React from "react";
import { X } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; description: string }> = [
  { keys: ["Cmd / Ctrl", "Enter"], description: "Generate drafts from Capture" },
  { keys: ["Cmd / Ctrl", "V"], description: "Paste a product screenshot anywhere" },
  { keys: ["1", "2", "3", "4"], description: "Switch stage (Capture, Studio, Cards, Timing)" },
  { keys: ["?"], description: "Open or close keyboard shortcuts" },
  { keys: ["Esc"], description: "Close open drawer or modal" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-5 text-foreground shadow-[var(--shadow-md)]"
      >
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <div className="space-y-0.5">
            <h2 className="font-serif text-xl tracking-tight">Keyboard Shortcuts</h2>
            <p className="text-xs text-muted-foreground">
              Move through Capture, Studio, Cards, and Timing quickly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts modal"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="mt-3.5 divide-y divide-border-soft">
          {SHORTCUTS.map((item) => (
            <li
              key={item.description}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <span className="text-foreground">{item.description}</span>
              <span className="flex shrink-0 items-center gap-1">
                {item.keys.map((keyLabel) => (
                  <kbd
                    key={keyLabel}
                    className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
                  >
                    {keyLabel}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
