if (typeof window !== "undefined") {
  throw new Error("src/lib/sarvam/client.ts must only be imported on the server.");
}

export const SARVAM_API_BASE = "https://api.sarvam.ai";

export class SarvamConfigError extends Error {
  constructor(
    message = "SARVAM_API_KEY is not configured. Add it to .env.local and restart the server."
  ) {
    super(message);
    this.name = "SarvamConfigError";
  }
}

export class SarvamApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: string;

  constructor(options: {
    status: number;
    message: string;
    code?: string;
    details?: string;
  }) {
    super(options.message);
    this.name = "SarvamApiError";
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
  }
}

export function getSarvamApiKey(): string {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    throw new SarvamConfigError();
  }
  return apiKey;
}

export function getSarvamAuthHeaders(): HeadersInit {
  return {
    "api-subscription-key": getSarvamApiKey(),
  };
}

export async function parseSarvamErrorResponse(
  response: Response,
  fallbackMessage: string
): Promise<SarvamApiError> {
  const rawBody = await response.text().catch(() => "");
  let message = fallbackMessage;
  let code: string | undefined;

  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody) as {
        error?: { message?: string; code?: string } | string;
        message?: string;
        detail?: string;
      };
      if (typeof parsed.error === "string") {
        message = parsed.error;
      } else if (parsed.error && typeof parsed.error === "object") {
        message = parsed.error.message || message;
        code = parsed.error.code;
      } else if (typeof parsed.message === "string") {
        message = parsed.message;
      } else if (typeof parsed.detail === "string") {
        message = parsed.detail;
      }
    } catch {
      message = rawBody.slice(0, 240);
    }
  }

  return new SarvamApiError({
    status: response.status,
    message,
    code,
    details: rawBody ? rawBody.slice(0, 500) : undefined,
  });
}
