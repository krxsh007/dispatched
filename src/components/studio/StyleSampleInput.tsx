"use client";

import * as React from "react";
import { BookmarkPlus, ChevronDown, ChevronUp, Feather, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { VoiceProfile } from "@/types/dispatched";

interface StyleSampleInputProps {
  profiles: VoiceProfile[];
  activeProfileId: string | null;
  styleSample: string;
  onSelectProfile: (profile: VoiceProfile | null) => void;
  onStyleChange: (sample: string) => void;
  onSaveProfile: (name: string, sample: string) => void;
  onDeleteProfile: (id: string) => void;
}

export function StyleSampleInput({
  profiles,
  activeProfileId,
  styleSample,
  onSelectProfile,
  onStyleChange,
  onSaveProfile,
  onDeleteProfile,
}: StyleSampleInputProps) {
  const [expanded, setExpanded] = React.useState(false);
  const [newProfileName, setNewProfileName] = React.useState("");

  const handleSave = () => {
    const name = newProfileName.trim();
    const sample = styleSample.trim();
    if (!name || !sample) return;
    onSaveProfile(name, sample);
    setNewProfileName("");
  };

  return (
    <div className="rounded-xl border border-border bg-muted/40">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left cursor-pointer"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <Feather className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="font-medium text-foreground">Voice profile</span>
          <span className="truncate text-[11px] text-muted-foreground">
            {activeProfileId
              ? profiles.find((p) => p.id === activeProfileId)?.name ?? "Custom sample"
              : styleSample.trim()
                ? "Custom sample"
                : "Default editorial tone"}
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-border px-3.5 py-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSelectProfile(null)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                !activeProfileId && !styleSample.trim()
                  ? "border-primary/25 bg-primary-soft text-primary-soft-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              Default
            </button>
            {profiles.map((profile) => {
              const active = activeProfileId === profile.id;
              return (
                <div
                  key={profile.id}
                  className={cn(
                    "inline-flex items-center rounded-full border transition-colors",
                    active
                      ? "border-primary/25 bg-primary-soft text-primary-soft-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile(profile)}
                    className="px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                  >
                    {profile.name}
                  </button>
                  {!profile.builtIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(profile.id)}
                      aria-label={`Delete ${profile.name}`}
                      className="pr-2 pl-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <Textarea
            value={styleSample}
            onChange={(e) => onStyleChange(e.target.value)}
            placeholder="Paste 1–2 sentences of your own writing so Sarvam 105B matches your rhythm and restraint..."
            className="min-h-[84px] bg-card text-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="Save sample as profile (e.g. Changelog)"
              className="h-8 flex-1 bg-card text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={handleSave}
              disabled={!newProfileName.trim() || !styleSample.trim()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save profile</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
