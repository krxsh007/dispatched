import type { AnalyticsPost, DraftSession, VoiceProfile } from "../../types/dispatched";

export const WORKSPACE_BACKUP_VERSION = 1;
const MAX_HISTORY_ITEMS = 10;
const MAX_ANALYTICS_ITEMS = 300;

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  session: DraftSession;
  history: DraftSession[];
  customVoiceProfiles: VoiceProfile[];
  analyticsPosts: AnalyticsPost[];
}

export function createWorkspaceBackupJson(
  input: Omit<WorkspaceBackupPayload, "version" | "exportedAt">
): string {
  const payload: WorkspaceBackupPayload = {
    version: WORKSPACE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    session: input.session,
    history: input.history.slice(0, MAX_HISTORY_ITEMS),
    customVoiceProfiles: input.customVoiceProfiles.filter((profile) => !profile.builtIn),
    analyticsPosts: input.analyticsPosts.slice(0, MAX_ANALYTICS_ITEMS),
  };

  return JSON.stringify(payload, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isValidVoiceProfile(value: unknown): value is VoiceProfile {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    typeof value.sample === "string"
  );
}

function isValidAnalyticsPost(value: unknown): value is AnalyticsPost {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.platform === "string" &&
    typeof value.postedAt === "string" &&
    typeof value.dayOfWeek === "number" &&
    typeof value.hour === "number" &&
    typeof value.engagementScore === "number"
  );
}

function isValidDraftSession(value: unknown): value is DraftSession {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.cleanedIdea === "string"
  );
}

export function parseWorkspaceBackupJson(
  raw: string
): { ok: true; data: WorkspaceBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: "Backup file must be a JSON object." };
  }

  if (parsed.version !== WORKSPACE_BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version (expected ${WORKSPACE_BACKUP_VERSION}).`,
    };
  }

  if (!isValidDraftSession(parsed.session)) {
    return { ok: false, error: "Backup file is missing a valid active session." };
  }

  const history = Array.isArray(parsed.history)
    ? parsed.history.filter(isValidDraftSession).slice(0, MAX_HISTORY_ITEMS)
    : [];

  const customVoiceProfiles = Array.isArray(parsed.customVoiceProfiles)
    ? parsed.customVoiceProfiles
        .filter(isValidVoiceProfile)
        .map((profile) => ({ ...profile, builtIn: false }))
    : [];

  const analyticsPosts = Array.isArray(parsed.analyticsPosts)
    ? parsed.analyticsPosts.filter(isValidAnalyticsPost).slice(0, MAX_ANALYTICS_ITEMS)
    : [];

  return {
    ok: true,
    data: {
      version: WORKSPACE_BACKUP_VERSION,
      exportedAt:
        typeof parsed.exportedAt === "string"
          ? parsed.exportedAt
          : new Date().toISOString(),
      session: parsed.session,
      history,
      customVoiceProfiles,
      analyticsPosts,
    },
  };
}

export function downloadWorkspaceBackup(jsonString: string): void {
  if (typeof window === "undefined") return;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dispatched-backup-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
