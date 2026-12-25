export type PlatformKey = "x" | "reddit" | "linkedin" | "instagram";

export type DictateMode = "transcribe" | "codemix" | "translit";

export interface DictateResult {
  requestId: string;
  model: string;
  transcript: string;
  text: string;
  languageCode: string | null;
  degraded: string | null;
  createdAt: string;
}

export interface MediaAttachment {
  id: string;
  name: string;
  dataUrl: string;
  caption: string;
}

export interface UrlContext {
  url: string;
  title: string;
  description: string;
  headings: string[];
  previewImageDataUrl: string | null;
}

export interface DraftSession {
  id: string;
  cleanedIdea: string;
  rawTranscript: string;
  lastDictate: DictateResult | null;
  vocabularyTerms: string[];
  styleSample: string;
  mediaAttachments: MediaAttachment[];
  urlContext: UrlContext | null;
  updatedAt: string;
}
