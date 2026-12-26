export interface SarvamLanguageOption {
  /** Standard Sarvam BCP-47 code used by Translate, Bulbul TTS, and Saaras. */
  code: string;
  /** Code used by Sarvam Dictate (note Odia is or-IN on Dictate, od-IN on Translate/TTS). */
  dictateCode: string;
  label: string;
  nativeLabel: string;
  isIndian: boolean;
}

export const SUPPORTED_LANGUAGES: SarvamLanguageOption[] = [
  { code: "en-IN", dictateCode: "en-IN", label: "English", nativeLabel: "English", isIndian: false },
  { code: "hi-IN", dictateCode: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी", isIndian: true },
  { code: "ta-IN", dictateCode: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்", isIndian: true },
  { code: "te-IN", dictateCode: "te-IN", label: "Telugu", nativeLabel: "తెలుగు", isIndian: true },
  { code: "kn-IN", dictateCode: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ", isIndian: true },
  { code: "mr-IN", dictateCode: "mr-IN", label: "Marathi", nativeLabel: "मराठी", isIndian: true },
  { code: "bn-IN", dictateCode: "bn-IN", label: "Bengali", nativeLabel: "বাংলা", isIndian: true },
  { code: "gu-IN", dictateCode: "gu-IN", label: "Gujarati", nativeLabel: "ગુજરાતી", isIndian: true },
  { code: "ml-IN", dictateCode: "ml-IN", label: "Malayalam", nativeLabel: "മലയാളം", isIndian: true },
  { code: "pa-IN", dictateCode: "pa-IN", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ", isIndian: true },
  { code: "od-IN", dictateCode: "or-IN", label: "Odia", nativeLabel: "ଓଡ଼ିଆ", isIndian: true },
];

export const INDIAN_LANGUAGES = SUPPORTED_LANGUAGES.filter((lang) => lang.isIndian);

export const LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function getLanguageLabel(code: string): string {
  const match = SUPPORTED_LANGUAGES.find(
    (l) => l.code === code || l.dictateCode === code
  );
  return match ? match.label : code;
}

export function toDictateLanguageCode(code: string): string {
  const trimmed = code.trim();
  if (!trimmed || trimmed === "auto") return "auto";
  const match = SUPPORTED_LANGUAGES.find(
    (l) => l.code === trimmed || l.dictateCode === trimmed
  );
  return match ? match.dictateCode : trimmed;
}

export function toSarvamLanguageCode(code: string): string {
  const trimmed = code.trim();
  if (!trimmed || trimmed === "auto") return "en-IN";
  const match = SUPPORTED_LANGUAGES.find(
    (l) => l.code === trimmed || l.dictateCode === trimmed
  );
  return match ? match.code : trimmed;
}
